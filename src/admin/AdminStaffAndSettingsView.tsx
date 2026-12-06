import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Shield, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { SiteSettings, StaffProfile, StaffRole } from '../types/domain';

const ROLES: Array<{ key: StaffRole; label: string }> = [
  { key: 'super_admin', label: 'Super Admin' },
  { key: 'dealership_manager', label: 'Dealership Manager' },
  { key: 'sales_executive', label: 'Sales Executive' },
  { key: 'inventory_manager', label: 'Inventory Manager' },
  { key: 'content_manager', label: 'Content Manager' },
];

export function AdminStaffView() {
  const { auth } = useApp();
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: 'sales_executive' as StaffRole,
    department: 'Sales',
    password: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiRequest<{ items: StaffProfile[] }>('/api/admin/staff', { token: auth.token });
    setStaff(res.items);
  }, [auth.token]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/admin/staff', {
        method: 'POST',
        token: auth.token,
        body: form,
      });
      setNotice(`Provisioned ${form.email} as ${form.role.replace(/_/g, ' ')}.`);
      setForm({ fullName: '', email: '', phone: '', role: 'sales_executive', department: 'Sales', password: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create staff.');
    }
  };

  const handlePatch = async (id: string, patch: Record<string, unknown>) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/staff/${id}`, { method: 'PATCH', token: auth.token, body: patch });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update blocked.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#18232F]">Staff &amp; Role-Based Access Control</h1>
        <p className="text-xs text-[#64748B]">
          Role assignments are enforced server-side. Users cannot escalate their own privileges, and the final active Super Admin cannot be disabled.
        </p>
      </div>

      {error && <p className="text-xs font-medium text-[#B51224]">{error}</p>}
      {notice && <p className="text-xs font-medium text-[#15803D]">{notice}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleCreate} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
          <h2 className="font-display text-base font-bold text-[#18232F] flex items-center gap-1.5">
            <UserPlus className="h-4 w-4 text-[#B51224]" />
            <span>Provision Staff Account</span>
          </h2>
          <input
            required
            placeholder="Full Name *"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            type="email"
            required
            placeholder="Work Email *"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <input
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            {ROLES.map((r) => (
              <option key={r.key} value={r.key}>{r.label}</option>
            ))}
          </select>
          <input
            type="password"
            required
            minLength={8}
            placeholder="Initial Password (min 8 chars) *"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <button type="submit" className="w-full py-2 font-semibold text-white bg-[#B51224] rounded-lg cursor-pointer">
            Create Staff Account
          </button>
        </form>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-xs text-left">
              <thead className="bg-[#F7F8FA] border-b border-slate-200 text-[#64748B]">
                <tr>
                  <th className="p-3">Staff Member</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Leads</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((s) => (
                  <tr key={s.id}>
                    <td className="p-3">
                      <p className="font-semibold text-[#18232F]">{s.fullName}</p>
                      <p className="text-[11px] text-[#64748B]">{s.email}</p>
                    </td>
                    <td className="p-3">
                      <select
                        aria-label={`Role for ${s.email}`}
                        value={s.role}
                        onChange={(e) => void handlePatch(s.id, { role: e.target.value })}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        {ROLES.map((r) => (
                          <option key={r.key} value={r.key}>{r.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => void handlePatch(s.id, { active: !s.active })}
                        className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                          s.active ? 'bg-emerald-50 text-[#15803D]' : 'bg-slate-200 text-[#64748B]'
                        }`}
                      >
                        {s.active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums">
                      {s.assignedLeadCount ?? 0} ({s.convertedLeadCount ?? 0} won)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsView() {
  const { auth, refreshBootstrap } = useApp();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [serverIntegrations, setServerIntegrations] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ settings: SiteSettings; serverIntegrations: Record<string, boolean> }>(
      '/api/admin/settings',
      { token: auth.token }
    )
      .then((res) => {
        setSettings(res.settings);
        setServerIntegrations(res.serverIntegrations);
      })
      .catch(() => {});
  }, [auth.token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      const res = await apiRequest<{ settings: SiteSettings }>('/api/admin/settings', {
        method: 'PUT',
        token: auth.token,
        body: settings,
      });
      setSettings(res.settings);
      await refreshBootstrap();
      setSavedMsg('Dealership settings and integration preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#18232F]">
            Business Master Data, Branding &amp; Integrations
          </h1>
          <p className="text-[#64748B]">
            Server-side secrets (Firebase Admin, Meta CAPI access token, SMTP, WhatsApp API token) are strictly configured via server environment variables — never stored in client browsers.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 text-xs font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-[#15803D]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedMsg}</span>
        </div>
      )}
      {error && <p className="text-[#B51224] font-medium">{error}</p>}

      {/* Business Master Data */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-[#18232F]">01. Dealership Master Information</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block font-medium">Business Name</label>
            <input
              value={settings.businessName}
              onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium">Public Phone</label>
            <input
              value={settings.phone}
              onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium">Business Email</label>
            <input
              value={settings.email}
              onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium">Showroom Address</label>
            <input
              value={settings.address}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium">Showroom Hourly Test-Drive Capacity</label>
            <input
              type="number"
              min={1}
              max={10}
              value={settings.showroomHourlySlotCapacity}
              onChange={(e) =>
                setSettings({ ...settings, showroomHourlySlotCapacity: Number(e.target.value) || 2 })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
        </div>

        <label className="flex items-start gap-2 pt-2 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.whatsappConfirmedByDealer}
            onChange={(e) => setSettings({ ...settings, whatsappConfirmedByDealer: e.target.checked })}
            className="mt-0.5 accent-[#25D366]"
          />
          <span>
            <strong>Confirm WhatsApp Business Phone Mapping (+91 9453131473)</strong> — Enables direct WhatsApp enquiry buttons on public vehicle listings after dealer confirmation.
          </span>
        </label>
      </section>

      {/* Social & Marketplace Links */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-[#18232F]">02. Social Media &amp; Portal Profiles</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium">Instagram URL (Verified: @mt_car_deals_)</label>
            <input
              value={settings.socialLinks.instagramUrl}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  socialLinks: { ...settings.socialLinks, instagramUrl: e.target.value },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium">
              Official Facebook Page URL (Leave blank until verified)
            </label>
            <input
              value={settings.socialLinks.facebookUrl}
              placeholder="Pending dealer verification"
              onChange={(e) =>
                setSettings({
                  ...settings,
                  socialLinks: { ...settings.socialLinks, facebookUrl: e.target.value },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
            <p className="mt-1 text-[11px] text-[#64748B]">
              Internal Admin Discovery Ref (never displayed publicly):{' '}
              <a
                href={settings.socialLinks.facebookDiscoveryReferenceAdminOnly}
                target="_blank"
                rel="noreferrer"
                className="underline text-[#B51224]"
              >
                Search MT Motors Lucknow on Facebook
              </a>
            </p>
          </div>
          <div>
            <label className="block font-medium">YouTube Channel URL (Leave blank until verified)</label>
            <input
              value={settings.socialLinks.youtubeUrl}
              placeholder="Pending verification"
              onChange={(e) =>
                setSettings({
                  ...settings,
                  socialLinks: { ...settings.socialLinks, youtubeUrl: e.target.value },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium">Google Place ID</label>
            <input
              value={settings.socialLinks.googlePlaceId}
              readOnly
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[#64748B]"
            />
          </div>
        </div>
      </section>

      {/* Marketing & External Services Status */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-[#18232F] flex items-center gap-1.5">
          <Shield className="h-4 w-4 text-[#B51224]" />
          <span>03. Marketing Measurement &amp; External Service Readiness</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block font-medium">Meta Pixel ID</label>
            <input
              value={settings.integrations.metaPixelId}
              placeholder="Pending Meta Business approval"
              onChange={(e) =>
                setSettings({
                  ...settings,
                  integrations: { ...settings.integrations, metaPixelId: e.target.value },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium">Google Analytics 4 Measurement ID</label>
            <input
              value={settings.integrations.ga4MeasurementId}
              placeholder="G-XXXXXXXXXX"
              onChange={(e) =>
                setSettings({
                  ...settings,
                  integrations: { ...settings.integrations, ga4MeasurementId: e.target.value },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium">Google Tag Manager ID</label>
            <input
              value={settings.integrations.gtmContainerId}
              placeholder="GTM-XXXXXXX"
              onChange={(e) =>
                setSettings({
                  ...settings,
                  integrations: { ...settings.integrations, gtmContainerId: e.target.value },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
          {[
            ['Firebase Firestore & Auth', serverIntegrations.firebaseConfigured],
            ['Cloud Storage Bucket', serverIntegrations.cloudStorageConfigured],
            ['Meta Conversions API Token', serverIntegrations.metaConversionsApiConfigured],
            ['Meta Instant Forms Webhook', serverIntegrations.metaInstantFormsConfigured],
            ['Email SMTP Provider', serverIntegrations.emailProviderConfigured],
            ['WhatsApp Business Cloud API', serverIntegrations.whatsappBusinessApiConfigured],
          ].map(([label, ready]) => (
            <div key={label as string} className="p-3 rounded-lg bg-[#F7F8FA] border border-slate-200 flex justify-between gap-2">
              <span className="text-[#18232F] font-medium">{label as string}</span>
              <span className={ready ? 'text-[#15803D] font-semibold' : 'text-[#64748B]'}>
                {ready ? 'Configured' : 'Pending Env'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </form>
  );
}
