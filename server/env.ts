import 'dotenv/config';
import path from 'path';
import type { AppMode } from '../src/types/domain';

export interface ServerEnvironment {
  appMode: AppMode;
  demoMode: boolean;
  port: number;
  appUrl: string;
  dataDir: string;
  uploadsDir: string;
  adminBootstrapEmail: string;
  adminBootstrapPassword: string;
  integrationsStatus: {
    firebaseConfigured: boolean;
    cloudStorageConfigured: boolean;
    googleMapsApiConfigured: boolean;
    metaPixelConfigured: boolean;
    metaConversionsApiConfigured: boolean;
    metaInstantFormsConfigured: boolean;
    ga4Configured: boolean;
    gtmConfigured: boolean;
    emailProviderConfigured: boolean;
    whatsappBusinessApiConfigured: boolean;
    captchaConfigured: boolean;
  };
  warnings: string[];
}

export function loadServerEnvironment(): ServerEnvironment {
  const rawMode = (process.env.APP_MODE || 'demo').toLowerCase();
  const appMode: AppMode =
    rawMode === 'production' || rawMode === 'staging' ? rawMode : 'demo';
  const demoMode =
    process.env.DEMO_MODE !== undefined
      ? process.env.DEMO_MODE.toLowerCase() === 'true'
      : appMode === 'demo';

  const port = Number(process.env.PORT) || 3000;
  const appUrl = (process.env.APP_URL || `http://localhost:${port}`).replace(/\/+$/, '');
  const dataDir = path.resolve(process.cwd(), process.env.DATA_DIR || './data');
  const uploadsDir = path.resolve(process.cwd(), './uploads');

  const integrationsStatus = {
    firebaseConfigured: Boolean(
      process.env.VITE_FIREBASE_PROJECT_ID && process.env.VITE_FIREBASE_API_KEY
    ),
    cloudStorageConfigured: Boolean(
      process.env.FIREBASE_STORAGE_BUCKET || process.env.VITE_FIREBASE_STORAGE_BUCKET
    ),
    googleMapsApiConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY),
    metaPixelConfigured: Boolean(process.env.VITE_META_PIXEL_ID),
    metaConversionsApiConfigured: Boolean(process.env.META_CONVERSIONS_API_ACCESS_TOKEN),
    metaInstantFormsConfigured: Boolean(
      process.env.META_PAGE_ACCESS_TOKEN && process.env.META_WEBHOOK_VERIFY_TOKEN
    ),
    ga4Configured: Boolean(process.env.VITE_GA4_MEASUREMENT_ID),
    gtmConfigured: Boolean(process.env.VITE_GTM_CONTAINER_ID),
    emailProviderConfigured: Boolean(
      process.env.EMAIL_PROVIDER &&
        process.env.EMAIL_PROVIDER !== 'none' &&
        process.env.SMTP_HOST &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS
    ),
    whatsappBusinessApiConfigured: Boolean(
      process.env.WHATSAPP_BUSINESS_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
    ),
    captchaConfigured: Boolean(process.env.VITE_CAPTCHA_SITE_KEY && process.env.CAPTCHA_SECRET_KEY),
  };

  const warnings: string[] = [];
  if (appMode === 'production') {
    if (!integrationsStatus.firebaseConfigured) {
      warnings.push('Firebase Firestore credentials are not configured; running on local server storage.');
    }
    if (!process.env.ADMIN_BOOTSTRAP_PASSWORD) {
      warnings.push('ADMIN_BOOTSTRAP_PASSWORD is not set in environment; ensure initial Super Admin has been claimed.');
    }
  }

  return {
    appMode,
    demoMode,
    port,
    appUrl,
    dataDir,
    uploadsDir,
    adminBootstrapEmail: (process.env.ADMIN_BOOTSTRAP_EMAIL || '').trim().toLowerCase(),
    adminBootstrapPassword: process.env.ADMIN_BOOTSTRAP_PASSWORD || '',
    integrationsStatus,
    warnings,
  };
}
