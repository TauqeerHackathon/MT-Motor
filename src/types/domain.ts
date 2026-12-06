export type AppMode = 'demo' | 'staging' | 'production';
export type LanguageCode = 'en' | 'hi';

export type StaffRole =
  | 'super_admin'
  | 'dealership_manager'
  | 'sales_executive'
  | 'inventory_manager'
  | 'content_manager';

export type Permission =
  | 'dashboard:view'
  | 'inventory:view'
  | 'inventory:manage'
  | 'inventory:publish'
  | 'import:manage'
  | 'media:manage'
  | 'crm:view_all'
  | 'crm:view_assigned'
  | 'crm:manage'
  | 'crm:assign'
  | 'crm:export'
  | 'appointments:view'
  | 'appointments:manage'
  | 'acquisitions:manage'
  | 'cms:manage'
  | 'promotions:manage'
  | 'settings:manage'
  | 'integrations:manage'
  | 'staff:manage'
  | 'reports:view'
  | 'audit:view'
  | 'backup:manage';

export interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: StaffRole;
  active: boolean;
  department: string | null;
  invitedBy: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffProfile extends StaffUser {
  assignedLeadCount?: number;
  convertedLeadCount?: number;
}

export type AvailabilityStatus = 'unconfirmed' | 'available' | 'reserved' | 'sold' | 'withdrawn';
export type SourceVerificationStatus = 'pending' | 'verified' | 'conflict' | 'inaccessible';
export type PublicationStatus = 'draft' | 'pending_review' | 'published' | 'archived' | 'rejected';
export type MediaPermissionStatus = 'unknown' | 'approved' | 'restricted';
export type VehicleImageType =
  | 'original'
  | 'licensedRepresentative'
  | 'generatedRepresentative'
  | 'placeholder';
export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'Petrol + CNG' | 'Electric' | 'Hybrid';
export type TransmissionType = 'Manual' | 'Automatic' | 'AMT' | 'CVT' | 'DCT' | 'Not Confirmed';
export type BodyType = 'Hatchback' | 'Sedan' | 'SUV' | 'Compact SUV' | 'MUV' | 'MPV' | 'Luxury' | 'Other';
export type SourcePlatform = 'OLX' | 'CarWale' | 'Manual' | 'SellCarConversion' | 'Other';

export interface VehicleMediaItem {
  id: string;
  vehicleId: string;
  url: string;
  category: 'cover' | 'exterior' | 'interior' | 'video';
  altText: string;
  sortOrder: number;
  permissionStatus: MediaPermissionStatus;
  imageType?: VehicleImageType;
  provenance: string;
  createdAt: string;
}

export interface VehicleModelLevelSpecs {
  engineReference?: string;
  seatingReference?: string;
  safetyReference?: string;
  fuelSystemReference?: string;
  bodyStyleNote?: string;
}

export interface VehiclePriceHistoryEntry {
  id: string;
  vehicleId: string;
  previousPrice: number | null;
  newPrice: number | null;
  reason: string;
  changedBy: string;
  changedAt: string;
}

export interface VehicleStatusHistoryEntry {
  id: string;
  vehicleId: string;
  field: 'availabilityStatus' | 'publicationStatus' | 'sourceVerificationStatus';
  previousValue: string;
  newValue: string;
  note: string;
  changedBy: string;
  changedAt: string;
}

export interface Vehicle {
  id: string;
  slug: string;
  stockId: string;
  brand: string;
  model: string;
  variant: string | null;
  title: string;
  manufacturingYear: number | null;
  registrationYear: number | null;
  bodyType: BodyType;
  fuel: FuelType;
  transmission: TransmissionType;
  engineCapacityCc: number | null;
  kilometres: number | null;
  colour: string | null;
  seatingCapacity: number | null;
  location?: string | null;
  features: string[];
  modelLevelSpecs?: VehicleModelLevelSpecs;
  ownershipCount: string | null;
  registrationState: string | null;
  insuranceStatus: string | null;
  serviceHistoryStatus: string | null;
  inspectionStatus: string | null;
  knownConditionDetails: string | null;
  documentationStatus: string | null;
  askingPrice: number | null;
  previousPrice: number | null;
  negotiable: boolean;
  priceOnRequest: boolean;
  promotionalPrice: number | null;
  offerExpiryDate: string | null;
  coverImageUrl: string | null;
  imageType: VehicleImageType;
  media: VehicleMediaItem[];
  sourcePlatform: SourcePlatform;
  sourceSellerId: string | null;
  sourceListingId: string | null;
  sourceUrl: string | null;
  alternateSourceUrls: string[];
  sourceDate: string | null;
  lastCheckedDate: string | null;
  verificationNotes: string | null;
  availabilityStatus: AvailabilityStatus;
  sourceVerificationStatus: SourceVerificationStatus;
  publicationStatus: PublicationStatus;
  mediaPermission: MediaPermissionStatus;
  featured: boolean;
  isHistoricalReference: boolean;
  assignedInventoryManagerId: string | null;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type LeadSource =
  | 'vehicle_enquiry'
  | 'request_callback'
  | 'test_drive'
  | 'sell_car'
  | 'exchange'
  | 'finance'
  | 'general_contact'
  | 'whatsapp_click'
  | 'facebook_campaign'
  | 'instagram_campaign'
  | 'google_campaign'
  | 'organic_website'
  | 'meta_instant_form'
  | 'manual_entry';

export type LeadStatus =
  | 'new'
  | 'assigned'
  | 'contacted'
  | 'interested'
  | 'test_drive_scheduled'
  | 'negotiation'
  | 'converted'
  | 'lost'
  | 'callback_requested'
  | 'follow_up_pending'
  | 'not_reachable'
  | 'closed';

export type LeadPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface UtmAttribution {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  type: 'note' | 'status_change' | 'assignment' | 'call' | 'whatsapp' | 'appointment' | 'import';
  message: string;
  createdBy: string;
  createdAt: string;
}

export interface CustomerLead {
  id: string;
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
  consentTimestamp: string;
  source: LeadSource;
  status: LeadStatus;
  priority: LeadPriority;
  assignedToUserId: string | null;
  followUpDate: string | null;
  lostReason: string | null;
  metaLeadId: string | null;
  metaFormId: string | null;
  metaCampaignId: string | null;
  utm: UtmAttribution;
  firstResponseAt: string | null;
  convertedAt: string | null;
  isSyntheticDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AppointmentStatus =
  | 'requested'
  | 'confirmed'
  | 'rescheduled'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface TestDriveAppointment {
  id: string;
  leadId: string | null;
  vehicleId: string | null;
  vehicleTitle: string;
  customerName: string;
  customerPhone: string;
  preferredDate: string; // YYYY-MM-DD in Asia/Kolkata
  preferredTimeSlot: string; // e.g. "11:00"
  message: string | null;
  status: AppointmentStatus;
  assignedStaffId: string | null;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export type SellCarStatus =
  | 'new_request'
  | 'contacted'
  | 'assessment_scheduled'
  | 'inspected'
  | 'offer_proposed'
  | 'accepted'
  | 'rejected'
  | 'completed';

export interface SellCarRequest {
  id: string;
  leadId: string | null;
  customerName: string;
  phone: string;
  email: string | null;
  city: string;
  brand: string;
  model: string;
  variant: string | null;
  manufacturingYear: number;
  registrationYear: number | null;
  fuel: FuelType;
  transmission: TransmissionType;
  kilometres: number;
  ownershipCount: string;
  expectedPrice: number | null;
  vehicleCondition: string;
  photoUrls: string[];
  photoPermissionGranted: boolean;
  preferredAssessmentDate: string | null;
  status: SellCarStatus;
  assignedStaffId: string | null;
  dealerProposedValuation: number | null;
  negotiatedPrice: number | null;
  assessmentNotes: string | null;
  convertedVehicleId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ExchangeStatus =
  | 'new_request'
  | 'contacted'
  | 'inspection_scheduled'
  | 'inspected'
  | 'offer_proposed'
  | 'converted'
  | 'closed';

export interface ExchangeRequest {
  id: string;
  leadId: string | null;
  customerName: string;
  phone: string;
  email: string | null;
  existingBrand: string;
  existingModel: string;
  existingYear: number;
  existingFuel: FuelType;
  existingKilometres: number;
  expectedExchangeValue: number | null;
  desiredVehicleId: string | null;
  desiredVehicleTitle: string;
  desiredVehiclePrice: number | null;
  preferredShowroomVisit: string | null;
  approvedExchangeValuation: number | null;
  inspectionFindings: string | null;
  status: ExchangeStatus;
  assignedStaffId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type FinanceStatus = 'new' | 'contacted' | 'follow_up' | 'in_discussion' | 'closed';

export interface FinanceRequest {
  id: string;
  leadId: string | null;
  customerName: string;
  phone: string;
  interestedVehicleId: string | null;
  interestedVehicleTitle: string;
  vehiclePrice: number;
  downPayment: number;
  estimatedLoanAmount: number;
  illustrativeInterestRate: number;
  loanTenureMonths: number;
  estimatedEmi: number;
  consentGiven: boolean;
  status: FinanceStatus;
  assignedStaffId: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MediaFolder =
  | 'branding'
  | 'vehicles'
  | 'showroom'
  | 'banners'
  | 'videos'
  | 'social'
  | 'private-documents';

export interface MediaAsset {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  folder: MediaFolder;
  storagePath: string;
  publicUrl: string | null; // null for private-documents
  altText: string;
  permissionStatus: MediaPermissionStatus;
  provenance: string;
  linkedVehicleId: string | null;
  checksum: string;
  uploadedBy: string;
  createdAt: string;
}

export interface PromotionalCampaign {
  id: string;
  title: string;
  occasion:
    | 'Diwali'
    | 'Dhanteras'
    | 'Holi'
    | 'Independence Day'
    | 'Republic Day'
    | 'New Year'
    | 'Weekend Showroom Event'
    | 'Seasonal';
  headline: string;
  supportingText: string;
  ctaLabel: string;
  targetPath: string;
  desktopImageUrl: string | null;
  mobileImageUrl: string | null;
  relevantVehicleIds: string[];
  startDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  status: 'draft' | 'published' | 'archived';
  dealerApproved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CmsContent {
  heroHeadlineEn: string;
  heroHeadlineHi: string;
  heroDescriptionEn: string;
  heroDescriptionHi: string;
  tagline: string;
  aboutHeading: string;
  aboutBody: string;
  services: Array<{ id: string; title: string; description: string }>;
  faqs: Array<{ id: string; question: string; answer: string }>;
  privacyPolicy: string;
  termsAndConditions: string;
  disclaimer: string;
  footerNote: string;
  seoDefaultTitle: string;
  seoDefaultDescription: string;
  allowPublicIndexing: boolean;
}

export interface CmsVersionEntry {
  id: string;
  version: number;
  status: 'draft' | 'published';
  snapshot: CmsContent;
  editedBy: string;
  note: string;
  createdAt: string;
}

export interface SiteSettings {
  businessName: string;
  primaryDisplayName: string;
  alternativeBusinessName: string;
  businessCategory: string;
  whatsappBusinessCategory: string;
  address: string;
  phone: string;
  phoneUrl: string;
  email: string;
  emailUrl: string;
  candidateWhatsappUrl: string;
  whatsappConfirmedByDealer: boolean;
  whatsappTemplates: {
    vehicleEnquiry: string;
    testDrive: string;
    sellCar: string;
    exchange: string;
    finance: string;
    showroomVisit: string;
    callback: string;
  };
  businessHours: string;
  openingHour24: number;
  closingHour24: number;
  showroomHourlySlotCapacity: number;
  currency: 'INR';
  timezone: 'Asia/Kolkata';
  branding: {
    mainLogoUrl: string;
    darkLogoUrl: string;
    mobileLogoUrl: string;
    faviconUrl: string;
    socialShareImageUrl: string;
    primaryColor: string;
    secondaryColor: string;
    officialLogoConfirmed: boolean;
  };
  socialLinks: {
    instagramUsername: string;
    instagramUrl: string;
    instagramHistoricalFollowers: number;
    facebookPageName: string;
    facebookUrl: string; // Empty until verified
    facebookDiscoveryReferenceAdminOnly: string;
    facebookHistoricalLikes: number;
    youtubeUrl: string; // Empty until verified
    googlePlaceId: string;
    googleBusinessProfileUrl: string;
    googleMapsDirectionsUrl: string;
    googleMapsEmbedUrl: string;
    olxProfileUrl: string;
    olxSellerId: string;
    carwaleProfileUrl: string;
    existingWebsiteUrl: string;
    justdialUrl: string;
  };
  integrations: {
    metaPixelId: string;
    metaConversionsApiEnabled: boolean;
    metaTestMode: boolean;
    metaConsentRequired: boolean;
    metaInstantFormsConfigured: boolean;
    metaFacebookPageId: string;
    ga4MeasurementId: string;
    gtmContainerId: string;
    gscVerificationCode: string;
    analyticsApproved: boolean;
    emailNotificationsEnabled: boolean;
    whatsappApiConfigured: boolean;
    autoSyncEnabled: boolean; // Must remain false until authorized
    dataRetentionDays: number;
  };
  updatedAt: string;
  updatedBy: string;
}

export interface ImportedListing {
  id: string;
  importJobId: string;
  sourcePlatform: SourcePlatform;
  sellerName: string | null;
  sellerId: string | null;
  sourceListingId: string | null;
  sourceUrl: string | null;
  title: string;
  brand: string;
  model: string;
  variant: string | null;
  manufacturingYear: number | null;
  askingPrice: number | null;
  fuel: FuelType | null;
  transmission: TransmissionType | null;
  kilometres: number | null;
  ownershipCount: string | null;
  colour: string | null;
  bodyType: BodyType | null;
  location: string | null;
  description: string | null;
  listingDate: string | null;
  photoReferences: string[];
  validationWarnings: string[];
  conflictFlags: string[];
  matchedVehicleId: string | null;
  reviewStatus: 'pending' | 'approved_new' | 'merged' | 'rejected' | 'conflict';
  createdAt: string;
}

export interface ImportJob {
  id: string;
  method: 'single_url' | 'multi_url' | 'csv' | 'json' | 'phase1_migration' | 'manual';
  sourcePlatform: SourcePlatform;
  status: 'completed' | 'completed_with_warnings' | 'failed';
  recordsDiscovered: number;
  recordsStaged: number;
  duplicatesDetected: number;
  conflictsDetected: number;
  errorMessage: string | null;
  createdBy: string;
  createdAt: string;
}

export interface VerificationQueueItem {
  id: string;
  vehicleId: string | null;
  importedListingId: string | null;
  title: string;
  sourcePlatform: SourcePlatform;
  sourceListingId: string | null;
  sourceUrl: string | null;
  issueType:
    | 'price_conflict'
    | 'possible_duplicate'
    | 'inaccessible_source'
    | 'missing_media'
    | 'suspicious_odometer'
    | 'unconfirmed_availability'
    | 'metadata_conflict';
  severity: 'low' | 'medium' | 'high';
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  recipientRole: StaffRole | 'all_admins';
  recipientUserId: string | null;
  type:
    | 'new_vehicle_enquiry'
    | 'new_lead'
    | 'test_drive_requested'
    | 'test_drive_confirmed'
    | 'sell_car_request'
    | 'exchange_request'
    | 'finance_enquiry'
    | 'follow_up_due'
    | 'vehicle_reserved'
    | 'vehicle_sold'
    | 'import_completed'
    | 'source_verification_required';
  title: string;
  body: string;
  relatedRecordId: string | null;
  channel: 'in_app' | 'email' | 'whatsapp';
  status: 'unread' | 'read' | 'pending_config' | 'failed';
  retryCount: number;
  errorMessage: string | null;
  createdAt: string;
  sentAt: string | null;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: StaffRole | 'system' | 'public';
  action: string;
  resourceType: string;
  resourceId: string | null;
  details: string;
  createdAt: string;
}

export interface MigrationReport {
  runAt: string;
  totalSourceRecords: number;
  primaryCatalogueCount: number;
  historicalReferenceCount: number;
  importedNewCount: number;
  alreadyMigratedSkipped: number;
  duplicatesDetected: number;
  conflictsQueued: number;
  inaccessibleSources: number;
  unconfirmedAvailabilityCount: number;
  missingMediaCount: number;
}
