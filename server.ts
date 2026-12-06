import express from 'express';
import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import { loadServerEnvironment } from './server/env';
import {
  createRateLimiter,
  generateSecureToken,
  hashPassword,
  isValidEmail,
  isValidPhone,
  sanitizeOptionalString,
  sanitizeString,
  securityHeadersMiddleware,
  validateAndSaveBase64Upload,
  verifyPassword,
} from './server/security';
import { PersistentStore, type StaffCredentialRecord } from './server/store';
import { CAMPAIGN_LANDING_PAGES } from './src/config/businessMasterData';
import { PHASE1_MASTER_DATASET } from './src/data/phase1Dataset';
import type {
  AppointmentStatus,
  AvailabilityStatus,
  CustomerLead,
  ExchangeRequest,
  FinanceRequest,
  ImportJob,
  ImportedListing,
  LeadActivity,
  LeadSource,
  LeadStatus,
  MediaAsset,
  MediaPermissionStatus,
  Permission,
  PromotionalCampaign,
  PublicationStatus,
  SellCarRequest,
  SourceVerificationStatus,
  StaffRole,
  TestDriveAppointment,
  Vehicle,
} from './src/types/domain';
import {
  calculateEMI,
  checkAppointmentConflict,
  createVehicleSlug,
  getAllowedTimeSlots,
  getIstDateString,
  hasPermission,
  isCampaignActive,
  isIsoDateInIstRange,
  parseCsvRows,
  ROLE_PERMISSIONS,
  runIdempotentPhase1Migration,
  stageImportedRecord,
  validateImportUrlHost,
  validateSafeUrl,
  type DateRangePreset,
} from './src/utils/domainLogic';

interface AuthedRequest extends Request {
  staffUser?: StaffCredentialRecord;
  sessionToken?: string;
}

const VALID_ROLES: StaffRole[] = [
  'super_admin',
  'dealership_manager',
  'sales_executive',
  'inventory_manager',
  'content_manager',
];

async function startServer() {
  const env = loadServerEnvironment();
  const store = new PersistentStore(
    env.dataDir,
    env.adminBootstrapEmail,
    env.adminBootstrapPassword
  );

  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '12mb' }));

  const publicFormLimiter = createRateLimiter(25, 10 * 60 * 1000);
  const authLimiter = createRateLimiter(20, 10 * 60 * 1000);

  // Serve ONLY public uploaded media folders (block private-documents!)
  fs.mkdirSync(env.uploadsDir, { recursive: true });
  app.use('/uploads', (req, res, next) => {
    if (req.path.startsWith('/private-documents') || req.path.includes('..')) {
      res.status(403).json({ error: 'Access to private documents is restricted.' });
      return;
    }
    next();
  });
  app.use('/uploads', express.static(env.uploadsDir, { dotfiles: 'deny', index: false }));

  // ============================================================================
  // AUTH & RBAC MIDDLEWARE
  // ============================================================================

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const state = store.getState();
    const now = Date.now();

    const session = state.sessions.find((s) => s.token === token);
    if (!session) {
      res.status(401).json({ error: 'Invalid or expired session.' });
      return;
    }
    if (new Date(session.expiresAt).getTime() <= now) {
      state.sessions = state.sessions.filter((s) => s.token !== token);
      store.save();
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }

    const staff = state.staff.find((u) => u.id === session.userId);
    if (!staff || !staff.active) {
      res.status(403).json({ error: 'Account is disabled or unavailable.' });
      return;
    }

    req.staffUser = staff;
    req.sessionToken = token;
    next();
  };

  const requirePermission = (permission: Permission) => {
    return (req: AuthedRequest, res: Response, next: NextFunction) => {
      if (!req.staffUser || !hasPermission(req.staffUser.role, permission)) {
        res.status(403).json({
          error: 'You do not have permission to perform this action.',
          requiredPermission: permission,
        });
        return;
      }
      next();
    };
  };

  // ============================================================================
  // DYNAMIC ROBOTS.TXT & XML SITEMAP
  // ============================================================================

  app.get('/robots.txt', (_req, res) => {
    const state = store.getState();
    const allowIndex = !env.demoMode && state.cmsPublished.allowPublicIndexing;
    res.type('text/plain');
    if (!allowIndex) {
      res.send('User-agent: *\nDisallow: /\n');
      return;
    }
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api',
        'Disallow: /uploads/private-documents',
        `Sitemap: ${env.appUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (_req, res) => {
    const state = store.getState();
    const base = env.appUrl;
    const staticRoutes = [
      '/',
      '/inventory',
      '/compare',
      '/sell-your-car',
      '/exchange',
      '/finance',
      '/about',
      '/contact',
      '/privacy',
      '/terms',
      '/disclaimer',
      ...CAMPAIGN_LANDING_PAGES.map((p) => `/${p.slug}`),
    ];
    const publishedVehicles = state.vehicles.filter(
      (v) => !v.deletedAt && v.publicationStatus === 'published' && v.availabilityStatus !== 'sold'
    );
    const urls = [
      ...staticRoutes.map((p) => ({ loc: `${base}${p}`, lastmod: getIstDateString() })),
      ...publishedVehicles.map((v) => ({
        loc: `${base}/cars/${v.slug}`,
        lastmod: v.updatedAt.slice(0, 10),
      })),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // ============================================================================
  // PUBLIC API ROUTES
  // ============================================================================

  app.get('/api/public/bootstrap', (_req, res) => {
    const state = store.getState();
    const todayIst = getIstDateString();
    const activeCampaigns = state.promotionalCampaigns.filter((c) => isCampaignActive(c, todayIst));
    const { facebookDiscoveryReferenceAdminOnly: _hidden, ...publicSocial } =
      state.siteSettings.socialLinks;

    res.json({
      appMode: env.appMode,
      demoMode: env.demoMode,
      siteSettings: {
        ...state.siteSettings,
        socialLinks: publicSocial,
      },
      cms: state.cmsPublished,
      activeCampaigns,
      allowedTimeSlots: getAllowedTimeSlots(
        state.siteSettings.openingHour24,
        state.siteSettings.closingHour24
      ),
      integrationsStatus: {
        firebaseConfigured: env.integrationsStatus.firebaseConfigured,
        metaPixelActive: !env.demoMode && Boolean(state.siteSettings.integrations.metaPixelId),
        ga4Active:
          !env.demoMode &&
          state.siteSettings.integrations.analyticsApproved &&
          Boolean(state.siteSettings.integrations.ga4MeasurementId),
      },
    });
  });

  app.get('/api/public/vehicles', (req, res) => {
    const state = store.getState();
    const search = sanitizeString(req.query.search, 120).toLowerCase();
    const brand = sanitizeString(req.query.brand, 80);
    const model = sanitizeString(req.query.model, 80);
    const fuel = sanitizeString(req.query.fuel, 40);
    const transmission = sanitizeString(req.query.transmission, 40);
    const bodyType = sanitizeString(req.query.bodyType, 40);
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
    const featuredOnly = req.query.featured === 'true';
    const includeSold = req.query.includeSold === 'true';
    const sort = sanitizeString(req.query.sort, 40) || 'featured';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));

    let items = state.vehicles.filter((v) => {
      if (v.deletedAt) return false;
      if (v.publicationStatus !== 'published') return false;
      if (v.availabilityStatus === 'withdrawn') return false;
      if (!includeSold && v.availabilityStatus === 'sold') return false;
      if (includeSold && v.availabilityStatus !== 'sold') return false;
      return true;
    });

    if (featuredOnly) items = items.filter((v) => v.featured);
    if (brand && brand !== 'all') items = items.filter((v) => v.brand.toLowerCase() === brand.toLowerCase());
    if (model && model !== 'all') items = items.filter((v) => v.model.toLowerCase() === model.toLowerCase());
    if (fuel && fuel !== 'all') {
      items = items.filter((v) =>
        fuel.toLowerCase() === 'cng'
          ? v.fuel.toLowerCase().includes('cng')
          : v.fuel.toLowerCase() === fuel.toLowerCase()
      );
    }
    if (transmission && transmission !== 'all') {
      items = items.filter((v) =>
        transmission.toLowerCase() === 'automatic'
          ? ['automatic', 'amt', 'cvt', 'dct'].includes(v.transmission.toLowerCase())
          : v.transmission.toLowerCase() === transmission.toLowerCase()
      );
    }
    if (bodyType && bodyType !== 'all') {
      if (bodyType === 'SUV') {
        items = items.filter((v) => v.bodyType === 'SUV' || v.bodyType === 'Compact SUV');
      } else if (bodyType === 'MPV' || bodyType === 'MUV') {
        items = items.filter((v) => v.bodyType === 'MPV' || v.bodyType === 'MUV');
      } else if (bodyType === 'Family') {
        items = items.filter((v) =>
          ['Sedan', 'MUV', 'MPV', 'SUV', 'Compact SUV'].includes(v.bodyType) || (v.seatingCapacity ?? 0) >= 5
        );
      } else {
        items = items.filter((v) => v.bodyType.toLowerCase() === bodyType.toLowerCase());
      }
    }
    if (minPrice !== null && Number.isFinite(minPrice)) {
      items = items.filter((v) => v.askingPrice !== null && v.askingPrice >= minPrice);
    }
    if (maxPrice !== null && Number.isFinite(maxPrice)) {
      items = items.filter((v) => v.askingPrice !== null && v.askingPrice <= maxPrice);
    }
    if (search) {
      items = items.filter((v) =>
        `${v.title} ${v.brand} ${v.model} ${v.variant ?? ''} ${v.stockId} ${v.fuel} ${v.bodyType}`
          .toLowerCase()
          .includes(search)
      );
    }

    items.sort((a, b) => {
      switch (sort) {
        case 'price_asc':
          return (a.askingPrice ?? Number.MAX_SAFE_INTEGER) - (b.askingPrice ?? Number.MAX_SAFE_INTEGER);
        case 'price_desc':
          return (b.askingPrice ?? 0) - (a.askingPrice ?? 0);
        case 'year_desc':
          return (b.manufacturingYear ?? 0) - (a.manufacturingYear ?? 0);
        case 'km_asc':
          return (a.kilometres ?? Number.MAX_SAFE_INTEGER) - (b.kilometres ?? Number.MAX_SAFE_INTEGER);
        default:
          return Number(b.featured) - Number(a.featured) || b.updatedAt.localeCompare(a.updatedAt);
      }
    });

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const paged = items.slice((page - 1) * limit, page * limit);

    // Brands list from all published non-sold vehicles for clean filter dropdowns
    const allPublished = state.vehicles.filter(
      (v) => !v.deletedAt && v.publicationStatus === 'published' && v.availabilityStatus !== 'sold'
    );
    const brands = Array.from(new Set(allPublished.map((v) => v.brand))).sort();
    const modelsByBrand: Record<string, string[]> = {};
    for (const v of allPublished) {
      if (!modelsByBrand[v.brand]) modelsByBrand[v.brand] = [];
      if (!modelsByBrand[v.brand].includes(v.model)) modelsByBrand[v.brand].push(v.model);
    }
    for (const k of Object.keys(modelsByBrand)) modelsByBrand[k].sort();

    res.json({
      items: paged,
      total,
      page,
      limit,
      totalPages,
      brands,
      modelsByBrand,
    });
  });

  app.get('/api/public/vehicles/:slugOrId', (req, res) => {
    const state = store.getState();
    const key = sanitizeString(req.params.slugOrId, 160);
    const vehicle = state.vehicles.find(
      (v) =>
        !v.deletedAt &&
        v.publicationStatus === 'published' &&
        (v.slug === key || v.id === key)
    );
    if (!vehicle) {
      res.status(404).json({ error: 'Vehicle listing not found.' });
      return;
    }

    vehicle.viewCount = (vehicle.viewCount || 0) + 1;
    store.save();

    const similar = state.vehicles
      .filter(
        (v) =>
          v.id !== vehicle.id &&
          !v.deletedAt &&
          v.publicationStatus === 'published' &&
          v.availabilityStatus !== 'sold' &&
          (v.bodyType === vehicle.bodyType || v.brand === vehicle.brand)
      )
      .slice(0, 3);

    res.json({ vehicle, similar });
  });

  function extractUtm(body: Record<string, unknown>) {
    const raw = (body.utm && typeof body.utm === 'object' ? body.utm : {}) as Record<string, unknown>;
    return {
      utm_source: sanitizeOptionalString(raw.utm_source, 80),
      utm_medium: sanitizeOptionalString(raw.utm_medium, 80),
      utm_campaign: sanitizeOptionalString(raw.utm_campaign, 120),
      utm_content: sanitizeOptionalString(raw.utm_content, 120),
      utm_term: sanitizeOptionalString(raw.utm_term, 120),
    };
  }

  function createLeadRecord(params: {
    fullName: string;
    phone: string;
    email: string | null;
    city: string | null;
    interestedVehicleId: string | null;
    interestedVehicleTitle: string | null;
    advertisedPrice: number | null;
    budgetRange: string | null;
    enquiryType: string;
    preferredContactMethod: 'phone' | 'whatsapp' | 'email';
    message: string | null;
    consentGiven: boolean;
    source: LeadSource;
    utm: CustomerLead['utm'];
  }): CustomerLead {
    const now = new Date().toISOString();
    const state = store.getState();
    const lead: CustomerLead = {
      id: `lead-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fullName: params.fullName,
      phone: params.phone,
      email: params.email,
      city: params.city,
      interestedVehicleId: params.interestedVehicleId,
      interestedVehicleTitle: params.interestedVehicleTitle,
      advertisedPrice: params.advertisedPrice,
      budgetRange: params.budgetRange,
      enquiryType: params.enquiryType,
      preferredContactMethod: params.preferredContactMethod,
      message: params.message,
      consentGiven: params.consentGiven,
      consentTimestamp: now,
      source: params.source,
      status: params.source === 'request_callback' ? 'callback_requested' : 'new',
      priority: params.source === 'test_drive' ? 'high' : 'medium',
      assignedToUserId: null,
      followUpDate: null,
      lostReason: null,
      metaLeadId: null,
      metaFormId: null,
      metaCampaignId: null,
      utm: params.utm,
      firstResponseAt: null,
      convertedAt: null,
      isSyntheticDemo: env.demoMode,
      createdAt: now,
      updatedAt: now,
    };

    state.customerLeads.unshift(lead);
    const activity: LeadActivity = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      leadId: lead.id,
      type: 'status_change',
      message: `Enquiry received via ${params.source.replace(/_/g, ' ')}.`,
      createdBy: 'Customer Form',
      createdAt: now,
    };
    state.leadActivities.unshift(activity);
    return lead;
  }

  app.post('/api/public/enquiries', publicFormLimiter, (req, res) => {
    const body = req.body || {};
    const fullName = sanitizeString(body.fullName, 120);
    const phone = sanitizeString(body.phone, 24);
    const email = sanitizeOptionalString(body.email, 160);
    const consentGiven = body.consentGiven === true;

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian phone number.' });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!consentGiven) {
      res.status(400).json({ error: 'Please confirm contact consent before submitting.' });
      return;
    }

    const state = store.getState();
    const vehicleId = sanitizeOptionalString(body.interestedVehicleId, 80);
    const vehicle = vehicleId ? state.vehicles.find((v) => v.id === vehicleId) : null;
    const rawSource = sanitizeString(body.source, 40) as LeadSource;
    const allowedPublicSources: LeadSource[] = [
      'vehicle_enquiry',
      'request_callback',
      'general_contact',
      'organic_website',
    ];
    const source: LeadSource = allowedPublicSources.includes(rawSource)
      ? rawSource
      : vehicle
      ? 'vehicle_enquiry'
      : 'general_contact';

    const lead = createLeadRecord({
      fullName,
      phone,
      email,
      city: sanitizeOptionalString(body.city, 80) || 'Lucknow',
      interestedVehicleId: vehicle?.id ?? null,
      interestedVehicleTitle:
        vehicle?.title ?? sanitizeOptionalString(body.interestedVehicleTitle, 140),
      advertisedPrice: vehicle?.askingPrice ?? null,
      budgetRange: sanitizeOptionalString(body.budgetRange, 60),
      enquiryType: sanitizeString(body.enquiryType, 60) || 'Vehicle Enquiry',
      preferredContactMethod:
        body.preferredContactMethod === 'whatsapp' || body.preferredContactMethod === 'email'
          ? body.preferredContactMethod
          : 'phone',
      message: sanitizeOptionalString(body.message, 800),
      consentGiven: true,
      source,
      utm: extractUtm(body),
    });

    store.addNotification({
      recipientRole: 'all_admins',
      recipientUserId: null,
      type: vehicle ? 'new_vehicle_enquiry' : 'new_lead',
      title: `New Enquiry: ${fullName}`,
      body: vehicle ? `Enquired about ${vehicle.title} (${phone})` : `General enquiry from ${fullName} (${phone})`,
      relatedRecordId: lead.id,
      channel: 'in_app',
      status: 'unread',
    });

    store.save();
    res.status(201).json({
      id: lead.id,
      message: 'Your enquiry has been received. Our dealership team will contact you shortly.',
    });
  });

  app.post('/api/public/test-drives', publicFormLimiter, (req, res) => {
    const body = req.body || {};
    const customerName = sanitizeString(body.customerName, 120);
    const customerPhone = sanitizeString(body.customerPhone, 24);
    const preferredDate = sanitizeString(body.preferredDate, 20);
    const preferredTimeSlot = sanitizeString(body.preferredTimeSlot, 10);
    const vehicleId = sanitizeOptionalString(body.vehicleId, 80);
    const consentGiven = body.consentGiven === true;

    if (customerName.length < 2 || !isValidPhone(customerPhone)) {
      res.status(400).json({ error: 'Please provide your name and a valid phone number.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
      res.status(400).json({ error: 'Please select a valid appointment date.' });
      return;
    }
    const todayIst = getIstDateString();
    if (preferredDate < todayIst) {
      res.status(400).json({ error: 'Please choose today or a future date (IST).' });
      return;
    }

    const state = store.getState();
    const allowedSlots = getAllowedTimeSlots(
      state.siteSettings.openingHour24,
      state.siteSettings.closingHour24
    );
    if (!allowedSlots.includes(preferredTimeSlot)) {
      res.status(400).json({
        error: `Please select a slot within dealership hours (${allowedSlots[0]} to ${allowedSlots[allowedSlots.length - 1]} IST).`,
      });
      return;
    }
    if (!consentGiven) {
      res.status(400).json({ error: 'Please confirm contact consent to submit your request.' });
      return;
    }

    const vehicle = vehicleId ? state.vehicles.find((v) => v.id === vehicleId) : null;
    const conflict = checkAppointmentConflict(
      state.testDriveAppointments,
      preferredDate,
      preferredTimeSlot,
      vehicle?.id ?? null,
      state.siteSettings.showroomHourlySlotCapacity
    );
    if (conflict.hasConflict) {
      res.status(409).json({ error: conflict.reason });
      return;
    }

    const vehicleTitle =
      vehicle?.title || sanitizeString(body.vehicleTitle, 140) || 'General Showroom Visit';
    const lead = createLeadRecord({
      fullName: customerName,
      phone: customerPhone,
      email: sanitizeOptionalString(body.email, 160),
      city: 'Lucknow',
      interestedVehicleId: vehicle?.id ?? null,
      interestedVehicleTitle: vehicleTitle,
      advertisedPrice: vehicle?.askingPrice ?? null,
      budgetRange: null,
      enquiryType: 'Test Drive Request',
      preferredContactMethod: 'phone',
      message: sanitizeOptionalString(body.message, 600),
      consentGiven: true,
      source: 'test_drive',
      utm: extractUtm(body),
    });

    const now = new Date().toISOString();
    const appointment: TestDriveAppointment = {
      id: `apt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      leadId: lead.id,
      vehicleId: vehicle?.id ?? null,
      vehicleTitle,
      customerName,
      customerPhone,
      preferredDate,
      preferredTimeSlot,
      message: sanitizeOptionalString(body.message, 600),
      status: 'requested',
      assignedStaffId: null,
      adminNotes: null,
      createdAt: now,
      updatedAt: now,
    };
    state.testDriveAppointments.unshift(appointment);

    store.addNotification({
      recipientRole: 'all_admins',
      recipientUserId: null,
      type: 'test_drive_requested',
      title: `Test Drive Requested: ${vehicleTitle}`,
      body: `${customerName} (${customerPhone}) requested ${preferredDate} at ${preferredTimeSlot} IST.`,
      relatedRecordId: appointment.id,
      channel: 'in_app',
      status: 'unread',
    });

    store.save();
    res.status(201).json({
      id: appointment.id,
      status: 'requested',
      message:
        'Your test-drive request has been received. The dealership will confirm the appointment.',
    });
  });

  app.post('/api/public/sell-car', publicFormLimiter, (req, res) => {
    const body = req.body || {};
    const customerName = sanitizeString(body.customerName, 120);
    const phone = sanitizeString(body.phone, 24);
    const brand = sanitizeString(body.brand, 60);
    const model = sanitizeString(body.model, 80);
    const manufacturingYear = Number(body.manufacturingYear);
    const kilometres = Number(body.kilometres);
    const consentGiven = body.consentGiven === true;

    if (customerName.length < 2 || !isValidPhone(phone) || !brand || !model) {
      res.status(400).json({ error: 'Please complete all required owner and vehicle fields.' });
      return;
    }
    if (!Number.isFinite(manufacturingYear) || manufacturingYear < 1995 || manufacturingYear > 2027) {
      res.status(400).json({ error: 'Please enter a valid manufacturing year.' });
      return;
    }
    if (!Number.isFinite(kilometres) || kilometres < 0 || kilometres > 900000) {
      res.status(400).json({ error: 'Please enter valid kilometres driven.' });
      return;
    }
    if (!consentGiven) {
      res.status(400).json({ error: 'Please confirm contact consent before submitting.' });
      return;
    }

    const email = sanitizeOptionalString(body.email, 160);
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const expectedPrice =
      body.expectedPrice !== undefined && body.expectedPrice !== '' && body.expectedPrice !== null
        ? Number(body.expectedPrice)
        : null;

    const lead = createLeadRecord({
      fullName: customerName,
      phone,
      email,
      city: sanitizeString(body.city, 80) || 'Lucknow',
      interestedVehicleId: null,
      interestedVehicleTitle: `Sell: ${manufacturingYear} ${brand} ${model}`,
      advertisedPrice: expectedPrice && Number.isFinite(expectedPrice) ? expectedPrice : null,
      budgetRange: null,
      enquiryType: 'Sell Your Car',
      preferredContactMethod: 'phone',
      message: sanitizeOptionalString(body.vehicleCondition, 600),
      consentGiven: true,
      source: 'sell_car',
      utm: extractUtm(body),
    });

    const now = new Date().toISOString();
    const state = store.getState();
    const record: SellCarRequest = {
      id: `sell-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      leadId: lead.id,
      customerName,
      phone,
      email,
      city: sanitizeString(body.city, 80) || 'Lucknow',
      brand,
      model,
      variant: sanitizeOptionalString(body.variant, 80),
      manufacturingYear,
      registrationYear: body.registrationYear ? Number(body.registrationYear) : null,
      fuel: (sanitizeString(body.fuel, 30) || 'Petrol') as SellCarRequest['fuel'],
      transmission: (sanitizeString(body.transmission, 30) || 'Manual') as SellCarRequest['transmission'],
      kilometres,
      ownershipCount: sanitizeString(body.ownershipCount, 30) || '1st Owner',
      expectedPrice: expectedPrice && Number.isFinite(expectedPrice) ? expectedPrice : null,
      vehicleCondition: sanitizeString(body.vehicleCondition, 500) || 'To be inspected',
      photoUrls: [],
      photoPermissionGranted: body.photoPermissionGranted === true,
      preferredAssessmentDate: sanitizeOptionalString(body.preferredAssessmentDate, 20),
      status: 'new_request',
      assignedStaffId: null,
      dealerProposedValuation: null,
      negotiatedPrice: null,
      assessmentNotes: null,
      convertedVehicleId: null,
      createdAt: now,
      updatedAt: now,
    };

    state.sellCarRequests.unshift(record);
    store.addNotification({
      recipientRole: 'all_admins',
      recipientUserId: null,
      type: 'sell_car_request',
      title: `Sell Car Request: ${manufacturingYear} ${brand} ${model}`,
      body: `${customerName} (${phone}) requested a showroom valuation.`,
      relatedRecordId: record.id,
      channel: 'in_app',
      status: 'unread',
    });
    store.save();

    res.status(201).json({
      id: record.id,
      message:
        'Your sell-car request has been received. Our team will contact you to schedule an in-person inspection and offer.',
    });
  });

  app.post('/api/public/exchange', publicFormLimiter, (req, res) => {
    const body = req.body || {};
    const customerName = sanitizeString(body.customerName, 120);
    const phone = sanitizeString(body.phone, 24);
    const existingBrand = sanitizeString(body.existingBrand, 60);
    const existingModel = sanitizeString(body.existingModel, 80);
    const existingYear = Number(body.existingYear);
    const existingKilometres = Number(body.existingKilometres);
    const consentGiven = body.consentGiven === true;

    if (customerName.length < 2 || !isValidPhone(phone) || !existingBrand || !existingModel) {
      res.status(400).json({ error: 'Please provide your contact details and existing car details.' });
      return;
    }
    if (!Number.isFinite(existingYear) || existingYear < 1995 || existingYear > 2027) {
      res.status(400).json({ error: 'Please provide a valid year for your existing car.' });
      return;
    }
    if (!consentGiven) {
      res.status(400).json({ error: 'Please confirm contact consent before submitting.' });
      return;
    }

    const state = store.getState();
    const desiredVehicleId = sanitizeOptionalString(body.desiredVehicleId, 80);
    const desiredVehicle = desiredVehicleId
      ? state.vehicles.find((v) => v.id === desiredVehicleId)
      : null;

    const desiredVehicleTitle =
      desiredVehicle?.title ||
      sanitizeString(body.desiredVehicleTitle, 140) ||
      'Open to Showroom Options';

    const lead = createLeadRecord({
      fullName: customerName,
      phone,
      email: sanitizeOptionalString(body.email, 160),
      city: 'Lucknow',
      interestedVehicleId: desiredVehicle?.id ?? null,
      interestedVehicleTitle: desiredVehicleTitle,
      advertisedPrice: desiredVehicle?.askingPrice ?? null,
      budgetRange: null,
      enquiryType: 'Car Exchange',
      preferredContactMethod: 'phone',
      message: `Existing: ${existingYear} ${existingBrand} ${existingModel}`,
      consentGiven: true,
      source: 'exchange',
      utm: extractUtm(body),
    });

    const now = new Date().toISOString();
    const expectedExchangeValue =
      body.expectedExchangeValue !== undefined && body.expectedExchangeValue !== ''
        ? Number(body.expectedExchangeValue)
        : null;

    const record: ExchangeRequest = {
      id: `exch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      leadId: lead.id,
      customerName,
      phone,
      email: sanitizeOptionalString(body.email, 160),
      existingBrand,
      existingModel,
      existingYear,
      existingFuel: (sanitizeString(body.existingFuel, 30) || 'Petrol') as ExchangeRequest['existingFuel'],
      existingKilometres: Number.isFinite(existingKilometres) ? existingKilometres : 0,
      expectedExchangeValue:
        expectedExchangeValue && Number.isFinite(expectedExchangeValue)
          ? expectedExchangeValue
          : null,
      desiredVehicleId: desiredVehicle?.id ?? null,
      desiredVehicleTitle,
      desiredVehiclePrice: desiredVehicle?.askingPrice ?? null,
      preferredShowroomVisit: sanitizeOptionalString(body.preferredShowroomVisit, 20),
      approvedExchangeValuation: null,
      inspectionFindings: null,
      status: 'new_request',
      assignedStaffId: null,
      createdAt: now,
      updatedAt: now,
    };

    state.exchangeRequests.unshift(record);
    store.addNotification({
      recipientRole: 'all_admins',
      recipientUserId: null,
      type: 'exchange_request',
      title: `Car Exchange Enquiry: ${customerName}`,
      body: `Trading ${existingYear} ${existingBrand} ${existingModel} toward ${desiredVehicleTitle}.`,
      relatedRecordId: record.id,
      channel: 'in_app',
      status: 'unread',
    });
    store.save();

    res.status(201).json({
      id: record.id,
      message:
        'Your exchange enquiry has been saved. Final exchange valuation is confirmed only after physical inspection at our showroom.',
    });
  });

  app.post('/api/public/finance', publicFormLimiter, (req, res) => {
    const body = req.body || {};
    const customerName = sanitizeString(body.customerName, 120);
    const phone = sanitizeString(body.phone, 24);
    const vehiclePrice = Number(body.vehiclePrice);
    const downPayment = Number(body.downPayment);
    const illustrativeInterestRate = Number(body.illustrativeInterestRate);
    const loanTenureMonths = Number(body.loanTenureMonths);
    const consentGiven = body.consentGiven === true;

    if (customerName.length < 2 || !isValidPhone(phone)) {
      res.status(400).json({ error: 'Please provide your name and a valid phone number.' });
      return;
    }
    if (!Number.isFinite(vehiclePrice) || vehiclePrice <= 0) {
      res.status(400).json({ error: 'Please provide a valid vehicle price.' });
      return;
    }
    if (!consentGiven) {
      res.status(400).json({ error: 'Please confirm contact consent before submitting.' });
      return;
    }

    const calc = calculateEMI(
      vehiclePrice,
      Number.isFinite(downPayment) ? downPayment : 0,
      Number.isFinite(illustrativeInterestRate) ? illustrativeInterestRate : 10.5,
      Number.isFinite(loanTenureMonths) ? loanTenureMonths : 48
    );

    const state = store.getState();
    const interestedVehicleId = sanitizeOptionalString(body.interestedVehicleId, 80);
    const vehicle = interestedVehicleId
      ? state.vehicles.find((v) => v.id === interestedVehicleId)
      : null;
    const interestedVehicleTitle =
      vehicle?.title || sanitizeString(body.interestedVehicleTitle, 140) || 'Pre-Owned Car Finance';

    const lead = createLeadRecord({
      fullName: customerName,
      phone,
      email: null,
      city: 'Lucknow',
      interestedVehicleId: vehicle?.id ?? null,
      interestedVehicleTitle,
      advertisedPrice: vehiclePrice,
      budgetRange: null,
      enquiryType: 'Finance & EMI Enquiry',
      preferredContactMethod: 'phone',
      message: `Indicative Loan ₹${calc.loanAmount.toLocaleString('en-IN')} / ${loanTenureMonths}m @ ${illustrativeInterestRate}%`,
      consentGiven: true,
      source: 'finance',
      utm: extractUtm(body),
    });

    const now = new Date().toISOString();
    const record: FinanceRequest = {
      id: `fin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      leadId: lead.id,
      customerName,
      phone,
      interestedVehicleId: vehicle?.id ?? null,
      interestedVehicleTitle,
      vehiclePrice,
      downPayment: Math.max(0, Math.min(vehiclePrice, Number.isFinite(downPayment) ? downPayment : 0)),
      estimatedLoanAmount: calc.loanAmount,
      illustrativeInterestRate: Math.max(0, illustrativeInterestRate),
      loanTenureMonths: Math.max(6, Math.round(loanTenureMonths)),
      estimatedEmi: calc.monthlyEmi,
      consentGiven: true,
      status: 'new',
      assignedStaffId: null,
      notes: null,
      createdAt: now,
      updatedAt: now,
    };

    state.financeRequests.unshift(record);
    store.addNotification({
      recipientRole: 'all_admins',
      recipientUserId: null,
      type: 'finance_enquiry',
      title: `Finance Enquiry: ${customerName}`,
      body: `Indicative EMI ₹${calc.monthlyEmi.toLocaleString('en-IN')}/mo for ${interestedVehicleTitle}.`,
      relatedRecordId: record.id,
      channel: 'in_app',
      status: 'unread',
    });
    store.save();

    res.status(201).json({
      id: record.id,
      calculation: calc,
      message:
        'Your finance enquiry has been recorded. Loan availability and terms are subject to lender approval.',
    });
  });

  app.post('/api/public/analytics/event', publicFormLimiter, (req, res) => {
    const body = req.body || {};
    const state = store.getState();
    const eventName = sanitizeString(body.eventName, 60);
    const eventId = sanitizeString(body.eventId, 80) || `evt-${Date.now()}`;
    if (!eventName) {
      res.status(400).json({ error: 'eventName is required.' });
      return;
    }

    // Never dispatch live Meta CAPI / GA4 in demo mode or without server tokens
    const dispatchedExternally = false;

    state.analyticsEvents.unshift({
      id: `ae-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      eventId,
      eventName,
      channel: body.channel === 'meta' || body.channel === 'ga4' ? body.channel : 'internal',
      vehicleId: sanitizeOptionalString(body.vehicleId, 80),
      category: sanitizeOptionalString(body.category, 60),
      valueInr: typeof body.valueInr === 'number' && Number.isFinite(body.valueInr) ? body.valueInr : null,
      utmSource: sanitizeOptionalString(body.utmSource, 80),
      utmCampaign: sanitizeOptionalString(body.utmCampaign, 100),
      dispatchedExternally,
      createdAt: new Date().toISOString(),
    });
    if (state.analyticsEvents.length > 2000) {
      state.analyticsEvents = state.analyticsEvents.slice(0, 2000);
    }
    store.save();
    res.json({ recorded: true, eventId, dispatchedExternally, demoMode: env.demoMode });
  });

  // ============================================================================
  // AUTHENTICATION ROUTES
  // ============================================================================

  app.get('/api/auth/status', (_req, res) => {
    const state = store.getState();
    const hasAdmin = state.staff.some((s) => s.role === 'super_admin' && s.active);
    res.json({
      bootstrapped: hasAdmin,
      envAdminConfigured: Boolean(env.adminBootstrapPassword),
      appMode: env.appMode,
      demoMode: env.demoMode,
    });
  });

  // One-time First-Run Super Admin Claim route (locks permanently once an admin exists)
  app.post('/api/auth/bootstrap', authLimiter, (req, res) => {
    const state = store.getState();
    if (env.adminBootstrapPassword || state.staff.some((s) => s.role === 'super_admin')) {
      res.status(409).json({
        error: 'Initial administrator account has already been configured. Please sign in.',
      });
      return;
    }

    const body = req.body || {};
    const email = sanitizeString(body.email, 160).toLowerCase();
    const fullName = sanitizeString(body.fullName, 120);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid administrator email address.' });
      return;
    }
    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const now = new Date().toISOString();
    const user: StaffCredentialRecord = {
      id: `staff-${Date.now()}`,
      email,
      fullName,
      phone: sanitizeOptionalString(body.phone, 24) || '+91 9453131473',
      role: 'super_admin',
      active: true,
      department: 'Executive Management',
      invitedBy: 'first_run_bootstrap',
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
      passwordHash: hashPassword(password),
    };
    state.staff.push(user);

    const token = generateSecureToken(32);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    state.sessions.push({ token, userId: user.id, createdAt: now, expiresAt });

    store.addAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'super_admin_claimed',
      resourceType: 'staff',
      resourceId: user.id,
      details: 'Initial Super Admin account claimed via first-run bootstrap.',
    });
    store.save();

    res.status(201).json({
      token,
      expiresAt,
      user: store.toPublicStaff(user),
      permissions: ROLE_PERMISSIONS[user.role],
    });
  });

  app.post('/api/auth/login', authLimiter, (req, res) => {
    const body = req.body || {};
    const email = sanitizeString(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    const state = store.getState();
    const user = state.staff.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.active) {
      res.status(403).json({ error: 'This staff account has been disabled. Contact a Super Admin.' });
      return;
    }

    const now = new Date().toISOString();
    user.lastLoginAt = now;
    const token = generateSecureToken(32);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    state.sessions.push({ token, userId: user.id, createdAt: now, expiresAt });

    store.addAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'admin_login',
      resourceType: 'session',
      resourceId: null,
      details: 'Successful authenticated session started.',
    });
    store.save();

    res.json({
      token,
      expiresAt,
      user: store.toPublicStaff(user),
      permissions: ROLE_PERMISSIONS[user.role],
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    const state = store.getState();
    state.sessions = state.sessions.filter((s) => s.token !== req.sessionToken);
    if (req.staffUser) {
      store.addAuditLog({
        actorId: req.staffUser.id,
        actorEmail: req.staffUser.email,
        actorRole: req.staffUser.role,
        action: 'admin_logout',
        resourceType: 'session',
        resourceId: null,
        details: 'Session terminated by user.',
      });
    }
    store.save();
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = req.staffUser!;
    res.json({
      user: store.toPublicStaff(user),
      permissions: ROLE_PERMISSIONS[user.role],
    });
  });

  app.post('/api/auth/password-reset/request', authLimiter, (req, res) => {
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const state = store.getState();
    const user = state.staff.find((u) => u.email.toLowerCase() === email && u.active);
    let previewResetCode: string | undefined;

    if (user) {
      const code = generateSecureToken(16);
      state.passwordResets.push({
        token: code,
        userId: user.id,
        email: user.email,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        used: false,
      });
      store.save();
      if (env.demoMode) {
        previewResetCode = code;
      }
    }

    res.json({
      message:
        'If an active staff account matches that email, a password reset token has been generated.',
      ...(previewResetCode ? { demoResetToken: previewResetCode } : {}),
    });
  });

  app.post('/api/auth/password-reset/confirm', authLimiter, (req, res) => {
    const token = sanitizeString(req.body?.token, 128);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }

    const state = store.getState();
    const reset = state.passwordResets.find(
      (r) => r.token === token && !r.used && new Date(r.expiresAt).getTime() > Date.now()
    );
    if (!reset) {
      res.status(400).json({ error: 'Reset token is invalid or expired.' });
      return;
    }

    const user = state.staff.find((u) => u.id === reset.userId);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    user.passwordHash = hashPassword(newPassword);
    user.updatedAt = new Date().toISOString();
    reset.used = true;
    // Invalidate existing sessions for security
    state.sessions = state.sessions.filter((s) => s.userId !== user.id);

    store.addAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'password_reset_completed',
      resourceType: 'staff',
      resourceId: user.id,
      details: 'Password updated via reset token and previous sessions revoked.',
    });
    store.save();
    res.json({ ok: true, message: 'Password updated successfully. Please sign in.' });
  });

  // ============================================================================
  // ADMIN BI DASHBOARD & REPORTS
  // ============================================================================

  app.get('/api/admin/dashboard', requireAuth, requirePermission('dashboard:view'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const range = (sanitizeString(req.query.range, 30) || 'all') as DateRangePreset;
    const customStart = sanitizeOptionalString(req.query.start, 20) ?? undefined;
    const customEnd = sanitizeOptionalString(req.query.end, 20) ?? undefined;

    const activeVehicles = state.vehicles.filter((v) => !v.deletedAt);
    const user = req.staffUser!;
    const canViewAllLeads = hasPermission(user.role, 'crm:view_all');

    const visibleLeads = state.customerLeads
      .filter((l) => (canViewAllLeads ? true : l.assignedToUserId === user.id))
      .filter((l) => isIsoDateInIstRange(l.createdAt, range, customStart, customEnd));

    const appointments = state.testDriveAppointments.filter((a) =>
      isIsoDateInIstRange(a.createdAt, range, customStart, customEnd)
    );
    const todayIst = getIstDateString();

    const sellRequests = state.sellCarRequests.filter((r) =>
      isIsoDateInIstRange(r.createdAt, range, customStart, customEnd)
    );
    const exchangeRequests = state.exchangeRequests.filter((r) =>
      isIsoDateInIstRange(r.createdAt, range, customStart, customEnd)
    );
    const financeRequests = state.financeRequests.filter((r) =>
      isIsoDateInIstRange(r.createdAt, range, customStart, customEnd)
    );

    const convertedLeads = visibleLeads.filter((l) => l.status === 'converted').length;
    const conversionRate =
      visibleLeads.length > 0 ? Number(((convertedLeads / visibleLeads.length) * 100).toFixed(1)) : 0;

    // Aggregations for charts
    const countBy = <T,>(arr: T[], getKey: (item: T) => string) => {
      const map = new Map<string, number>();
      for (const item of arr) {
        const k = getKey(item);
        map.set(k, (map.get(k) || 0) + 1);
      }
      return Array.from(map.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
    };

    const priceBuckets = [
      { name: 'Under ₹3L', min: 0, max: 300000 },
      { name: '₹3L – ₹5L', min: 300001, max: 500000 },
      { name: '₹5L – ₹8L', min: 500001, max: 800000 },
      { name: '₹8L – ₹10L', min: 800001, max: 1000000 },
      { name: 'Above ₹10L', min: 1000001, max: Infinity },
      { name: 'Price Unknown', min: -1, max: -1 },
    ].map((b) => ({
      name: b.name,
      count: activeVehicles.filter((v) =>
        b.min === -1
          ? v.askingPrice === null
          : v.askingPrice !== null && v.askingPrice >= b.min && v.askingPrice <= b.max
      ).length,
    }));

    const funnelStages: Array<{ stage: string; statuses: LeadStatus[] }> = [
      { stage: 'New', statuses: ['new', 'callback_requested'] },
      { stage: 'Assigned', statuses: ['assigned'] },
      { stage: 'Contacted', statuses: ['contacted', 'follow_up_pending'] },
      { stage: 'Interested', statuses: ['interested'] },
      { stage: 'Test Drive', statuses: ['test_drive_scheduled'] },
      { stage: 'Negotiation', statuses: ['negotiation'] },
      { stage: 'Converted', statuses: ['converted'] },
    ];

    const leadFunnel = funnelStages.map((f) => ({
      name: f.stage,
      count: visibleLeads.filter((l) => f.statuses.includes(l.status)).length,
    }));

    const monthlyEnquiries = countBy(visibleLeads, (l) => getIstDateString(new Date(l.createdAt)).slice(0, 7))
      .sort((a, b) => a.name.localeCompare(b.name));

    const staffPerformance = state.staff.map((s) => {
      const assigned = visibleLeads.filter((l) => l.assignedToUserId === s.id);
      const converted = assigned.filter((l) => l.status === 'converted').length;
      const appts = appointments.filter((a) => a.assignedStaffId === s.id).length;
      return {
        name: s.fullName,
        role: s.role,
        assigned: assigned.length,
        contacted: assigned.filter((l) => l.status !== 'new' && l.status !== 'assigned').length,
        converted,
        appointments: appts,
      };
    });

    const mostViewedCars = activeVehicles
      .filter((v) => v.viewCount > 0)
      .sort((a, b) => b.viewCount - a.viewCount)
      .slice(0, 6)
      .map((v) => ({ name: v.title, views: v.viewCount, stockId: v.stockId }));

    res.json({
      timezone: 'Asia/Kolkata',
      range,
      metrics: {
        totalInventory: activeVehicles.length,
        availableVehicles: activeVehicles.filter((v) => v.availabilityStatus === 'available').length,
        unconfirmedVehicles: activeVehicles.filter((v) => v.availabilityStatus === 'unconfirmed').length,
        reservedVehicles: activeVehicles.filter((v) => v.availabilityStatus === 'reserved').length,
        soldVehicles: activeVehicles.filter((v) => v.availabilityStatus === 'sold').length,
        draftVehicles: activeVehicles.filter((v) => v.publicationStatus === 'draft').length,
        pendingVerification: state.verificationQueue.filter((q) => q.status === 'open').length,
        missingMediaVehicles: activeVehicles.filter((v) => !v.coverImageUrl && v.media.length === 0).length,
        totalLeads: visibleLeads.length,
        newLeads: visibleLeads.filter((l) => l.status === 'new').length,
        contactedLeads: visibleLeads.filter((l) => l.status === 'contacted').length,
        interestedLeads: visibleLeads.filter((l) => l.status === 'interested').length,
        pendingCallbacks: visibleLeads.filter((l) => l.status === 'callback_requested').length,
        todaysAppointments: state.testDriveAppointments.filter(
          (a) => a.preferredDate === todayIst && a.status !== 'cancelled'
        ).length,
        upcomingTestDrives: state.testDriveAppointments.filter(
          (a) => a.preferredDate >= todayIst && (a.status === 'requested' || a.status === 'confirmed')
        ).length,
        sellCarRequests: sellRequests.length,
        exchangeEnquiries: exchangeRequests.length,
        financeEnquiries: financeRequests.length,
        convertedLeads,
        conversionRate,
      },
      charts: {
        monthlyEnquiries,
        leadsBySource: countBy(visibleLeads, (l) => l.source.replace(/_/g, ' ')),
        inventoryByBrand: countBy(activeVehicles, (v) => v.brand),
        inventoryByCategory: countBy(activeVehicles, (v) => v.bodyType),
        inventoryByFuel: countBy(activeVehicles, (v) => v.fuel),
        priceDistribution: priceBuckets,
        leadFunnel,
        mostViewedCars,
        staffPerformance,
        appointmentTrends: countBy(appointments, (a) => a.preferredDate).sort((a, b) =>
          a.name.localeCompare(b.name)
        ),
      },
      integrationsStatus: env.integrationsStatus,
      appMode: env.appMode,
    });
  });

  // ============================================================================
  // ADMIN INVENTORY CRUD
  // ============================================================================

  app.get('/api/admin/vehicles', requireAuth, requirePermission('inventory:view'), (req, res) => {
    const state = store.getState();
    const includeDeleted = req.query.includeDeleted === 'true';
    const items = state.vehicles.filter((v) => (includeDeleted ? true : !v.deletedAt));
    res.json({ items, total: items.length });
  });

  app.post('/api/admin/vehicles', requireAuth, requirePermission('inventory:manage'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const brand = sanitizeString(body.brand, 60);
    const model = sanitizeString(body.model, 80);
    const stockId = sanitizeString(body.stockId, 40) || `MTM-${Date.now().toString().slice(-4)}`;

    if (!brand || !model) {
      res.status(400).json({ error: 'Brand and Model are required.' });
      return;
    }

    const state = store.getState();
    const now = new Date().toISOString();
    const variant = sanitizeOptionalString(body.variant, 80);
    const manufacturingYear = body.manufacturingYear ? Number(body.manufacturingYear) : null;
    const title =
      sanitizeOptionalString(body.title, 160) ||
      `${manufacturingYear ?? ''} ${brand} ${model}${variant ? ` ${variant}` : ''}`.trim();

    const canPublish = hasPermission(req.staffUser!.role, 'inventory:publish');
    const requestedPub = (sanitizeString(body.publicationStatus, 30) || 'draft') as PublicationStatus;
    const publicationStatus: PublicationStatus =
      requestedPub === 'published' && !canPublish ? 'pending_review' : requestedPub;

    const askingPrice =
      body.askingPrice !== null && body.askingPrice !== '' && body.askingPrice !== undefined
        ? Number(body.askingPrice)
        : null;

    const vehicle: Vehicle = {
      id: `veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      slug: createVehicleSlug(brand, model, manufacturingYear, stockId),
      stockId,
      brand,
      model,
      variant,
      title,
      manufacturingYear,
      registrationYear: body.registrationYear ? Number(body.registrationYear) : null,
      bodyType: (sanitizeString(body.bodyType, 30) || 'Hatchback') as Vehicle['bodyType'],
      fuel: (sanitizeString(body.fuel, 30) || 'Petrol') as Vehicle['fuel'],
      transmission: (sanitizeString(body.transmission, 30) || 'Manual') as Vehicle['transmission'],
      engineCapacityCc: body.engineCapacityCc ? Number(body.engineCapacityCc) : null,
      kilometres:
        body.kilometres !== null && body.kilometres !== '' && body.kilometres !== undefined
          ? Number(body.kilometres)
          : null,
      colour: sanitizeOptionalString(body.colour, 60),
      seatingCapacity: body.seatingCapacity ? Number(body.seatingCapacity) : null,
      features: Array.isArray(body.features)
        ? body.features.map((f: unknown) => sanitizeString(f, 80)).filter(Boolean).slice(0, 30)
        : [],
      ownershipCount: sanitizeOptionalString(body.ownershipCount, 40),
      registrationState: sanitizeOptionalString(body.registrationState, 60),
      insuranceStatus: sanitizeOptionalString(body.insuranceStatus, 80),
      serviceHistoryStatus: sanitizeOptionalString(body.serviceHistoryStatus, 80),
      inspectionStatus: sanitizeOptionalString(body.inspectionStatus, 80),
      knownConditionDetails: sanitizeOptionalString(body.knownConditionDetails, 600),
      documentationStatus: sanitizeOptionalString(body.documentationStatus, 120),
      askingPrice: askingPrice !== null && Number.isFinite(askingPrice) ? askingPrice : null,
      previousPrice:
        body.previousPrice !== null && body.previousPrice !== '' && body.previousPrice !== undefined
          ? Number(body.previousPrice)
          : null,
      negotiable: Boolean(body.negotiable),
      priceOnRequest: Boolean(body.priceOnRequest) || askingPrice === null,
      promotionalPrice: body.promotionalPrice ? Number(body.promotionalPrice) : null,
      offerExpiryDate: sanitizeOptionalString(body.offerExpiryDate, 20),
      coverImageUrl: sanitizeOptionalString(body.coverImageUrl, 400),
      imageType: (sanitizeString(body.imageType, 40) || (body.coverImageUrl ? 'original' : 'placeholder')) as Vehicle['imageType'],
      media: Array.isArray(body.media) ? body.media.slice(0, 20) : [],
      sourcePlatform: (sanitizeString(body.sourcePlatform, 30) || 'Manual') as Vehicle['sourcePlatform'],
      sourceSellerId: sanitizeOptionalString(body.sourceSellerId, 60),
      sourceListingId: sanitizeOptionalString(body.sourceListingId, 80),
      sourceUrl: sanitizeOptionalString(body.sourceUrl, 400),
      alternateSourceUrls: Array.isArray(body.alternateSourceUrls)
        ? body.alternateSourceUrls.map((u: unknown) => sanitizeString(u, 400)).filter(Boolean)
        : [],
      sourceDate: sanitizeOptionalString(body.sourceDate, 20),
      lastCheckedDate: sanitizeOptionalString(body.lastCheckedDate, 20) || getIstDateString(),
      verificationNotes: sanitizeOptionalString(body.verificationNotes, 500),
      availabilityStatus: (sanitizeString(body.availabilityStatus, 30) || 'unconfirmed') as AvailabilityStatus,
      sourceVerificationStatus: (sanitizeString(body.sourceVerificationStatus, 30) ||
        'pending') as SourceVerificationStatus,
      publicationStatus,
      mediaPermission: (sanitizeString(body.mediaPermission, 30) || 'unknown') as MediaPermissionStatus,
      featured: Boolean(body.featured),
      isHistoricalReference: false,
      assignedInventoryManagerId: sanitizeOptionalString(body.assignedInventoryManagerId, 80) || req.staffUser!.id,
      viewCount: 0,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    state.vehicles.unshift(vehicle);
    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'vehicle_created',
      resourceType: 'vehicle',
      resourceId: vehicle.id,
      details: `Added ${vehicle.stockId} — ${vehicle.title} (${vehicle.publicationStatus} / ${vehicle.availabilityStatus})`,
    });
    store.save();
    res.status(201).json({ vehicle });
  });

  app.put('/api/admin/vehicles/:id', requireAuth, requirePermission('inventory:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const vehicle = state.vehicles.find((v) => v.id === req.params.id && !v.deletedAt);
    if (!vehicle) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }

    const body = req.body || {};
    const now = new Date().toISOString();
    const prevPrice = vehicle.askingPrice;
    const prevAvail = vehicle.availabilityStatus;
    const prevPub = vehicle.publicationStatus;

    if (body.brand) vehicle.brand = sanitizeString(body.brand, 60);
    if (body.model) vehicle.model = sanitizeString(body.model, 80);
    if (body.variant !== undefined) vehicle.variant = sanitizeOptionalString(body.variant, 80);
    if (body.stockId) vehicle.stockId = sanitizeString(body.stockId, 40);
    if (body.manufacturingYear !== undefined) {
      vehicle.manufacturingYear = body.manufacturingYear ? Number(body.manufacturingYear) : null;
    }
    if (body.registrationYear !== undefined) {
      vehicle.registrationYear = body.registrationYear ? Number(body.registrationYear) : null;
    }
    if (body.bodyType) vehicle.bodyType = sanitizeString(body.bodyType, 30) as Vehicle['bodyType'];
    if (body.fuel) vehicle.fuel = sanitizeString(body.fuel, 30) as Vehicle['fuel'];
    if (body.transmission) vehicle.transmission = sanitizeString(body.transmission, 30) as Vehicle['transmission'];
    if (body.kilometres !== undefined) {
      vehicle.kilometres = body.kilometres !== null && body.kilometres !== '' ? Number(body.kilometres) : null;
    }
    if (body.colour !== undefined) vehicle.colour = sanitizeOptionalString(body.colour, 60);
    if (body.seatingCapacity !== undefined) {
      vehicle.seatingCapacity = body.seatingCapacity ? Number(body.seatingCapacity) : null;
    }
    if (body.engineCapacityCc !== undefined) {
      vehicle.engineCapacityCc = body.engineCapacityCc ? Number(body.engineCapacityCc) : null;
    }
    if (Array.isArray(body.features)) {
      vehicle.features = body.features.map((f: unknown) => sanitizeString(f, 80)).filter(Boolean);
    }
    if (body.ownershipCount !== undefined) vehicle.ownershipCount = sanitizeOptionalString(body.ownershipCount, 40);
    if (body.registrationState !== undefined) vehicle.registrationState = sanitizeOptionalString(body.registrationState, 60);
    if (body.insuranceStatus !== undefined) vehicle.insuranceStatus = sanitizeOptionalString(body.insuranceStatus, 80);
    if (body.serviceHistoryStatus !== undefined) vehicle.serviceHistoryStatus = sanitizeOptionalString(body.serviceHistoryStatus, 80);
    if (body.inspectionStatus !== undefined) vehicle.inspectionStatus = sanitizeOptionalString(body.inspectionStatus, 80);
    if (body.knownConditionDetails !== undefined) vehicle.knownConditionDetails = sanitizeOptionalString(body.knownConditionDetails, 600);
    if (body.documentationStatus !== undefined) vehicle.documentationStatus = sanitizeOptionalString(body.documentationStatus, 120);
    if (body.askingPrice !== undefined) {
      const nextPrice = body.askingPrice !== null && body.askingPrice !== '' ? Number(body.askingPrice) : null;
      if (nextPrice !== prevPrice) {
        vehicle.previousPrice = prevPrice;
        vehicle.askingPrice = nextPrice;
        state.vehiclePriceHistory.unshift({
          id: `ph-${Date.now()}`,
          vehicleId: vehicle.id,
          previousPrice: prevPrice,
          newPrice: nextPrice,
          reason: sanitizeString(body.priceChangeReason, 160) || 'Admin price update',
          changedBy: req.staffUser!.email,
          changedAt: now,
        });
      }
    }
    if (body.negotiable !== undefined) vehicle.negotiable = Boolean(body.negotiable);
    if (body.priceOnRequest !== undefined) vehicle.priceOnRequest = Boolean(body.priceOnRequest);
    if (body.coverImageUrl !== undefined) vehicle.coverImageUrl = sanitizeOptionalString(body.coverImageUrl, 400);
    if (Array.isArray(body.media)) vehicle.media = body.media.slice(0, 20);
    if (body.featured !== undefined) vehicle.featured = Boolean(body.featured);
    if (body.availabilityStatus) vehicle.availabilityStatus = body.availabilityStatus as AvailabilityStatus;
    if (body.sourceVerificationStatus) {
      vehicle.sourceVerificationStatus = body.sourceVerificationStatus as SourceVerificationStatus;
    }
    if (body.publicationStatus) vehicle.publicationStatus = body.publicationStatus as PublicationStatus;
    if (body.mediaPermission) vehicle.mediaPermission = body.mediaPermission as MediaPermissionStatus;
    if (body.sourcePlatform) vehicle.sourcePlatform = body.sourcePlatform as Vehicle['sourcePlatform'];
    if (body.sourceListingId !== undefined) vehicle.sourceListingId = sanitizeOptionalString(body.sourceListingId, 80);
    if (body.sourceUrl !== undefined) vehicle.sourceUrl = sanitizeOptionalString(body.sourceUrl, 400);
    if (body.verificationNotes !== undefined) vehicle.verificationNotes = sanitizeOptionalString(body.verificationNotes, 500);

    vehicle.title =
      sanitizeOptionalString(body.title, 160) ||
      `${vehicle.manufacturingYear ?? ''} ${vehicle.brand} ${vehicle.model}${vehicle.variant ? ` ${vehicle.variant}` : ''}`.trim();
    vehicle.updatedAt = now;

    if (vehicle.availabilityStatus !== prevAvail) {
      state.vehicleStatusHistory.unshift({
        id: `sh-${Date.now()}-a`,
        vehicleId: vehicle.id,
        field: 'availabilityStatus',
        previousValue: prevAvail,
        newValue: vehicle.availabilityStatus,
        note: 'Availability updated',
        changedBy: req.staffUser!.email,
        changedAt: now,
      });
      if (vehicle.availabilityStatus === 'reserved' || vehicle.availabilityStatus === 'sold') {
        store.addNotification({
          recipientRole: 'all_admins',
          recipientUserId: null,
          type: vehicle.availabilityStatus === 'sold' ? 'vehicle_sold' : 'vehicle_reserved',
          title: `Vehicle Marked ${vehicle.availabilityStatus.toUpperCase()}: ${vehicle.title}`,
          body: `${vehicle.stockId} updated by ${req.staffUser!.fullName}.`,
          relatedRecordId: vehicle.id,
          channel: 'in_app',
          status: 'unread',
        });
      }
    }
    if (vehicle.publicationStatus !== prevPub) {
      state.vehicleStatusHistory.unshift({
        id: `sh-${Date.now()}-p`,
        vehicleId: vehicle.id,
        field: 'publicationStatus',
        previousValue: prevPub,
        newValue: vehicle.publicationStatus,
        note: 'Publication status updated',
        changedBy: req.staffUser!.email,
        changedAt: now,
      });
    }

    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'vehicle_updated',
      resourceType: 'vehicle',
      resourceId: vehicle.id,
      details: `Updated ${vehicle.stockId} (${vehicle.availabilityStatus} / ${vehicle.publicationStatus})`,
    });
    store.save();
    res.json({ vehicle });
  });

  app.post('/api/admin/vehicles/:id/duplicate', requireAuth, requirePermission('inventory:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const src = state.vehicles.find((v) => v.id === req.params.id && !v.deletedAt);
    if (!src) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }
    const now = new Date().toISOString();
    const newStock = `${src.stockId}-COPY`;
    const copy: Vehicle = {
      ...src,
      id: `veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      stockId: newStock,
      slug: createVehicleSlug(src.brand, src.model, src.manufacturingYear, newStock),
      publicationStatus: 'draft',
      availabilityStatus: 'unconfirmed',
      featured: false,
      viewCount: 0,
      sourceListingId: null,
      createdAt: now,
      updatedAt: now,
    };
    state.vehicles.unshift(copy);
    store.save();
    res.status(201).json({ vehicle: copy });
  });

  app.post('/api/admin/vehicles/bulk', requireAuth, requirePermission('inventory:manage'), (req: AuthedRequest, res) => {
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const action = sanitizeString(req.body?.action, 40);
    const state = store.getState();
    const now = new Date().toISOString();
    let updated = 0;

    for (const v of state.vehicles) {
      if (!ids.includes(v.id) || v.deletedAt) continue;
      if (action === 'archive') v.publicationStatus = 'archived';
      else if (action === 'publish') v.publicationStatus = 'published';
      else if (action === 'mark_available') v.availabilityStatus = 'available';
      else if (action === 'mark_sold') v.availabilityStatus = 'sold';
      else if (action === 'mark_reserved') v.availabilityStatus = 'reserved';
      else continue;
      v.updatedAt = now;
      updated++;
    }

    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: `vehicle_bulk_${action}`,
      resourceType: 'vehicle',
      resourceId: null,
      details: `Bulk updated ${updated} vehicles with action ${action}.`,
    });
    store.save();
    res.json({ updated });
  });

  app.delete('/api/admin/vehicles/:id', requireAuth, requirePermission('inventory:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const vehicle = state.vehicles.find((v) => v.id === req.params.id && !v.deletedAt);
    if (!vehicle) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }
    vehicle.deletedAt = new Date().toISOString();
    vehicle.publicationStatus = 'archived';
    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'vehicle_soft_deleted',
      resourceType: 'vehicle',
      resourceId: vehicle.id,
      details: `Archived & soft-deleted ${vehicle.stockId}`,
    });
    store.save();
    res.json({ ok: true });
  });

  app.get('/api/admin/vehicles/:id/history', requireAuth, requirePermission('inventory:view'), (req, res) => {
    const state = store.getState();
    res.json({
      priceHistory: state.vehiclePriceHistory.filter((h) => h.vehicleId === req.params.id),
      statusHistory: state.vehicleStatusHistory.filter((h) => h.vehicleId === req.params.id),
    });
  });

  // ============================================================================
  // OLX & CARWALE IMPORT CENTRE & VERIFICATION QUEUE
  // ============================================================================

  app.get('/api/admin/imports', requireAuth, requirePermission('import:manage'), (_req, res) => {
    const state = store.getState();
    res.json({
      jobs: state.importJobs,
      stagedListings: state.importedListings,
      verificationQueue: state.verificationQueue,
      lastMigrationReport: state.lastMigrationReport,
      autoSyncEnabled: state.siteSettings.integrations.autoSyncEnabled,
    });
  });

  // SSRF-protected URL intake (validates allowlist host, never bypasses CAPTCHA/anti-bot)
  app.post('/api/admin/imports/url', requireAuth, requirePermission('import:manage'), (req: AuthedRequest, res) => {
    const rawUrls: string[] = Array.isArray(req.body?.urls)
      ? req.body.urls
      : typeof req.body?.url === 'string'
      ? [req.body.url]
      : [];

    if (rawUrls.length === 0 || rawUrls.length > 25) {
      res.status(400).json({ error: 'Provide between 1 and 25 listing URLs.' });
      return;
    }

    const state = store.getState();
    const jobId = `job-url-${Date.now()}`;
    const staged: ImportedListing[] = [];
    const rejected: Array<{ url: string; reason: string }> = [];

    for (const raw of rawUrls) {
      const check = validateImportUrlHost(raw);
      if (!check.allowed || !check.normalizedUrl || !check.platform) {
        rejected.push({ url: raw, reason: check.reason || 'Blocked URL' });
        continue;
      }

      const idMatch = check.normalizedUrl.match(/iid-(\d+)|\/(\d{6,})|\/([a-z0-9-]+)\/?$/i);
      const sourceListingId = idMatch ? (idMatch[1] || idMatch[2] || idMatch[3]) : null;

      const entry = stageImportedRecord(
        {
          sourcePlatform: check.platform,
          sellerName: 'MT Motors',
          sellerId: check.platform === 'OLX' ? '431532751' : 'mt-car-deal',
          sourceListingId,
          sourceUrl: check.normalizedUrl,
          title: sanitizeOptionalString(req.body?.title, 140) || `${check.platform} Reference Listing`,
          brand: sanitizeString(req.body?.brand, 60) || 'Pending Review',
          model: sanitizeString(req.body?.model, 80) || 'Verify From Source URL',
          manufacturingYear: req.body?.manufacturingYear ? Number(req.body.manufacturingYear) : null,
          askingPrice: req.body?.askingPrice ? Number(req.body.askingPrice) : null,
          description:
            'Staged from allowlisted dealer URL. Direct automated scraping is intentionally disabled to respect platform anti-bot/terms; confirm attributes manually before approval.',
        },
        jobId,
        state.vehicles
      );
      entry.validationWarnings.push(
        'Direct automated extraction not performed (no authorized OLX/CarWale API configured). Verify details against the source URL.'
      );
      staged.push(entry);
      state.importedListings.unshift(entry);
    }

    const job: ImportJob = {
      id: jobId,
      method: rawUrls.length > 1 ? 'multi_url' : 'single_url',
      sourcePlatform: staged[0]?.sourcePlatform || 'OLX',
      status: rejected.length > 0 ? 'completed_with_warnings' : 'completed',
      recordsDiscovered: rawUrls.length,
      recordsStaged: staged.length,
      duplicatesDetected: staged.filter((s) => Boolean(s.matchedVehicleId)).length,
      conflictsDetected: staged.filter((s) => s.conflictFlags.length > 0).length,
      errorMessage:
        rejected.length > 0
          ? `${rejected.length} URL(s) rejected by SSRF/allowlist validation.`
          : null,
      createdBy: req.staffUser!.email,
      createdAt: new Date().toISOString(),
    };
    state.importJobs.unshift(job);
    store.save();

    res.status(201).json({ job, staged, rejected });
  });

  app.post('/api/admin/imports/batch', requireAuth, requirePermission('import:manage'), (req: AuthedRequest, res) => {
    const method = (sanitizeString(req.body?.method, 20) || 'json') as ImportJob['method'];
    const sourcePlatform = (sanitizeString(req.body?.sourcePlatform, 30) || 'OLX') as ImportedListing['sourcePlatform'];
    const state = store.getState();

    let rawRecords: Array<Record<string, unknown>> = [];
    if (method === 'csv' && typeof req.body?.csvText === 'string') {
      rawRecords = parseCsvRows(req.body.csvText);
    } else if (Array.isArray(req.body?.records)) {
      rawRecords = req.body.records;
    } else if (typeof req.body?.jsonText === 'string') {
      try {
        const parsed = JSON.parse(req.body.jsonText);
        rawRecords = Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        res.status(400).json({ error: 'Invalid JSON import payload.' });
        return;
      }
    }

    if (rawRecords.length === 0 || rawRecords.length > 200) {
      res.status(400).json({ error: 'Provide between 1 and 200 valid records to stage.' });
      return;
    }

    const jobId = `job-${method}-${Date.now()}`;
    const staged: ImportedListing[] = [];

    for (const r of rawRecords) {
      const yearNum = r.manufacturingYear ?? r.year;
      const priceNum = r.askingPrice ?? r.price;
      const kmNum = r.kilometres ?? r.km;
      const stagedItem = stageImportedRecord(
        {
          sourcePlatform: (sanitizeOptionalString(r.sourcePlatform, 30) as ImportedListing['sourcePlatform']) || sourcePlatform,
          sellerName: sanitizeOptionalString(r.sellerName, 80) || 'MT Motors',
          sellerId: sanitizeOptionalString(r.sellerId, 60),
          sourceListingId: sanitizeOptionalString(r.sourceListingId ?? r.listingId, 80),
          sourceUrl: sanitizeOptionalString(r.sourceUrl ?? r.url, 400),
          title: sanitizeOptionalString(r.title, 160) || undefined,
          brand: sanitizeString(r.brand ?? r.make, 60) || 'Unknown',
          model: sanitizeString(r.model, 80) || 'Unknown',
          variant: sanitizeOptionalString(r.variant, 80),
          manufacturingYear: yearNum !== undefined && yearNum !== '' ? Number(yearNum) : null,
          askingPrice: priceNum !== undefined && priceNum !== '' ? Number(priceNum) : null,
          fuel: sanitizeOptionalString(r.fuel, 30) as ImportedListing['fuel'],
          transmission: sanitizeOptionalString(r.transmission, 30) as ImportedListing['transmission'],
          kilometres: kmNum !== undefined && kmNum !== '' ? Number(kmNum) : null,
          ownershipCount: sanitizeOptionalString(r.ownershipCount ?? r.ownership, 40),
          colour: sanitizeOptionalString(r.colour ?? r.color, 60),
          bodyType: sanitizeOptionalString(r.bodyType, 30) as ImportedListing['bodyType'],
          location: sanitizeOptionalString(r.location, 100) || 'Aliganj, Lucknow',
          description: sanitizeOptionalString(r.description, 500),
          photoReferences: Array.isArray(r.photoReferences)
            ? r.photoReferences.map((u: unknown) => sanitizeString(u, 400)).filter(Boolean)
            : [],
        },
        jobId,
        state.vehicles
      );
      staged.push(stagedItem);
      state.importedListings.unshift(stagedItem);

      if (stagedItem.conflictFlags.length > 0) {
        state.verificationQueue.unshift({
          id: `vq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          vehicleId: stagedItem.matchedVehicleId,
          importedListingId: stagedItem.id,
          title: stagedItem.title,
          sourcePlatform: stagedItem.sourcePlatform,
          sourceListingId: stagedItem.sourceListingId,
          sourceUrl: stagedItem.sourceUrl,
          issueType: stagedItem.matchedVehicleId ? 'possible_duplicate' : 'metadata_conflict',
          severity: 'high',
          details: stagedItem.conflictFlags.join('; '),
          status: 'open',
          resolvedBy: null,
          resolvedAt: null,
          createdAt: new Date().toISOString(),
        });
      }
    }

    const job: ImportJob = {
      id: jobId,
      method,
      sourcePlatform,
      status: staged.some((s) => s.conflictFlags.length > 0) ? 'completed_with_warnings' : 'completed',
      recordsDiscovered: rawRecords.length,
      recordsStaged: staged.length,
      duplicatesDetected: staged.filter((s) => Boolean(s.matchedVehicleId)).length,
      conflictsDetected: staged.filter((s) => s.conflictFlags.length > 0).length,
      errorMessage: null,
      createdBy: req.staffUser!.email,
      createdAt: new Date().toISOString(),
    };
    state.importJobs.unshift(job);

    store.addNotification({
      recipientRole: 'all_admins',
      recipientUserId: null,
      type: 'import_completed',
      title: `Import Staged (${staged.length} records)`,
      body: `${job.duplicatesDetected} possible duplicate(s), ${job.conflictsDetected} conflict(s) routed for review. No records were auto-published.`,
      relatedRecordId: job.id,
      channel: 'in_app',
      status: 'unread',
    });
    store.save();

    res.status(201).json({ job, staged });
  });

  app.post('/api/admin/imports/listings/:id/action', requireAuth, requirePermission('import:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const staged = state.importedListings.find((s) => s.id === req.params.id);
    if (!staged) {
      res.status(404).json({ error: 'Staged listing not found.' });
      return;
    }

    const action = sanitizeString(req.body?.action, 30);
    const now = new Date().toISOString();

    if (action === 'reject') {
      staged.reviewStatus = 'rejected';
      store.save();
      res.json({ staged });
      return;
    }

    if (action === 'merge' && staged.matchedVehicleId) {
      const target = state.vehicles.find((v) => v.id === staged.matchedVehicleId);
      if (!target) {
        res.status(404).json({ error: 'Matched target vehicle no longer exists.' });
        return;
      }
      if (staged.sourceUrl && !target.alternateSourceUrls.includes(staged.sourceUrl) && target.sourceUrl !== staged.sourceUrl) {
        target.alternateSourceUrls.push(staged.sourceUrl);
      }
      target.lastCheckedDate = getIstDateString();
      target.updatedAt = now;
      staged.reviewStatus = 'merged';
      store.addAuditLog({
        actorId: req.staffUser!.id,
        actorEmail: req.staffUser!.email,
        actorRole: req.staffUser!.role,
        action: 'staged_listing_merged',
        resourceType: 'vehicle',
        resourceId: target.id,
        details: `Merged staged reference ${staged.id} into ${target.stockId}, preserving original source URL.`,
      });
      store.save();
      res.json({ staged, vehicle: target });
      return;
    }

    if (action === 'approve_draft') {
      const stockId = `MTM-IMP-${Date.now().toString().slice(-4)}`;
      const newVehicle: Vehicle = {
        id: `veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slug: createVehicleSlug(staged.brand, staged.model, staged.manufacturingYear, stockId),
        stockId,
        brand: staged.brand,
        model: staged.model,
        variant: staged.variant,
        title: staged.title,
        manufacturingYear: staged.manufacturingYear,
        registrationYear: null,
        bodyType: staged.bodyType || 'Hatchback',
        fuel: staged.fuel || 'Petrol',
        transmission: staged.transmission || 'Manual',
        engineCapacityCc: null,
        kilometres: staged.kilometres,
        colour: staged.colour,
        seatingCapacity: null,
        features: [],
        ownershipCount: staged.ownershipCount,
        registrationState: 'Uttar Pradesh',
        insuranceStatus: null,
        serviceHistoryStatus: null,
        inspectionStatus: null,
        knownConditionDetails: staged.description,
        documentationStatus: null,
        askingPrice: staged.askingPrice,
        previousPrice: null,
        negotiable: true,
        priceOnRequest: staged.askingPrice === null,
        promotionalPrice: null,
        offerExpiryDate: null,
        coverImageUrl: null,
        imageType: 'placeholder',
        media: [],
        sourcePlatform: staged.sourcePlatform,
        sourceSellerId: staged.sellerId,
        sourceListingId: staged.sourceListingId,
        sourceUrl: staged.sourceUrl,
        alternateSourceUrls: [],
        sourceDate: staged.listingDate,
        lastCheckedDate: getIstDateString(),
        verificationNotes: 'Approved from staging into Draft. Confirm availability and media permissions before publishing.',
        availabilityStatus: 'unconfirmed',
        sourceVerificationStatus: 'verified',
        publicationStatus: 'draft',
        mediaPermission: 'unknown',
        featured: false,
        isHistoricalReference: false,
        assignedInventoryManagerId: req.staffUser!.id,
        viewCount: 0,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      state.vehicles.unshift(newVehicle);
      staged.reviewStatus = 'approved_new';
      store.save();
      res.status(201).json({ staged, vehicle: newVehicle });
      return;
    }

    res.status(400).json({ error: 'Unsupported staging action.' });
  });

  app.post('/api/admin/imports/run-phase1-migration', requireAuth, requirePermission('import:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const resMig = runIdempotentPhase1Migration(
      PHASE1_MASTER_DATASET,
      state.vehicles,
      state.verificationQueue
    );
    state.vehicles.push(...resMig.vehiclesToAdd);
    state.verificationQueue.push(...resMig.queueItemsToAdd);
    state.lastMigrationReport = resMig.report;
    state.importJobs.unshift({
      id: `job-mig-${Date.now()}`,
      method: 'phase1_migration',
      sourcePlatform: 'OLX',
      status: 'completed',
      recordsDiscovered: resMig.report.totalSourceRecords,
      recordsStaged: resMig.report.importedNewCount,
      duplicatesDetected: resMig.report.duplicatesDetected,
      conflictsDetected: resMig.report.conflictsQueued,
      errorMessage: null,
      createdBy: req.staffUser!.email,
      createdAt: resMig.report.runAt,
    });
    store.save();
    res.json({ report: resMig.report });
  });

  app.patch('/api/admin/verification-queue/:id', requireAuth, requirePermission('import:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const item = state.verificationQueue.find((q) => q.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Verification queue item not found.' });
      return;
    }
    const status = sanitizeString(req.body?.status, 20);
    if (status === 'resolved' || status === 'dismissed' || status === 'open') {
      item.status = status;
      item.resolvedBy = status === 'open' ? null : req.staffUser!.email;
      item.resolvedAt = status === 'open' ? null : new Date().toISOString();
    }
    store.save();
    res.json({ item });
  });

  // ============================================================================
  // CLOUD / SERVER MEDIA LIBRARY
  // ============================================================================

  app.get('/api/admin/media', requireAuth, requirePermission('media:manage'), (_req, res) => {
    const state = store.getState();
    res.json({ items: state.mediaAssets });
  });

  app.post('/api/admin/media/upload', requireAuth, requirePermission('media:manage'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const result = validateAndSaveBase64Upload({
      uploadsRoot: env.uploadsDir,
      folder: sanitizeString(body.folder, 40) || 'vehicles',
      mimeType: sanitizeString(body.mimeType, 60),
      base64Data: typeof body.base64Data === 'string' ? body.base64Data : '',
    });

    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    const state = store.getState();
    const duplicate = state.mediaAssets.find((m) => m.checksum === result.checksum);
    const asset: MediaAsset = {
      id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      filename: result.filename,
      originalName: sanitizeString(body.originalName, 160) || result.filename,
      mimeType: sanitizeString(body.mimeType, 60),
      sizeBytes: result.sizeBytes,
      folder: result.folder,
      storagePath: result.storagePath,
      publicUrl: result.publicUrl,
      altText: sanitizeString(body.altText, 180) || 'MT Motors vehicle media',
      permissionStatus: (sanitizeString(body.permissionStatus, 20) || 'unknown') as MediaPermissionStatus,
      provenance: sanitizeString(body.provenance, 200) || `Uploaded by ${req.staffUser!.fullName}`,
      linkedVehicleId: sanitizeOptionalString(body.linkedVehicleId, 80),
      checksum: result.checksum,
      uploadedBy: req.staffUser!.email,
      createdAt: new Date().toISOString(),
    };

    state.mediaAssets.unshift(asset);
    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'media_uploaded',
      resourceType: 'media',
      resourceId: asset.id,
      details: `Uploaded ${asset.originalName} to ${asset.folder}/ (${asset.permissionStatus})`,
    });
    store.save();

    res.status(201).json({
      asset,
      duplicateWarning: duplicate ? `Duplicate content matches existing asset ${duplicate.originalName}` : null,
    });
  });

  app.patch('/api/admin/media/:id', requireAuth, requirePermission('media:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const asset = state.mediaAssets.find((m) => m.id === req.params.id);
    if (!asset) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    if (req.body?.altText !== undefined) asset.altText = sanitizeString(req.body.altText, 180);
    if (req.body?.permissionStatus) {
      asset.permissionStatus = req.body.permissionStatus as MediaPermissionStatus;
    }
    if (req.body?.provenance !== undefined) asset.provenance = sanitizeString(req.body.provenance, 200);
    if (req.body?.linkedVehicleId !== undefined) {
      asset.linkedVehicleId = sanitizeOptionalString(req.body.linkedVehicleId, 80);
    }
    store.save();
    res.json({ asset });
  });

  app.delete('/api/admin/media/:id', requireAuth, requirePermission('media:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const idx = state.mediaAssets.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    const [removed] = state.mediaAssets.splice(idx, 1);
    const fullPath = path.resolve(env.uploadsDir, removed.storagePath);
    if (fullPath.startsWith(path.resolve(env.uploadsDir) + path.sep) && fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
    store.save();
    res.json({ ok: true });
  });

  // ============================================================================
  // CUSTOMER CRM & LEAD PIPELINE
  // ============================================================================

  app.get('/api/admin/leads', requireAuth, requirePermission('crm:view_assigned'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const user = req.staffUser!;
    const canViewAll = hasPermission(user.role, 'crm:view_all');
    const items = state.customerLeads.filter((l) =>
      canViewAll ? true : l.assignedToUserId === user.id
    );
    const activities = state.leadActivities.filter((a) => items.some((l) => l.id === a.leadId));
    res.json({ items, activities });
  });

  app.post('/api/admin/leads', requireAuth, requirePermission('crm:manage'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const fullName = sanitizeString(body.fullName, 120);
    const phone = sanitizeString(body.phone, 24);
    if (fullName.length < 2 || !isValidPhone(phone)) {
      res.status(400).json({ error: 'Valid full name and phone number are required.' });
      return;
    }

    const lead = createLeadRecord({
      fullName,
      phone,
      email: sanitizeOptionalString(body.email, 160),
      city: sanitizeOptionalString(body.city, 80) || 'Lucknow',
      interestedVehicleId: sanitizeOptionalString(body.interestedVehicleId, 80),
      interestedVehicleTitle: sanitizeOptionalString(body.interestedVehicleTitle, 140),
      advertisedPrice: body.advertisedPrice ? Number(body.advertisedPrice) : null,
      budgetRange: sanitizeOptionalString(body.budgetRange, 60),
      enquiryType: sanitizeString(body.enquiryType, 60) || 'Manual Dealership Entry',
      preferredContactMethod: 'phone',
      message: sanitizeOptionalString(body.message, 600),
      consentGiven: true,
      source: (sanitizeString(body.source, 40) || 'manual_entry') as LeadSource,
      utm: extractUtm(body),
    });
    lead.assignedToUserId = sanitizeOptionalString(body.assignedToUserId, 80) || req.staffUser!.id;
    store.save();
    res.status(201).json({ lead });
  });

  app.post('/api/admin/leads/import-csv', requireAuth, requirePermission('crm:manage'), (req: AuthedRequest, res) => {
    const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
    const source = (sanitizeString(req.body?.source, 40) || 'meta_instant_form') as LeadSource;
    const rows = parseCsvRows(csvText);
    if (rows.length === 0 || rows.length > 500) {
      res.status(400).json({ error: 'Provide a valid CSV with 1 to 500 rows.' });
      return;
    }

    const state = store.getState();
    const existingMetaIds = new Set(
      state.customerLeads.map((l) => l.metaLeadId).filter((id): id is string => Boolean(id))
    );
    let imported = 0;
    let skippedDuplicates = 0;

    for (const r of rows) {
      const metaLeadId = sanitizeOptionalString(r.meta_lead_id || r.id || r.lead_id, 100);
      if (metaLeadId && existingMetaIds.has(metaLeadId)) {
        skippedDuplicates++;
        continue;
      }
      const fullName = sanitizeString(r.full_name || r.fullName || r.name, 120);
      const phone = sanitizeString(r.phone_number || r.phone, 24);
      if (!fullName || !isValidPhone(phone)) continue;

      const lead = createLeadRecord({
        fullName,
        phone,
        email: sanitizeOptionalString(r.email, 160),
        city: sanitizeOptionalString(r.city, 80) || 'Lucknow',
        interestedVehicleId: null,
        interestedVehicleTitle: sanitizeOptionalString(r.vehicle || r.interested_vehicle, 140),
        advertisedPrice: null,
        budgetRange: sanitizeOptionalString(r.budget, 60),
        enquiryType: source === 'meta_instant_form' ? 'Meta Instant Form Lead' : 'CSV Imported Lead',
        preferredContactMethod: 'phone',
        message: sanitizeOptionalString(r.message || r.notes, 500),
        consentGiven: true,
        source,
        utm: {
          utm_source: sanitizeOptionalString(r.utm_source || (source === 'meta_instant_form' ? 'meta' : null), 80),
          utm_medium: sanitizeOptionalString(r.utm_medium || 'paid_social', 80),
          utm_campaign: sanitizeOptionalString(r.campaign_name || r.utm_campaign, 120),
          utm_content: sanitizeOptionalString(r.ad_name || r.utm_content, 120),
          utm_term: null,
        },
      });
      lead.metaLeadId = metaLeadId;
      lead.metaFormId = sanitizeOptionalString(r.form_id, 80);
      lead.metaCampaignId = sanitizeOptionalString(r.campaign_id, 80);
      if (metaLeadId) existingMetaIds.add(metaLeadId);
      imported++;
    }

    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'leads_csv_imported',
      resourceType: 'customerLeads',
      resourceId: null,
      details: `Imported ${imported} leads from CSV (${skippedDuplicates} duplicate Meta lead IDs skipped).`,
    });
    store.save();
    res.status(201).json({ imported, skippedDuplicates });
  });

  app.patch('/api/admin/leads/:id', requireAuth, requirePermission('crm:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const lead = state.customerLeads.find((l) => l.id === req.params.id);
    if (!lead) {
      res.status(404).json({ error: 'Lead not found.' });
      return;
    }
    const user = req.staffUser!;
    if (!hasPermission(user.role, 'crm:view_all') && lead.assignedToUserId !== user.id) {
      res.status(403).json({ error: 'You can only update leads assigned to you.' });
      return;
    }

    const body = req.body || {};
    const now = new Date().toISOString();
    const prevStatus = lead.status;

    if (body.status && body.status !== prevStatus) {
      lead.status = body.status as LeadStatus;
      if (!lead.firstResponseAt && body.status === 'contacted') {
        lead.firstResponseAt = now;
      }
      if (body.status === 'converted' && !lead.convertedAt) {
        lead.convertedAt = now;
      }
      state.leadActivities.unshift({
        id: `act-${Date.now()}`,
        leadId: lead.id,
        type: 'status_change',
        message: `Status changed from ${prevStatus.replace(/_/g, ' ')} to ${lead.status.replace(/_/g, ' ')}.`,
        createdBy: user.fullName,
        createdAt: now,
      });
    }
    if (body.priority) lead.priority = body.priority;
    if (body.followUpDate !== undefined) lead.followUpDate = sanitizeOptionalString(body.followUpDate, 20);
    if (body.lostReason !== undefined) lead.lostReason = sanitizeOptionalString(body.lostReason, 200);
    if (body.assignedToUserId !== undefined && hasPermission(user.role, 'crm:assign')) {
      lead.assignedToUserId = sanitizeOptionalString(body.assignedToUserId, 80);
      if (lead.status === 'new' && lead.assignedToUserId) {
        lead.status = 'assigned';
      }
      state.leadActivities.unshift({
        id: `act-${Date.now()}-asgn`,
        leadId: lead.id,
        type: 'assignment',
        message: lead.assignedToUserId ? 'Lead assigned to sales staff.' : 'Lead unassigned.',
        createdBy: user.fullName,
        createdAt: now,
      });
    }
    lead.updatedAt = now;
    store.save();
    res.json({ lead });
  });

  app.post('/api/admin/leads/bulk-assign', requireAuth, requirePermission('crm:assign'), (req: AuthedRequest, res) => {
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const staffId = sanitizeOptionalString(req.body?.assignedToUserId, 80);
    const state = store.getState();
    const now = new Date().toISOString();
    let count = 0;

    for (const l of state.customerLeads) {
      if (!ids.includes(l.id)) continue;
      l.assignedToUserId = staffId;
      if (l.status === 'new' && staffId) l.status = 'assigned';
      l.updatedAt = now;
      count++;
    }
    store.save();
    res.json({ updated: count });
  });

  app.post('/api/admin/leads/:id/activities', requireAuth, requirePermission('crm:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const lead = state.customerLeads.find((l) => l.id === req.params.id);
    if (!lead) {
      res.status(404).json({ error: 'Lead not found.' });
      return;
    }
    const user = req.staffUser!;
    if (!hasPermission(user.role, 'crm:view_all') && lead.assignedToUserId !== user.id) {
      res.status(403).json({ error: 'Unauthorized lead access.' });
      return;
    }
    const message = sanitizeString(req.body?.message, 800);
    if (!message) {
      res.status(400).json({ error: 'Note message is required.' });
      return;
    }
    const activity: LeadActivity = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      leadId: lead.id,
      type: (sanitizeString(req.body?.type, 20) || 'note') as LeadActivity['type'],
      message,
      createdBy: user.fullName,
      createdAt: new Date().toISOString(),
    };
    state.leadActivities.unshift(activity);
    lead.updatedAt = activity.createdAt;
    store.save();
    res.status(201).json({ activity });
  });

  // Privacy deletion workflow (Super Admin / Dealership Manager)
  app.delete('/api/admin/leads/:id', requireAuth, requirePermission('crm:assign'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const idx = state.customerLeads.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Lead not found.' });
      return;
    }
    const [deleted] = state.customerLeads.splice(idx, 1);
    state.leadActivities = state.leadActivities.filter((a) => a.leadId !== deleted.id);
    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'customer_lead_deleted_privacy',
      resourceType: 'customerLeads',
      resourceId: deleted.id,
      details: 'Customer record permanently deleted under privacy workflow.',
    });
    store.save();
    res.json({ ok: true });
  });

  // ============================================================================
  // TEST DRIVES, SELL CAR, EXCHANGE, FINANCE MANAGEMENT
  // ============================================================================

  app.get('/api/admin/appointments', requireAuth, requirePermission('appointments:view'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const canAll = hasPermission(req.staffUser!.role, 'crm:view_all');
    const items = state.testDriveAppointments.filter((a) =>
      canAll ? true : a.assignedStaffId === req.staffUser!.id || a.assignedStaffId === null
    );
    res.json({ items });
  });

  app.patch('/api/admin/appointments/:id', requireAuth, requirePermission('appointments:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const apt = state.testDriveAppointments.find((a) => a.id === req.params.id);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }

    const nextDate = sanitizeOptionalString(req.body?.preferredDate, 20) || apt.preferredDate;
    const nextSlot = sanitizeOptionalString(req.body?.preferredTimeSlot, 10) || apt.preferredTimeSlot;
    const nextStatus = (sanitizeOptionalString(req.body?.status, 20) || apt.status) as AppointmentStatus;

    if (nextStatus === 'confirmed' || nextStatus === 'rescheduled') {
      const conflict = checkAppointmentConflict(
        state.testDriveAppointments,
        nextDate,
        nextSlot,
        apt.vehicleId,
        state.siteSettings.showroomHourlySlotCapacity,
        apt.id
      );
      if (conflict.hasConflict) {
        res.status(409).json({ error: conflict.reason });
        return;
      }
    }

    apt.preferredDate = nextDate;
    apt.preferredTimeSlot = nextSlot;
    apt.status = nextStatus;
    if (req.body?.assignedStaffId !== undefined) {
      apt.assignedStaffId = sanitizeOptionalString(req.body.assignedStaffId, 80);
    }
    if (req.body?.adminNotes !== undefined) {
      apt.adminNotes = sanitizeOptionalString(req.body.adminNotes, 500);
    }
    apt.updatedAt = new Date().toISOString();

    if (nextStatus === 'confirmed') {
      store.addNotification({
        recipientRole: 'all_admins',
        recipientUserId: null,
        type: 'test_drive_confirmed',
        title: `Test Drive Confirmed: ${apt.customerName}`,
        body: `${apt.vehicleTitle} confirmed for ${apt.preferredDate} at ${apt.preferredTimeSlot} IST.`,
        relatedRecordId: apt.id,
        channel: 'in_app',
        status: 'unread',
      });
    }

    store.save();
    res.json({ appointment: apt });
  });

  app.get('/api/admin/acquisitions', requireAuth, requirePermission('acquisitions:manage'), (_req, res) => {
    const state = store.getState();
    res.json({
      sellRequests: state.sellCarRequests,
      exchangeRequests: state.exchangeRequests,
      financeRequests: state.financeRequests,
    });
  });

  app.patch('/api/admin/sell-requests/:id', requireAuth, requirePermission('acquisitions:manage'), (req, res) => {
    const state = store.getState();
    const item = state.sellCarRequests.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Sell request not found.' });
      return;
    }
    const b = req.body || {};
    if (b.status) item.status = b.status;
    if (b.assignedStaffId !== undefined) item.assignedStaffId = sanitizeOptionalString(b.assignedStaffId, 80);
    if (b.dealerProposedValuation !== undefined) {
      item.dealerProposedValuation = b.dealerProposedValuation ? Number(b.dealerProposedValuation) : null;
    }
    if (b.negotiatedPrice !== undefined) {
      item.negotiatedPrice = b.negotiatedPrice ? Number(b.negotiatedPrice) : null;
    }
    if (b.assessmentNotes !== undefined) item.assessmentNotes = sanitizeOptionalString(b.assessmentNotes, 600);
    item.updatedAt = new Date().toISOString();
    store.save();
    res.json({ item });
  });

  app.post('/api/admin/sell-requests/:id/convert-to-draft', requireAuth, requirePermission('inventory:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const item = state.sellCarRequests.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Sell request not found.' });
      return;
    }
    if (item.convertedVehicleId) {
      res.status(409).json({ error: 'This acquired car has already been converted to an inventory draft.' });
      return;
    }

    const now = new Date().toISOString();
    const stockId = `MTM-ACQ-${Date.now().toString().slice(-4)}`;
    const vehicle: Vehicle = {
      id: `veh-acq-${Date.now()}`,
      slug: createVehicleSlug(item.brand, item.model, item.manufacturingYear, stockId),
      stockId,
      brand: item.brand,
      model: item.model,
      variant: item.variant,
      title: `${item.manufacturingYear} ${item.brand} ${item.model}${item.variant ? ` ${item.variant}` : ''}`.trim(),
      manufacturingYear: item.manufacturingYear,
      registrationYear: item.registrationYear,
      bodyType: 'Hatchback',
      fuel: item.fuel,
      transmission: item.transmission,
      engineCapacityCc: null,
      kilometres: item.kilometres,
      colour: null,
      seatingCapacity: null,
      features: [],
      ownershipCount: item.ownershipCount,
      registrationState: 'Uttar Pradesh',
      insuranceStatus: null,
      serviceHistoryStatus: null,
      inspectionStatus: item.status === 'inspected' || item.status === 'completed' ? 'Showroom Inspected' : null,
      knownConditionDetails: item.assessmentNotes || item.vehicleCondition,
      documentationStatus: null,
      askingPrice: item.negotiatedPrice ?? item.dealerProposedValuation ?? null,
      previousPrice: null,
      negotiable: true,
      priceOnRequest: true,
      promotionalPrice: null,
      offerExpiryDate: null,
      coverImageUrl: null,
      imageType: 'placeholder',
      media: [],
      sourcePlatform: 'SellCarConversion',
      sourceSellerId: null,
      sourceListingId: item.id,
      sourceUrl: null,
      alternateSourceUrls: [],
      sourceDate: getIstDateString(),
      lastCheckedDate: getIstDateString(),
      verificationNotes: 'Converted from customer Sell Car acquisition request. Complete inspection & pricing before publishing.',
      availabilityStatus: 'unconfirmed',
      sourceVerificationStatus: 'verified',
      publicationStatus: 'draft',
      mediaPermission: 'unknown',
      featured: false,
      isHistoricalReference: false,
      assignedInventoryManagerId: req.staffUser!.id,
      viewCount: 0,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    state.vehicles.unshift(vehicle);
    item.convertedVehicleId = vehicle.id;
    item.status = 'completed';
    item.updatedAt = now;
    store.save();
    res.status(201).json({ vehicle, sellRequest: item });
  });

  app.patch('/api/admin/exchange-requests/:id', requireAuth, requirePermission('acquisitions:manage'), (req, res) => {
    const state = store.getState();
    const item = state.exchangeRequests.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Exchange request not found.' });
      return;
    }
    const b = req.body || {};
    if (b.status) item.status = b.status;
    if (b.assignedStaffId !== undefined) item.assignedStaffId = sanitizeOptionalString(b.assignedStaffId, 80);
    if (b.approvedExchangeValuation !== undefined) {
      item.approvedExchangeValuation = b.approvedExchangeValuation ? Number(b.approvedExchangeValuation) : null;
    }
    if (b.inspectionFindings !== undefined) item.inspectionFindings = sanitizeOptionalString(b.inspectionFindings, 600);
    item.updatedAt = new Date().toISOString();
    store.save();
    res.json({ item });
  });

  app.patch('/api/admin/finance-requests/:id', requireAuth, requirePermission('acquisitions:manage'), (req, res) => {
    const state = store.getState();
    const item = state.financeRequests.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Finance request not found.' });
      return;
    }
    const b = req.body || {};
    if (b.status) item.status = b.status;
    if (b.assignedStaffId !== undefined) item.assignedStaffId = sanitizeOptionalString(b.assignedStaffId, 80);
    if (b.notes !== undefined) item.notes = sanitizeOptionalString(b.notes, 600);
    item.updatedAt = new Date().toISOString();
    store.save();
    res.json({ item });
  });

  // ============================================================================
  // CMS, PROMOTIONAL CAMPAIGNS & SITE SETTINGS
  // ============================================================================

  app.get('/api/admin/cms', requireAuth, requirePermission('cms:manage'), (_req, res) => {
    const state = store.getState();
    res.json({
      published: state.cmsPublished,
      draft: state.cmsDraft,
      versions: state.cmsVersions,
    });
  });

  app.put('/api/admin/cms/draft', requireAuth, requirePermission('cms:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const b = req.body || {};
    state.cmsDraft = {
      ...state.cmsDraft,
      heroHeadlineEn: sanitizeString(b.heroHeadlineEn ?? state.cmsDraft.heroHeadlineEn, 180),
      heroHeadlineHi: sanitizeString(b.heroHeadlineHi ?? state.cmsDraft.heroHeadlineHi, 180),
      heroDescriptionEn: sanitizeString(b.heroDescriptionEn ?? state.cmsDraft.heroDescriptionEn, 500),
      heroDescriptionHi: sanitizeString(b.heroDescriptionHi ?? state.cmsDraft.heroDescriptionHi, 500),
      tagline: sanitizeString(b.tagline ?? state.cmsDraft.tagline, 160),
      aboutHeading: sanitizeString(b.aboutHeading ?? state.cmsDraft.aboutHeading, 160),
      aboutBody: sanitizeString(b.aboutBody ?? state.cmsDraft.aboutBody, 2500),
      privacyPolicy: sanitizeString(b.privacyPolicy ?? state.cmsDraft.privacyPolicy, 4000),
      termsAndConditions: sanitizeString(b.termsAndConditions ?? state.cmsDraft.termsAndConditions, 4000),
      disclaimer: sanitizeString(b.disclaimer ?? state.cmsDraft.disclaimer, 2000),
      footerNote: sanitizeString(b.footerNote ?? state.cmsDraft.footerNote, 240),
      seoDefaultTitle: sanitizeString(b.seoDefaultTitle ?? state.cmsDraft.seoDefaultTitle, 120),
      seoDefaultDescription: sanitizeString(b.seoDefaultDescription ?? state.cmsDraft.seoDefaultDescription, 240),
      allowPublicIndexing: Boolean(b.allowPublicIndexing),
      services: Array.isArray(b.services) ? b.services.slice(0, 8) : state.cmsDraft.services,
      faqs: Array.isArray(b.faqs) ? b.faqs.slice(0, 15) : state.cmsDraft.faqs,
    };
    store.save();
    res.json({ draft: state.cmsDraft });
  });

  app.post('/api/admin/cms/publish', requireAuth, requirePermission('cms:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const now = new Date().toISOString();
    const nextVersion = (state.cmsVersions[0]?.version || 0) + 1;
    state.cmsPublished = { ...state.cmsDraft };
    state.cmsVersions.unshift({
      id: `cms-ver-${nextVersion}`,
      version: nextVersion,
      status: 'published',
      snapshot: { ...state.cmsPublished },
      editedBy: req.staffUser!.email,
      note: sanitizeString(req.body?.note, 180) || `Published CMS v${nextVersion}`,
      createdAt: now,
    });
    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'cms_published',
      resourceType: 'cms',
      resourceId: `cms-ver-${nextVersion}`,
      details: `Published CMS version ${nextVersion}.`,
    });
    store.save();
    res.json({ published: state.cmsPublished, versions: state.cmsVersions });
  });

  app.post('/api/admin/cms/rollback/:versionId', requireAuth, requirePermission('cms:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const target = state.cmsVersions.find((v) => v.id === req.params.versionId);
    if (!target) {
      res.status(404).json({ error: 'CMS version not found.' });
      return;
    }
    state.cmsDraft = { ...target.snapshot };
    state.cmsPublished = { ...target.snapshot };
    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'cms_rollback',
      resourceType: 'cms',
      resourceId: target.id,
      details: `Rolled back CMS to version ${target.version}.`,
    });
    store.save();
    res.json({ published: state.cmsPublished, draft: state.cmsDraft });
  });

  app.get('/api/admin/campaigns', requireAuth, requirePermission('promotions:manage'), (_req, res) => {
    res.json({ items: store.getState().promotionalCampaigns });
  });

  app.post('/api/admin/campaigns', requireAuth, requirePermission('promotions:manage'), (req: AuthedRequest, res) => {
    const b = req.body || {};
    const title = sanitizeString(b.title, 120);
    const headline = sanitizeString(b.headline, 160);
    if (!title || !headline) {
      res.status(400).json({ error: 'Campaign title and headline are required.' });
      return;
    }
    const now = new Date().toISOString();
    const camp: PromotionalCampaign = {
      id: `camp-${Date.now()}`,
      title,
      occasion: (sanitizeString(b.occasion, 40) || 'Seasonal') as PromotionalCampaign['occasion'],
      headline,
      supportingText: sanitizeString(b.supportingText, 300),
      ctaLabel: sanitizeString(b.ctaLabel, 40) || 'Explore Inventory',
      targetPath: sanitizeString(b.targetPath, 120) || '/inventory',
      desktopImageUrl: sanitizeOptionalString(b.desktopImageUrl, 400),
      mobileImageUrl: sanitizeOptionalString(b.mobileImageUrl, 400),
      relevantVehicleIds: Array.isArray(b.relevantVehicleIds) ? b.relevantVehicleIds : [],
      startDate: sanitizeString(b.startDate, 20) || getIstDateString(),
      expiryDate: sanitizeString(b.expiryDate, 20) || '2027-01-31',
      status: (sanitizeString(b.status, 20) || 'draft') as PromotionalCampaign['status'],
      dealerApproved: Boolean(b.dealerApproved),
      createdAt: now,
      updatedAt: now,
    };
    store.getState().promotionalCampaigns.unshift(camp);
    store.save();
    res.status(201).json({ campaign: camp });
  });

  app.put('/api/admin/campaigns/:id', requireAuth, requirePermission('promotions:manage'), (req, res) => {
    const state = store.getState();
    const camp = state.promotionalCampaigns.find((c) => c.id === req.params.id);
    if (!camp) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    const b = req.body || {};
    if (b.title) camp.title = sanitizeString(b.title, 120);
    if (b.occasion) camp.occasion = b.occasion;
    if (b.headline) camp.headline = sanitizeString(b.headline, 160);
    if (b.supportingText !== undefined) camp.supportingText = sanitizeString(b.supportingText, 300);
    if (b.ctaLabel) camp.ctaLabel = sanitizeString(b.ctaLabel, 40);
    if (b.targetPath) camp.targetPath = sanitizeString(b.targetPath, 120);
    if (b.startDate) camp.startDate = sanitizeString(b.startDate, 20);
    if (b.expiryDate) camp.expiryDate = sanitizeString(b.expiryDate, 20);
    if (b.status) camp.status = b.status;
    if (b.dealerApproved !== undefined) camp.dealerApproved = Boolean(b.dealerApproved);
    camp.updatedAt = new Date().toISOString();
    store.save();
    res.json({ campaign: camp });
  });

  app.delete('/api/admin/campaigns/:id', requireAuth, requirePermission('promotions:manage'), (req, res) => {
    const state = store.getState();
    state.promotionalCampaigns = state.promotionalCampaigns.filter((c) => c.id !== req.params.id);
    store.save();
    res.json({ ok: true });
  });

  app.get('/api/admin/settings', requireAuth, requirePermission('dashboard:view'), (_req, res) => {
    res.json({
      settings: store.getState().siteSettings,
      serverIntegrations: env.integrationsStatus,
      appMode: env.appMode,
      demoMode: env.demoMode,
    });
  });

  app.put('/api/admin/settings', requireAuth, requirePermission('settings:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const b = req.body || {};

    // Validate any updated URLs to block unsafe schemes
    const urlChecks = [
      b.socialLinks?.instagramUrl,
      b.socialLinks?.facebookUrl,
      b.socialLinks?.youtubeUrl,
      b.socialLinks?.olxProfileUrl,
      b.socialLinks?.carwaleProfileUrl,
    ].filter(Boolean);
    for (const u of urlChecks) {
      if (!validateSafeUrl(u).valid) {
        res.status(400).json({ error: `Invalid social/profile URL provided: ${u}` });
        return;
      }
    }

    state.siteSettings = {
      ...state.siteSettings,
      businessName: sanitizeString(b.businessName ?? state.siteSettings.businessName, 120),
      primaryDisplayName: sanitizeString(b.primaryDisplayName ?? state.siteSettings.primaryDisplayName, 80),
      alternativeBusinessName: sanitizeString(
        b.alternativeBusinessName ?? state.siteSettings.alternativeBusinessName,
        80
      ),
      address: sanitizeString(b.address ?? state.siteSettings.address, 300),
      phone: sanitizeString(b.phone ?? state.siteSettings.phone, 30),
      email: sanitizeString(b.email ?? state.siteSettings.email, 120),
      businessHours: sanitizeString(b.businessHours ?? state.siteSettings.businessHours, 160),
      whatsappConfirmedByDealer:
        b.whatsappConfirmedByDealer !== undefined
          ? Boolean(b.whatsappConfirmedByDealer)
          : state.siteSettings.whatsappConfirmedByDealer,
      showroomHourlySlotCapacity: Math.max(
        1,
        Math.min(10, Number(b.showroomHourlySlotCapacity ?? state.siteSettings.showroomHourlySlotCapacity))
      ),
      branding: {
        ...state.siteSettings.branding,
        ...(b.branding || {}),
      },
      socialLinks: {
        ...state.siteSettings.socialLinks,
        ...(b.socialLinks || {}),
      },
      integrations: {
        ...state.siteSettings.integrations,
        ...(b.integrations || {}),
        // Auto-sync remains disabled unless explicitly authorized via configured API
        autoSyncEnabled: false,
      },
      whatsappTemplates: {
        ...state.siteSettings.whatsappTemplates,
        ...(b.whatsappTemplates || {}),
      },
      updatedAt: new Date().toISOString(),
      updatedBy: req.staffUser!.email,
    };

    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'settings_updated',
      resourceType: 'siteSettings',
      resourceId: null,
      details: 'Updated dealership business settings, branding, or integration config.',
    });
    store.save();
    res.json({ settings: state.siteSettings });
  });

  // ============================================================================
  // STAFF MANAGEMENT, NOTIFICATIONS, AUDIT LOGS & BACKUPS
  // ============================================================================

  app.get('/api/admin/staff', requireAuth, requirePermission('dashboard:view'), (_req, res) => {
    const state = store.getState();
    const list = state.staff.map((s) => ({
      ...store.toPublicStaff(s),
      assignedLeadCount: state.customerLeads.filter((l) => l.assignedToUserId === s.id).length,
      convertedLeadCount: state.customerLeads.filter(
        (l) => l.assignedToUserId === s.id && l.status === 'converted'
      ).length,
    }));
    res.json({ items: list });
  });

  app.post('/api/admin/staff', requireAuth, requirePermission('staff:manage'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const email = sanitizeString(body.email, 160).toLowerCase();
    const fullName = sanitizeString(body.fullName, 120);
    const role = sanitizeString(body.role, 40) as StaffRole;
    const password = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmail(email) || fullName.length < 2 || !VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Provide a valid email, full name, and staff role.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Initial password must be at least 8 characters.' });
      return;
    }

    const state = store.getState();
    if (state.staff.some((s) => s.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'A staff account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const staff: StaffCredentialRecord = {
      id: `staff-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      email,
      fullName,
      phone: sanitizeOptionalString(body.phone, 24),
      role,
      active: true,
      department: sanitizeOptionalString(body.department, 60),
      invitedBy: req.staffUser!.email,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
      passwordHash: hashPassword(password),
    };
    state.staff.push(staff);

    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'staff_created',
      resourceType: 'staff',
      resourceId: staff.id,
      details: `Provisioned ${staff.email} with role ${staff.role}.`,
    });
    store.save();
    res.status(201).json({ staff: store.toPublicStaff(staff) });
  });

  app.patch('/api/admin/staff/:id', requireAuth, requirePermission('staff:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    const target = state.staff.find((s) => s.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }

    const activeSuperAdmins = state.staff.filter((s) => s.role === 'super_admin' && s.active);
    const demotingLastSuperAdmin =
      target.role === 'super_admin' &&
      activeSuperAdmins.length <= 1 &&
      ((req.body?.role && req.body.role !== 'super_admin') || req.body?.active === false);

    if (demotingLastSuperAdmin) {
      res.status(400).json({ error: 'Cannot disable or demote the last active Super Admin.' });
      return;
    }

    if (req.body?.role && VALID_ROLES.includes(req.body.role)) target.role = req.body.role;
    if (req.body?.active !== undefined) {
      target.active = Boolean(req.body.active);
      if (!target.active) {
        state.sessions = state.sessions.filter((s) => s.userId !== target.id);
      }
    }
    if (req.body?.fullName) target.fullName = sanitizeString(req.body.fullName, 120);
    if (req.body?.department !== undefined) target.department = sanitizeOptionalString(req.body.department, 60);
    target.updatedAt = new Date().toISOString();

    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'staff_updated',
      resourceType: 'staff',
      resourceId: target.id,
      details: `Updated ${target.email} (role=${target.role}, active=${target.active}).`,
    });
    store.save();
    res.json({ staff: store.toPublicStaff(target) });
  });

  app.get('/api/admin/notifications', requireAuth, requirePermission('dashboard:view'), (_req, res) => {
    res.json({ items: store.getState().notifications });
  });

  app.patch('/api/admin/notifications/:id/read', requireAuth, requirePermission('dashboard:view'), (req, res) => {
    const state = store.getState();
    if (req.params.id === 'all') {
      state.notifications.forEach((n) => {
        if (n.status === 'unread') n.status = 'read';
      });
    } else {
      const n = state.notifications.find((item) => item.id === req.params.id);
      if (n) n.status = 'read';
    }
    store.save();
    res.json({ ok: true });
  });

  app.get('/api/admin/audit-logs', requireAuth, requirePermission('audit:view'), (_req, res) => {
    res.json({ items: store.getState().auditLogs.slice(0, 300) });
  });

  app.get('/api/admin/backup/export', requireAuth, requirePermission('backup:manage'), (req: AuthedRequest, res) => {
    const state = store.getState();
    store.addAuditLog({
      actorId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      action: 'backup_exported',
      resourceType: 'database',
      resourceId: null,
      details: 'Exported JSON backup snapshot (credentials & active tokens excluded).',
    });
    store.save();

    res.json({
      exportedAt: new Date().toISOString(),
      businessName: state.siteSettings.businessName,
      appMode: env.appMode,
      vehicles: state.vehicles,
      vehiclePriceHistory: state.vehiclePriceHistory,
      vehicleStatusHistory: state.vehicleStatusHistory,
      customerLeads: state.customerLeads,
      leadActivities: state.leadActivities,
      testDriveAppointments: state.testDriveAppointments,
      sellCarRequests: state.sellCarRequests,
      exchangeRequests: state.exchangeRequests,
      financeRequests: state.financeRequests,
      mediaAssets: state.mediaAssets,
      cmsPublished: state.cmsPublished,
      cmsVersions: state.cmsVersions,
      promotionalCampaigns: state.promotionalCampaigns,
      siteSettings: state.siteSettings,
      verificationQueue: state.verificationQueue,
    });
  });

  // ============================================================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC SPA
  // ============================================================================

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve('dist/index.html'));
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve('dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`MT MOTORS & MT CAR DEALS server listening on http://localhost:${env.port} (${env.appMode})`);
    if (env.warnings.length > 0) {
      env.warnings.forEach((w) => console.warn('[Config Notice]', w));
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
