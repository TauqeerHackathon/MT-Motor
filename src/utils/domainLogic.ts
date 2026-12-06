import type {
  ImportedListing,
  MigrationReport,
  Permission,
  PromotionalCampaign,
  StaffRole,
  TestDriveAppointment,
  Vehicle,
  VerificationQueueItem,
} from '../types/domain';

// ============================================================================
// 1. INDIAN NUMBERING SYSTEM CURRENCY & KM FORMATTING
// ============================================================================

export function formatINR(amount: number | null | undefined, priceOnRequest = false): string {
  if (priceOnRequest || amount === null || amount === undefined || !Number.isFinite(amount) || amount <= 0) {
    return 'Price on Request';
  }
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatINRShort(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount) || amount <= 0) {
    return 'Price on Request';
  }
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} Lakh`;
  }
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatKilometres(km: number | null | undefined): string {
  if (km === null || km === undefined || !Number.isFinite(km) || km < 0) {
    return 'Not confirmed';
  }
  return `${Math.round(km).toLocaleString('en-IN')} km`;
}

// ============================================================================
// 2. REDUCING-BALANCE EMI CALCULATOR (INCLUDES 0% INTEREST HANDLING)
// ============================================================================

export interface EmiCalculationResult {
  loanAmount: number;
  monthlyEmi: number;
  totalInterest: number;
  totalPayable: number;
  isIllustrativeOnly: true;
}

export function calculateEMI(
  vehiclePrice: number,
  downPayment: number,
  annualInterestRatePercent: number,
  tenureMonths: number
): EmiCalculationResult {
  const safePrice = Math.max(0, Number.isFinite(vehiclePrice) ? vehiclePrice : 0);
  const safeDown = Math.min(safePrice, Math.max(0, Number.isFinite(downPayment) ? downPayment : 0));
  const loanAmount = Math.max(0, safePrice - safeDown);
  const months = Math.max(1, Math.round(Number.isFinite(tenureMonths) ? tenureMonths : 12));
  const annualRate = Math.max(0, Number.isFinite(annualInterestRatePercent) ? annualInterestRatePercent : 0);

  if (loanAmount === 0) {
    return {
      loanAmount: 0,
      monthlyEmi: 0,
      totalInterest: 0,
      totalPayable: 0,
      isIllustrativeOnly: true,
    };
  }

  if (annualRate === 0) {
    const monthlyEmi = Math.round(loanAmount / months);
    return {
      loanAmount,
      monthlyEmi,
      totalInterest: 0,
      totalPayable: loanAmount,
      isIllustrativeOnly: true,
    };
  }

  const monthlyRate = annualRate / 12 / 100;
  const factor = Math.pow(1 + monthlyRate, months);
  const rawEmi = (loanAmount * monthlyRate * factor) / (factor - 1);
  const monthlyEmi = Math.round(rawEmi);
  const totalPayable = Math.round(rawEmi * months);
  const totalInterest = Math.max(0, totalPayable - loanAmount);

  return {
    loanAmount,
    monthlyEmi,
    totalInterest,
    totalPayable,
    isIllustrativeOnly: true,
  };
}

// ============================================================================
// 3. INDICATIVE CAR EXCHANGE CALCULATION
// ============================================================================

export interface ExchangeEstimateResult {
  desiredVehiclePrice: number;
  expectedExchangeValue: number;
  indicativeBalancePayable: number;
  indicativeRefundOrCredit: number;
  isNonBindingEstimate: true;
}

export function calculateIndicativeExchange(
  desiredVehiclePrice: number,
  expectedExchangeValue: number
): ExchangeEstimateResult {
  const target = Math.max(0, Number.isFinite(desiredVehiclePrice) ? desiredVehiclePrice : 0);
  const tradeIn = Math.max(0, Number.isFinite(expectedExchangeValue) ? expectedExchangeValue : 0);
  const diff = target - tradeIn;
  return {
    desiredVehiclePrice: target,
    expectedExchangeValue: tradeIn,
    indicativeBalancePayable: diff > 0 ? diff : 0,
    indicativeRefundOrCredit: diff < 0 ? Math.abs(diff) : 0,
    isNonBindingEstimate: true,
  };
}

// ============================================================================
// 4. ROLE-BASED ACCESS CONTROL (RBAC) PERMISSION MATRIX
// ============================================================================

export const ROLE_PERMISSIONS: Record<StaffRole, Permission[]> = {
  super_admin: [
    'dashboard:view',
    'inventory:view',
    'inventory:manage',
    'inventory:publish',
    'import:manage',
    'media:manage',
    'crm:view_all',
    'crm:view_assigned',
    'crm:manage',
    'crm:assign',
    'crm:export',
    'appointments:view',
    'appointments:manage',
    'acquisitions:manage',
    'cms:manage',
    'promotions:manage',
    'settings:manage',
    'integrations:manage',
    'staff:manage',
    'reports:view',
    'audit:view',
    'backup:manage',
  ],
  dealership_manager: [
    'dashboard:view',
    'inventory:view',
    'inventory:manage',
    'inventory:publish',
    'import:manage',
    'media:manage',
    'crm:view_all',
    'crm:view_assigned',
    'crm:manage',
    'crm:assign',
    'crm:export',
    'appointments:view',
    'appointments:manage',
    'acquisitions:manage',
    'cms:manage',
    'promotions:manage',
    'reports:view',
  ],
  sales_executive: [
    'dashboard:view',
    'inventory:view',
    'crm:view_assigned',
    'crm:manage',
    'appointments:view',
    'appointments:manage',
  ],
  inventory_manager: [
    'dashboard:view',
    'inventory:view',
    'inventory:manage',
    'inventory:publish',
    'import:manage',
    'media:manage',
    'acquisitions:manage',
    'reports:view',
  ],
  content_manager: [
    'dashboard:view',
    'inventory:view',
    'media:manage',
    'cms:manage',
    'promotions:manage',
  ],
};

export function hasPermission(role: StaffRole | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

// ============================================================================
// 5. SAFE URL & SSRF HOST VALIDATION
// ============================================================================

const ALLOWED_IMPORT_HOSTS = new Set([
  'www.olx.in',
  'olx.in',
  'www.carwale.com',
  'carwale.com',
]);

export function validateSafeUrl(rawUrl: string): { valid: boolean; normalized: string | null; reason?: string } {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, normalized: null, reason: 'URL is empty' };
  }
  const trimmed = rawUrl.trim();
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, normalized: null, reason: 'Disallowed URL scheme' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, normalized: null, reason: 'Only http and https URLs are permitted' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: null, reason: 'Invalid URL format' };
  }
}

export function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  // IPv4 literal checks
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 10) return true; // 10.0.0.0/8 private
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 0) return true;
  }
  // IPv6 ULA / link-local
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
    return true;
  }
  return false;
}

export function validateImportUrlHost(rawUrl: string): {
  allowed: boolean;
  platform: 'OLX' | 'CarWale' | null;
  normalizedUrl: string | null;
  reason?: string;
} {
  const safe = validateSafeUrl(rawUrl);
  if (!safe.valid || !safe.normalized) {
    return { allowed: false, platform: null, normalizedUrl: null, reason: safe.reason };
  }
  const parsed = new URL(safe.normalized);
  if (parsed.protocol !== 'https:') {
    return { allowed: false, platform: null, normalizedUrl: null, reason: 'Import URLs must use HTTPS' };
  }
  if (isPrivateOrLoopbackHost(parsed.hostname)) {
    return {
      allowed: false,
      platform: null,
      normalizedUrl: null,
      reason: 'Private network or loopback hosts are blocked',
    };
  }
  if (!ALLOWED_IMPORT_HOSTS.has(parsed.hostname.toLowerCase())) {
    return {
      allowed: false,
      platform: null,
      normalizedUrl: null,
      reason: 'Host is outside the approved OLX / CarWale allowlist',
    };
  }
  const platform = parsed.hostname.toLowerCase().includes('olx.in') ? 'OLX' : 'CarWale';
  return { allowed: true, platform, normalizedUrl: parsed.toString() };
}

// ============================================================================
// 6. DUPLICATE & SOURCE CONFLICT DETECTION
// ============================================================================

export function normalizeText(val: string | null | undefined): string {
  return (val ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export interface DuplicateCheckResult {
  matchedVehicleId: string | null;
  matchType: 'none' | 'exact_source_id' | 'probable_vehicle_match';
  conflicts: string[];
  warnings: string[];
}

export function evaluateListingAgainstInventory(
  candidate: {
    sourceListingId?: string | null;
    brand: string;
    model: string;
    variant?: string | null;
    manufacturingYear?: number | null;
    colour?: string | null;
    kilometres?: number | null;
    askingPrice?: number | null;
    photoReferences?: string[];
    sourceSellerId?: string | null;
    sourcePlatform?: string;
  },
  existingVehicles: Vehicle[]
): DuplicateCheckResult {
  const warnings: string[] = [];
  const conflicts: string[] = [];

  if (!candidate.photoReferences || candidate.photoReferences.length === 0) {
    warnings.push('Missing authorized vehicle photographs');
  }
  if (candidate.kilometres !== null && candidate.kilometres !== undefined) {
    if (candidate.kilometres < 500 || candidate.kilometres > 350000) {
      conflicts.push(`Suspicious odometer reading (${candidate.kilometres.toLocaleString('en-IN')} km)`);
    }
  }
  if (
    candidate.sourcePlatform === 'OLX' &&
    candidate.sourceSellerId &&
    candidate.sourceSellerId !== '431532751'
  ) {
    conflicts.push(`Seller ID mismatch (found ${candidate.sourceSellerId}, expected 431532751)`);
  }

  // 1. Exact source listing ID match
  if (candidate.sourceListingId) {
    const exactMatch = existingVehicles.find(
      (v) => !v.deletedAt && v.sourceListingId && v.sourceListingId === candidate.sourceListingId
    );
    if (exactMatch) {
      if (
        candidate.askingPrice &&
        exactMatch.askingPrice &&
        candidate.askingPrice !== exactMatch.askingPrice
      ) {
        conflicts.push(
          `Conflicting price for listing ${candidate.sourceListingId}: existing ${formatINR(exactMatch.askingPrice)} vs incoming ${formatINR(candidate.askingPrice)}`
        );
      }
      return {
        matchedVehicleId: exactMatch.id,
        matchType: 'exact_source_id',
        conflicts,
        warnings,
      };
    }
  }

  // 2. Probable match by normalized make + model + year + (variant or km/colour proximity)
  const cBrand = normalizeText(candidate.brand);
  const cModel = normalizeText(candidate.model);
  const cVariant = normalizeText(candidate.variant);
  const cColour = normalizeText(candidate.colour);

  const probableMatch = existingVehicles.find((v) => {
    if (v.deletedAt) return false;
    if (normalizeText(v.brand) !== cBrand || normalizeText(v.model) !== cModel) return false;
    if (candidate.manufacturingYear && v.manufacturingYear && candidate.manufacturingYear !== v.manufacturingYear) {
      return false;
    }
    const variantSame = cVariant && normalizeText(v.variant) === cVariant;
    const colourSame = cColour && normalizeText(v.colour) === cColour;
    const kmClose =
      candidate.kilometres !== null &&
      candidate.kilometres !== undefined &&
      v.kilometres !== null &&
      Math.abs(candidate.kilometres - v.kilometres) <= 3000;
    return Boolean(variantSame || (colourSame && kmClose));
  });

  if (probableMatch) {
    conflicts.push(`Possible duplicate of existing stock ${probableMatch.stockId} (${probableMatch.title})`);
    if (
      candidate.askingPrice &&
      probableMatch.askingPrice &&
      candidate.askingPrice !== probableMatch.askingPrice
    ) {
      conflicts.push(
        `Conflicting prices across sources: ${formatINR(probableMatch.askingPrice)} vs ${formatINR(candidate.askingPrice)}`
      );
    }
    return {
      matchedVehicleId: probableMatch.id,
      matchType: 'probable_vehicle_match',
      conflicts,
      warnings,
    };
  }

  return {
    matchedVehicleId: null,
    matchType: 'none',
    conflicts,
    warnings,
  };
}

// ============================================================================
// 7. IDEMPOTENT PHASE 1 MIGRATION ENGINE
// ============================================================================

export function runIdempotentPhase1Migration(
  phase1SourceVehicles: Vehicle[],
  existingVehicles: Vehicle[],
  existingQueue: VerificationQueueItem[]
): {
  vehiclesToAdd: Vehicle[];
  queueItemsToAdd: VerificationQueueItem[];
  report: MigrationReport;
} {
  const existingIds = new Set(existingVehicles.map((v) => v.id));
  const existingSourceIds = new Set(
    existingVehicles.map((v) => v.sourceListingId).filter((s): s is string => Boolean(s))
  );
  const existingQueueKeys = new Set(
    existingQueue.map((q) => `${q.sourceListingId ?? q.vehicleId ?? q.title}:${q.issueType}`)
  );

  const vehiclesToAdd: Vehicle[] = [];
  const queueItemsToAdd: VerificationQueueItem[] = [];
  let alreadyMigratedSkipped = 0;
  let duplicatesDetected = 0;
  let conflictsQueued = 0;
  let inaccessibleSources = 0;
  let unconfirmedAvailabilityCount = 0;
  let missingMediaCount = 0;

  const combinedPool = [...existingVehicles];

  for (const record of phase1SourceVehicles) {
    if (record.availabilityStatus === 'unconfirmed') unconfirmedAvailabilityCount++;
    if (!record.coverImageUrl && record.media.length === 0) missingMediaCount++;
    if (record.sourceVerificationStatus === 'inaccessible') inaccessibleSources++;

    // Idempotency guard: already migrated by ID or exact sourceListingId
    if (existingIds.has(record.id) || (record.sourceListingId && existingSourceIds.has(record.sourceListingId))) {
      alreadyMigratedSkipped++;
      continue;
    }

    // Check against already added records for duplicate or conflict
    const check = evaluateListingAgainstInventory(
      {
        sourceListingId: record.sourceListingId,
        brand: record.brand,
        model: record.model,
        variant: record.variant,
        manufacturingYear: record.manufacturingYear,
        colour: record.colour,
        kilometres: record.kilometres,
        askingPrice: record.askingPrice,
        photoReferences: record.media.map((m) => m.url),
        sourceSellerId: record.sourceSellerId,
        sourcePlatform: record.sourcePlatform,
      },
      combinedPool
    );

    const hasConflict =
      record.sourceVerificationStatus === 'conflict' ||
      record.sourceVerificationStatus === 'inaccessible' ||
      check.matchType !== 'none' ||
      check.conflicts.length > 0;

    if (check.matchType !== 'none') {
      duplicatesDetected++;
    }

    // Historical conflicting/inaccessible records go into verificationQueue rather than auto-publishing
    if (hasConflict) {
      const issueType: VerificationQueueItem['issueType'] =
        record.sourceVerificationStatus === 'inaccessible'
          ? 'inaccessible_source'
          : check.conflicts.some((c) => c.toLowerCase().includes('price'))
          ? 'price_conflict'
          : check.matchType !== 'none'
          ? 'possible_duplicate'
          : 'metadata_conflict';

      const qKey = `${record.sourceListingId ?? record.id}:${issueType}`;
      if (!existingQueueKeys.has(qKey)) {
        existingQueueKeys.add(qKey);
        conflictsQueued++;
        queueItemsToAdd.push({
          id: `vq-mig-${record.id}`,
          vehicleId: check.matchedVehicleId ?? (record.isHistoricalReference ? null : record.id),
          importedListingId: null,
          title: record.title,
          sourcePlatform: record.sourcePlatform,
          sourceListingId: record.sourceListingId,
          sourceUrl: record.sourceUrl,
          issueType,
          severity: record.sourceVerificationStatus === 'conflict' ? 'high' : 'medium',
          details:
            check.conflicts.length > 0
              ? check.conflicts.join('; ')
              : record.verificationNotes || 'Historical source record requires dealer verification.',
          status: 'open',
          resolvedBy: null,
          resolvedAt: null,
          createdAt: new Date().toISOString(),
        });
      }
    }

    // Preserve non-duplicate primary & historical reference records with unconfirmed status intact
    if (check.matchType === 'none' || !record.isHistoricalReference) {
      // Never auto-flip unconfirmed to available
      const safeRecord: Vehicle = {
        ...record,
        availabilityStatus: record.availabilityStatus,
      };
      vehiclesToAdd.push(safeRecord);
      combinedPool.push(safeRecord);
      existingIds.add(safeRecord.id);
      if (safeRecord.sourceListingId) existingSourceIds.add(safeRecord.sourceListingId);
    }
  }

  return {
    vehiclesToAdd,
    queueItemsToAdd,
    report: {
      runAt: new Date().toISOString(),
      totalSourceRecords: phase1SourceVehicles.length,
      primaryCatalogueCount: phase1SourceVehicles.filter((v) => !v.isHistoricalReference).length,
      historicalReferenceCount: phase1SourceVehicles.filter((v) => v.isHistoricalReference).length,
      importedNewCount: vehiclesToAdd.length,
      alreadyMigratedSkipped,
      duplicatesDetected,
      conflictsQueued,
      inaccessibleSources,
      unconfirmedAvailabilityCount,
      missingMediaCount,
    },
  };
}

// ============================================================================
// 8. ASIA/KOLKATA DATE, BANNER EXPIRY & APPOINTMENT SLOT CHECKS
// ============================================================================

export function getIstDateString(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date); // YYYY-MM-DD
}

export function isCampaignActive(campaign: PromotionalCampaign, referenceDateIst?: string): boolean {
  if (campaign.status !== 'published' || !campaign.dealerApproved) return false;
  const today = referenceDateIst ?? getIstDateString();
  return today >= campaign.startDate && today <= campaign.expiryDate;
}

export function getAllowedTimeSlots(openingHour24 = 10, closingHour24 = 19): string[] {
  const slots: string[] = [];
  for (let h = openingHour24; h < closingHour24; h++) {
    const label = `${String(h).padStart(2, '0')}:00`;
    slots.push(label);
  }
  return slots;
}

export function checkAppointmentConflict(
  existingAppointments: TestDriveAppointment[],
  preferredDate: string,
  preferredTimeSlot: string,
  vehicleId: string | null,
  showroomCapacity = 2,
  excludeAppointmentId?: string
): { hasConflict: boolean; reason?: string } {
  const activeSameSlot = existingAppointments.filter(
    (a) =>
      a.id !== excludeAppointmentId &&
      a.preferredDate === preferredDate &&
      a.preferredTimeSlot === preferredTimeSlot &&
      (a.status === 'confirmed' || a.status === 'rescheduled')
  );

  if (vehicleId && activeSameSlot.some((a) => a.vehicleId === vehicleId)) {
    return {
      hasConflict: true,
      reason: 'This vehicle already has a confirmed test drive in that time slot.',
    };
  }

  if (activeSameSlot.length >= showroomCapacity) {
    return {
      hasConflict: true,
      reason: 'Showroom slot capacity is full for the selected time window.',
    };
  }

  return { hasConflict: false };
}

export type DateRangePreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'current_month'
  | 'previous_month'
  | 'custom';

export function isIsoDateInIstRange(
  isoTimestamp: string,
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string,
  nowDate: Date = new Date()
): boolean {
  if (preset === 'all') return true;
  const itemDateIst = getIstDateString(new Date(isoTimestamp));
  const todayIst = getIstDateString(nowDate);

  const shiftDays = (days: number): string => {
    const d = new Date(nowDate.getTime() + days * 86400000);
    return getIstDateString(d);
  };

  switch (preset) {
    case 'today':
      return itemDateIst === todayIst;
    case 'yesterday':
      return itemDateIst === shiftDays(-1);
    case 'last_7_days':
      return itemDateIst >= shiftDays(-6) && itemDateIst <= todayIst;
    case 'last_30_days':
      return itemDateIst >= shiftDays(-29) && itemDateIst <= todayIst;
    case 'current_month':
      return itemDateIst.slice(0, 7) === todayIst.slice(0, 7);
    case 'previous_month': {
      const [y, m] = todayIst.split('-').map(Number);
      const prevYear = m === 1 ? y - 1 : y;
      const prevMonth = m === 1 ? 12 : m - 1;
      const prefix = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
      return itemDateIst.slice(0, 7) === prefix;
    }
    case 'custom': {
      const startOk = !customStart || itemDateIst >= customStart;
      const endOk = !customEnd || itemDateIst <= customEnd;
      return startOk && endOk;
    }
    default:
      return true;
  }
}

// ============================================================================
// 9. WHATSAPP TEMPLATE BUILDER & CSV PARSER / EXPORTER
// ============================================================================

export function buildWhatsAppUrl(
  baseWhatsappUrl: string,
  template: string,
  variables: Record<string, string>
): string {
  let msg = template;
  for (const [key, value] of Object.entries(variables)) {
    msg = msg.replaceAll(`{${key}}`, value);
  }
  const cleanBase = baseWhatsappUrl.replace(/\?.*$/, '');
  return `${cleanBase}?text=${encodeURIComponent(msg)}`;
}

export function parseCsvRows(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = splitLine(line);
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = cells[idx] ?? '';
    });
    return row;
  });
}

export function serializeCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escapeCell = (val: unknown): string => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const headerLine = headers.map(escapeCell).join(',');
  const dataLines = rows.map((row) => headers.map((h) => escapeCell(row[h])).join(','));
  return [headerLine, ...dataLines].join('\n');
}

export function createVehicleSlug(brand: string, model: string, year: number | null, stockId: string): string {
  const base = [brand, model, year ?? '', stockId]
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `vehicle-${Date.now()}`;
}

export function stageImportedRecord(
  raw: Partial<ImportedListing>,
  importJobId: string,
  existingVehicles: Vehicle[]
): ImportedListing {
  const brand = (raw.brand || 'Unknown').trim();
  const model = (raw.model || 'Model').trim();
  const year = raw.manufacturingYear ?? null;
  const title = (raw.title || `${year ?? ''} ${brand} ${model} ${raw.variant ?? ''}`.trim()).trim();

  const evalResult = evaluateListingAgainstInventory(
    {
      sourceListingId: raw.sourceListingId ?? null,
      brand,
      model,
      variant: raw.variant ?? null,
      manufacturingYear: year,
      colour: raw.colour ?? null,
      kilometres: raw.kilometres ?? null,
      askingPrice: raw.askingPrice ?? null,
      photoReferences: raw.photoReferences ?? [],
      sourceSellerId: raw.sellerId ?? null,
      sourcePlatform: raw.sourcePlatform ?? 'Manual',
    },
    existingVehicles
  );

  return {
    id: raw.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    importJobId,
    sourcePlatform: raw.sourcePlatform || 'Manual',
    sellerName: raw.sellerName ?? 'MT Motors',
    sellerId: raw.sellerId ?? null,
    sourceListingId: raw.sourceListingId ?? null,
    sourceUrl: raw.sourceUrl ?? null,
    title,
    brand,
    model,
    variant: raw.variant ?? null,
    manufacturingYear: year,
    askingPrice: raw.askingPrice ?? null,
    fuel: raw.fuel ?? null,
    transmission: raw.transmission ?? null,
    kilometres: raw.kilometres ?? null,
    ownershipCount: raw.ownershipCount ?? null,
    colour: raw.colour ?? null,
    bodyType: raw.bodyType ?? null,
    location: raw.location ?? 'Aliganj, Lucknow',
    description: raw.description ?? null,
    listingDate: raw.listingDate ?? null,
    photoReferences: raw.photoReferences ?? [],
    validationWarnings: evalResult.warnings,
    conflictFlags: evalResult.conflicts,
    matchedVehicleId: evalResult.matchedVehicleId,
    reviewStatus: evalResult.conflicts.length > 0 ? 'conflict' : 'pending',
    createdAt: new Date().toISOString(),
  };
}
