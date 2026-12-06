import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_CMS_CONTENT,
  DEFAULT_SITE_SETTINGS,
} from '../config/businessMasterData';
import { apiRequest } from '../services/api';
import type {
  AppMode,
  CmsContent,
  LanguageCode,
  Permission,
  PromotionalCampaign,
  SiteSettings,
  StaffUser,
  UtmAttribution,
} from '../types/domain';

interface PublicBootstrapResponse {
  appMode: AppMode;
  demoMode: boolean;
  siteSettings: SiteSettings;
  cms: CmsContent;
  activeCampaigns: PromotionalCampaign[];
  allowedTimeSlots: string[];
  integrationsStatus: {
    firebaseConfigured: boolean;
    metaPixelActive: boolean;
    ga4Active: boolean;
  };
}

interface AuthSessionState {
  token: string | null;
  expiresAt: string | null;
  user: StaffUser | null;
  permissions: Permission[];
}

interface AppContextValue {
  bootLoading: boolean;
  appMode: AppMode;
  demoMode: boolean;
  siteSettings: SiteSettings;
  cms: CmsContent;
  activeCampaigns: PromotionalCampaign[];
  allowedTimeSlots: string[];
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  savedVehicleIds: string[];
  toggleSavedVehicle: (id: string) => void;
  compareVehicleIds: string[];
  toggleCompareVehicle: (id: string) => void;
  clearCompareVehicles: () => void;
  utm: UtmAttribution;
  analyticsConsent: boolean;
  setAnalyticsConsent: (val: boolean) => void;
  trackEvent: (eventName: string, payload?: { vehicleId?: string; category?: string; valueInr?: number | null }) => void;
  refreshBootstrap: () => Promise<void>;
  // In-memory admin auth (never persisted in localStorage/sessionStorage)
  auth: AuthSessionState;
  setAuthSession: (next: AuthSessionState) => void;
  logoutAdmin: () => Promise<void>;
  hasPerm: (perm: Permission) => boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

function readUtmFromLocation(): UtmAttribution {
  if (typeof window === 'undefined') {
    return { utm_source: null, utm_medium: null, utm_campaign: null, utm_content: null, utm_term: null };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    utm_source: params.get('utm_source'),
    utm_medium: params.get('utm_medium'),
    utm_campaign: params.get('utm_campaign'),
    utm_content: params.get('utm_content'),
    utm_term: params.get('utm_term'),
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [bootLoading, setBootLoading] = useState(true);
  const [appMode, setAppMode] = useState<AppMode>('demo');
  const [demoMode, setDemoMode] = useState(true);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [cms, setCms] = useState<CmsContent>(DEFAULT_CMS_CONTENT);
  const [activeCampaigns, setActiveCampaigns] = useState<PromotionalCampaign[]>([]);
  const [allowedTimeSlots, setAllowedTimeSlots] = useState<string[]>([
    '10:00',
    '11:00',
    '12:00',
    '13:00',
    '14:00',
    '15:00',
    '16:00',
    '17:00',
    '18:00',
  ]);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [savedVehicleIds, setSavedVehicleIds] = useState<string[]>([]);
  const [compareVehicleIds, setCompareVehicleIds] = useState<string[]>([]);
  const [utm] = useState<UtmAttribution>(() => readUtmFromLocation());
  const [analyticsConsent, setAnalyticsConsent] = useState(false);

  // Strictly in-memory session state (per security architecture: never write tokens to localStorage)
  const [auth, setAuth] = useState<AuthSessionState>({
    token: null,
    expiresAt: null,
    user: null,
    permissions: [],
  });

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<PublicBootstrapResponse>('/api/public/bootstrap');
      setAppMode(data.appMode);
      setDemoMode(data.demoMode);
      setSiteSettings(data.siteSettings);
      setCms(data.cms);
      setActiveCampaigns(data.activeCampaigns);
      if (data.allowedTimeSlots?.length) setAllowedTimeSlots(data.allowedTimeSlots);
    } catch {
      // Preserve clean fallback defaults if offline
    } finally {
      setBootLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  // Apply dynamic brand colors & favicon when updated in CMS/Settings
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (siteSettings.branding.primaryColor) {
      root.style.setProperty('--color-brand-red', siteSettings.branding.primaryColor);
    }
    if (siteSettings.branding.secondaryColor) {
      root.style.setProperty('--color-brand-gold', siteSettings.branding.secondaryColor);
    }
  }, [siteSettings.branding.primaryColor, siteSettings.branding.secondaryColor]);

  const toggleSavedVehicle = useCallback((id: string) => {
    setSavedVehicleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const toggleCompareVehicle = useCallback((id: string) => {
    setCompareVehicleIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }, []);

  const clearCompareVehicles = useCallback(() => setCompareVehicleIds([]), []);

  const trackEvent = useCallback(
    (
      eventName: string,
      payload?: { vehicleId?: string; category?: string; valueInr?: number | null }
    ) => {
      if (demoMode && !analyticsConsent) return;
      const eventId = `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      void apiRequest('/api/public/analytics/event', {
        method: 'POST',
        body: {
          eventName,
          eventId,
          channel: 'internal',
          vehicleId: payload?.vehicleId ?? null,
          category: payload?.category ?? null,
          valueInr: payload?.valueInr ?? null,
          utmSource: utm.utm_source,
          utmCampaign: utm.utm_campaign,
        },
      }).catch(() => {});
    },
    [demoMode, analyticsConsent, utm]
  );

  const logoutAdmin = useCallback(async () => {
    if (auth.token) {
      await apiRequest('/api/auth/logout', { method: 'POST', token: auth.token }).catch(() => {});
    }
    setAuth({ token: null, expiresAt: null, user: null, permissions: [] });
  }, [auth.token]);

  const hasPerm = useCallback(
    (perm: Permission) => auth.permissions.includes(perm),
    [auth.permissions]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      bootLoading,
      appMode,
      demoMode,
      siteSettings,
      cms,
      activeCampaigns,
      allowedTimeSlots,
      language,
      setLanguage,
      savedVehicleIds,
      toggleSavedVehicle,
      compareVehicleIds,
      toggleCompareVehicle,
      clearCompareVehicles,
      utm,
      analyticsConsent,
      setAnalyticsConsent,
      trackEvent,
      refreshBootstrap,
      auth,
      setAuthSession: setAuth,
      logoutAdmin,
      hasPerm,
    }),
    [
      bootLoading,
      appMode,
      demoMode,
      siteSettings,
      cms,
      activeCampaigns,
      allowedTimeSlots,
      language,
      savedVehicleIds,
      toggleSavedVehicle,
      compareVehicleIds,
      toggleCompareVehicle,
      clearCompareVehicles,
      utm,
      analyticsConsent,
      trackEvent,
      refreshBootstrap,
      auth,
      logoutAdmin,
      hasPerm,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
