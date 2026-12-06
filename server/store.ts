import fs from 'fs';
import path from 'path';
import type {
  AuditLogEntry,
  CmsContent,
  CmsVersionEntry,
  CustomerLead,
  ExchangeRequest,
  FinanceRequest,
  ImportJob,
  ImportedListing,
  LeadActivity,
  MediaAsset,
  MigrationReport,
  NotificationRecord,
  PromotionalCampaign,
  SellCarRequest,
  SiteSettings,
  StaffUser,
  TestDriveAppointment,
  Vehicle,
  VehiclePriceHistoryEntry,
  VehicleStatusHistoryEntry,
  VerificationQueueItem,
} from '../src/types/domain';
import {
  BRAND_LOGO_PROPOSED_PATH,
  DEFAULT_CMS_CONTENT,
  DEFAULT_SITE_SETTINGS,
} from '../src/config/businessMasterData';
import { PHASE1_MASTER_DATASET } from '../src/data/phase1Dataset';
import { runIdempotentPhase1Migration } from '../src/utils/domainLogic';
import { hashPassword } from './security';

export interface StaffCredentialRecord extends StaffUser {
  passwordHash: string;
}

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface PasswordResetRecord {
  token: string;
  userId: string;
  email: string;
  expiresAt: string;
  used: boolean;
}

export interface AnalyticsEventRecord {
  id: string;
  eventId: string;
  eventName: string;
  channel: 'meta' | 'ga4' | 'internal';
  vehicleId: string | null;
  category: string | null;
  valueInr: number | null;
  utmSource: string | null;
  utmCampaign: string | null;
  dispatchedExternally: boolean;
  createdAt: string;
}

export interface DatabaseState {
  version: number;
  staff: StaffCredentialRecord[];
  sessions: SessionRecord[];
  passwordResets: PasswordResetRecord[];
  vehicles: Vehicle[];
  vehiclePriceHistory: VehiclePriceHistoryEntry[];
  vehicleStatusHistory: VehicleStatusHistoryEntry[];
  customerLeads: CustomerLead[];
  leadActivities: LeadActivity[];
  testDriveAppointments: TestDriveAppointment[];
  sellCarRequests: SellCarRequest[];
  exchangeRequests: ExchangeRequest[];
  financeRequests: FinanceRequest[];
  mediaAssets: MediaAsset[];
  cmsPublished: CmsContent;
  cmsDraft: CmsContent;
  cmsVersions: CmsVersionEntry[];
  promotionalCampaigns: PromotionalCampaign[];
  siteSettings: SiteSettings;
  importJobs: ImportJob[];
  importedListings: ImportedListing[];
  verificationQueue: VerificationQueueItem[];
  notifications: NotificationRecord[];
  auditLogs: AuditLogEntry[];
  analyticsEvents: AnalyticsEventRecord[];
  lastMigrationReport: MigrationReport | null;
}

export class PersistentStore {
  private readonly dbFilePath: string;
  private state: DatabaseState;

  constructor(dataDir: string, envAdminEmail: string, envAdminPassword: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.dbFilePath = path.join(dataDir, 'mtmotors-db.json');
    this.state = this.loadOrInitialize(envAdminEmail, envAdminPassword);
  }

  private createInitialState(): DatabaseState {
    const now = new Date().toISOString();
    const migration = runIdempotentPhase1Migration(PHASE1_MASTER_DATASET, [], []);

    const initialMedia: MediaAsset[] = [
      {
        id: 'med-brand-proposed-01',
        filename: 'Sleek_Red_and_Gold_Car_Emblem__1__14b3aa4d.png',
        originalName: 'MT_Motors_Proposed_Emblem.png',
        mimeType: 'image/png',
        sizeBytes: 0,
        folder: 'branding',
        storagePath: 'branding/proposed-emblem.png',
        publicUrl: BRAND_LOGO_PROPOSED_PATH,
        altText: 'MT MOTORS & MT CAR DEALS proposed automotive emblem',
        permissionStatus: 'approved',
        provenance: 'Client-supplied concept emblem (commercial final approval pending)',
        linkedVehicleId: null,
        checksum: 'proposed-emblem-v1',
        uploadedBy: 'system',
        createdAt: now,
      },
    ];

    const initialCampaigns: PromotionalCampaign[] = [
      {
        id: 'camp-weekend-showroom',
        title: 'Aliganj Showroom Inspection & Test Drive Hours',
        occasion: 'Weekend Showroom Event',
        headline: 'Visit Our Aarohi Complex, Aliganj Showroom',
        supportingText:
          'Inspect pre-owned hatchbacks, sedans, CNG cars, and SUVs in person. Confirm availability and pricing directly with our dealership team.',
        ctaLabel: 'Book Test Drive',
        targetPath: '/book-test-drive-lucknow',
        desktopImageUrl: null,
        mobileImageUrl: null,
        relevantVehicleIds: [],
        startDate: '2026-12-01',
        expiryDate: '2027-03-31',
        status: 'published',
        dealerApproved: true,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const initialImportJob: ImportJob = {
      id: 'job-phase1-bootstrap',
      method: 'phase1_migration',
      sourcePlatform: 'OLX',
      status: 'completed_with_warnings',
      recordsDiscovered: migration.report.totalSourceRecords,
      recordsStaged: migration.report.importedNewCount,
      duplicatesDetected: migration.report.duplicatesDetected,
      conflictsDetected: migration.report.conflictsQueued,
      errorMessage: null,
      createdBy: 'system',
      createdAt: now,
    };

    const initialCmsVersion: CmsVersionEntry = {
      id: 'cms-ver-1',
      version: 1,
      status: 'published',
      snapshot: DEFAULT_CMS_CONTENT,
      editedBy: 'system',
      note: 'Initial Phase 2 baseline CMS content with corrected Lucknow master data',
      createdAt: now,
    };

    return {
      version: 2,
      staff: [],
      sessions: [],
      passwordResets: [],
      vehicles: migration.vehiclesToAdd,
      vehiclePriceHistory: [],
      vehicleStatusHistory: [],
      customerLeads: [],
      leadActivities: [],
      testDriveAppointments: [],
      sellCarRequests: [],
      exchangeRequests: [],
      financeRequests: [],
      mediaAssets: initialMedia,
      cmsPublished: DEFAULT_CMS_CONTENT,
      cmsDraft: DEFAULT_CMS_CONTENT,
      cmsVersions: [initialCmsVersion],
      promotionalCampaigns: initialCampaigns,
      siteSettings: DEFAULT_SITE_SETTINGS,
      importJobs: [initialImportJob],
      importedListings: [],
      verificationQueue: migration.queueItemsToAdd,
      notifications: [
        {
          id: 'notif-phase1-migration',
          recipientRole: 'all_admins',
          recipientUserId: null,
          type: 'source_verification_required',
          title: 'Phase 1 Dataset Migrated — Verification Required',
          body: `${migration.report.primaryCatalogueCount} primary catalogue records and ${migration.report.historicalReferenceCount} historical verification records processed. ${migration.report.conflictsQueued} items await review in the Verification Queue.`,
          relatedRecordId: initialImportJob.id,
          channel: 'in_app',
          status: 'unread',
          retryCount: 0,
          errorMessage: null,
          createdAt: now,
          sentAt: now,
        },
      ],
      auditLogs: [
        {
          id: 'audit-init-1',
          actorId: 'system',
          actorEmail: 'system',
          actorRole: 'system',
          action: 'phase1_migration_initialized',
          resourceType: 'vehicles',
          resourceId: null,
          details: `Initialized persistent store with ${migration.vehiclesToAdd.length} records and ${migration.queueItemsToAdd.length} verification queue entries.`,
          createdAt: now,
        },
      ],
      analyticsEvents: [],
      lastMigrationReport: migration.report,
    };
  }

  private loadOrInitialize(envAdminEmail: string, envAdminPassword: string): DatabaseState {
    let loaded: DatabaseState;
    if (fs.existsSync(this.dbFilePath)) {
      try {
        const raw = fs.readFileSync(this.dbFilePath, 'utf-8');
        loaded = JSON.parse(raw) as DatabaseState;
      } catch {
        loaded = this.createInitialState();
      }
    } else {
      loaded = this.createInitialState();
    }

    // If environment provides explicit bootstrap credentials, ensure that Super Admin exists/updates
    if (envAdminEmail && envAdminPassword) {
      const now = new Date().toISOString();
      const existing = loaded.staff.find((s) => s.email.toLowerCase() === envAdminEmail);
      if (existing) {
        existing.passwordHash = hashPassword(envAdminPassword);
        existing.role = 'super_admin';
        existing.active = true;
        existing.updatedAt = now;
      } else {
        loaded.staff.push({
          id: 'staff-env-superadmin',
          email: envAdminEmail,
          fullName: 'MT Motors Super Admin',
          phone: '+91 9453131473',
          role: 'super_admin',
          active: true,
          department: 'Management',
          invitedBy: 'environment',
          lastLoginAt: null,
          createdAt: now,
          updatedAt: now,
          passwordHash: hashPassword(envAdminPassword),
        });
      }
    }

    this.state = loaded;
    this.save();
    return loaded;
  }

  public getState(): DatabaseState {
    return this.state;
  }

  public save(): void {
    const tmpPath = `${this.dbFilePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.dbFilePath);
  }

  public addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): AuditLogEntry {
    const record: AuditLogEntry = {
      ...entry,
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    this.state.auditLogs.unshift(record);
    if (this.state.auditLogs.length > 2000) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 2000);
    }
    return record;
  }

  public addNotification(
    entry: Omit<NotificationRecord, 'id' | 'createdAt' | 'sentAt' | 'retryCount' | 'errorMessage'>
  ): NotificationRecord {
    const now = new Date().toISOString();
    const record: NotificationRecord = {
      ...entry,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      retryCount: 0,
      errorMessage: null,
      createdAt: now,
      sentAt: entry.channel === 'in_app' ? now : null,
    };
    this.state.notifications.unshift(record);
    if (this.state.notifications.length > 500) {
      this.state.notifications = this.state.notifications.slice(0, 500);
    }
    return record;
  }

  public toPublicStaff(s: StaffCredentialRecord): StaffUser {
    const { passwordHash: _ignored, ...safe } = s;
    return safe;
  }
}
