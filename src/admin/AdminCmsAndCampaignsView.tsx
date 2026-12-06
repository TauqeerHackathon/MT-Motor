import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { CmsContent, CmsVersionEntry, PromotionalCampaign } from '../types/domain';
import { getIstDateString, isCampaignActive } from '../utils/domainLogic';

const OCCASIONS: PromotionalCampaign['occasion'][] = [
  'Diwali',
  'Dhanteras',
  'Holi',
  'Independence Day',
  'Republic Day',
  'New Year',
  'Weekend Showroom Event',
  'Seasonal',
];

export function AdminCmsAndCampaignsView() {
  const { auth, refreshBootstrap } = useApp();
  const [tab, setTab] = useState<'cms' | 'campaigns'>('cms');
  const [draft, setDraft] = useState<CmsContent | null>(null);
  const [versions, setVersions] = useState<CmsVersionEntry[]>([]);
  const [campaigns, setCampaigns] = useState<PromotionalCampaign[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const [newCamp, setNewCamp] = useState({
    title: '',
    occasion: 'Diwali' as PromotionalCampaign['occasion'],
    headline: '',
    supportingText: '',
    ctaLabel: 'Book Showroom Visit',
    targetPath: '/book-test-drive-lucknow',
    startDate: getIstDateString(),
    expiryDate: '2027-01-31',
    dealerApproved: false,
    status: 'draft' as PromotionalCampaign['status'],
  });

  const load = useCallback(async () => {
    const [cmsRes, campRes] = await Promise.all([
      apiRequest<{ draft: CmsContent; versions: CmsVersionEntry[] }>('/api/admin/cms', { token: auth.token }),
      apiRequest<{ items: PromotionalCampaign[] }>('/api/admin/campaigns', { token: auth.token }),
    ]);
    setDraft(cmsRes.draft);
    setVersions(cmsRes.versions);
    setCampaigns(campRes.items);
  }, [auth.token]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveDraft = async () => {
    if (!draft) return;
    setNotice(null);
    await apiRequest('/api/admin/cms/draft', { method: 'PUT', token: auth.token, body: draft });
    setNotice('CMS draft saved. Click Publish Changes to update the live website.');
  };

  const publishCms = async () => {
    if (!draft) return;
    setNotice(null);
    await apiRequest('/api/admin/cms/draft', { method: 'PUT', token: auth.token, body: draft });
    await apiRequest('/api/admin/cms/publish', { method: 'POST', token: auth.token, body: {} });
    await refreshBootstrap();
    await load();
    setNotice('CMS changes published to live storefront and version history recorded.');
  };

  const rollbackVersion = async (versionId: string) => {
    await apiRequest(`/api/admin/cms/rollback/${versionId}`, { method: 'POST', token: auth.token });
    await refreshBootstrap();
    await load();
    setNotice('Rolled back CMS to selected historical version.');
  };

  const createCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/campaigns', { method: 'POST', token: auth.token, body: newCamp });
    setNewCamp({
      title: '',
      occasion: 'Diwali',
      headline: '',
      supportingText: '',
      ctaLabel: 'Book Showroom Visit',
      targetPath: '/book-test-drive-lucknow',
      startDate: getIstDateString(),
      expiryDate: '2027-01-31',
      dealerApproved: false,
      status: 'draft',
    });
    await refreshBootstrap();
    await load();
    setNotice('Campaign saved. Expired banners are automatically removed from the public site.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#18232F]">
            Website CMS &amp; Indian Festival Campaigns
          </h1>
          <p className="text-xs text-[#64748B]">
            Plain-text safe editing (no raw HTML injection), draft/publish workflow, version rollback, and auto-expiring dealership-approved campaigns.
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-200/70 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setTab('cms')}
            className={`px-3 py-1.5 rounded cursor-pointer ${tab === 'cms' ? 'bg-white font-semibold' : 'text-[#64748B]'}`}
          >
            Website Content &amp; Legal
          </button>
          <button
            type="button"
            onClick={() => setTab('campaigns')}
            className={`px-3 py-1.5 rounded cursor-pointer ${tab === 'campaigns' ? 'bg-white font-semibold' : 'text-[#64748B]'}`}
          >
            Festival Campaigns ({campaigns.length})
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-[#15803D]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {tab === 'cms' && draft && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-[#18232F]">Hero Headline (English)</label>
                <input
                  value={draft.heroHeadlineEn}
                  onChange={(e) => setDraft({ ...draft, heroHeadlineEn: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium text-[#18232F]">Hero Headline (Hindi)</label>
                <input
                  value={draft.heroHeadlineHi}
                  onChange={(e) => setDraft({ ...draft, heroHeadlineHi: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-[#18232F]">Hero Description (English)</label>
              <textarea
                rows={2}
                value={draft.heroDescriptionEn}
                onChange={(e) => setDraft({ ...draft, heroDescriptionEn: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label className="block font-medium text-[#18232F]">About Dealership Body</label>
              <textarea
                rows={3}
                value={draft.aboutBody}
                onChange={(e) => setDraft({ ...draft, aboutBody: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-[#18232F]">Default SEO Title</label>
                <input
                  value={draft.seoDefaultTitle}
                  onChange={(e) => setDraft({ ...draft, seoDefaultTitle: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium text-[#18232F]">Default SEO Description</label>
                <input
                  value={draft.seoDefaultDescription}
                  onChange={(e) => setDraft({ ...draft, seoDefaultDescription: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-[#18232F]">Privacy Policy</label>
              <textarea
                rows={3}
                value={draft.privacyPolicy}
                onChange={(e) => setDraft({ ...draft, privacyPolicy: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label className="block font-medium text-[#18232F]">Disclaimer</label>
              <textarea
                rows={2}
                value={draft.disclaimer}
                onChange={(e) => setDraft({ ...draft, disclaimer: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium pt-2">
              <input
                type="checkbox"
                checked={draft.allowPublicIndexing}
                onChange={(e) => setDraft({ ...draft, allowPublicIndexing: e.target.checked })}
              />
              <span>Enable Search Engine Indexing (Production launch only; ignored in Demo Mode)</span>
            </label>

            <div className="pt-4 border-t border-slate-100 flex gap-3">
              <button
                type="button"
                onClick={() => void saveDraft()}
                className="px-4 py-2 font-medium border border-slate-300 rounded-lg bg-white hover:bg-slate-50 cursor-pointer"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => void publishCms()}
                className="px-5 py-2 font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg cursor-pointer"
              >
                Publish Changes Live
              </button>
            </div>
          </div>

          {/* Version History & Rollback */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <h2 className="font-display text-sm font-bold text-[#18232F]">Content Version History</h2>
            {versions.map((v) => (
              <div key={v.id} className="p-3 rounded-lg bg-[#F7F8FA] border border-slate-200 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold">v{v.version}</span>
                  <button
                    type="button"
                    onClick={() => void rollbackVersion(v.id)}
                    className="inline-flex items-center gap-1 text-[#B51224] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Rollback</span>
                  </button>
                </div>
                <p className="text-[#18232F]">{v.note}</p>
                <p className="text-[11px] text-[#64748B]">
                  {v.editedBy} · {new Date(v.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={createCampaign} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <h2 className="font-display text-base font-bold text-[#18232F] flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-[#B51224]" />
              <span>Create Approved Campaign</span>
            </h2>
            <p className="text-[#64748B]">
              Do not fabricate discounts or fake limited-stock claims. Campaigns only display publicly when both Published and Dealership Approved within their active date window.
            </p>
            <input
              required
              placeholder="Campaign Title *"
              value={newCamp.title}
              onChange={(e) => setNewCamp({ ...newCamp, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <select
              value={newCamp.occasion}
              onChange={(e) =>
                setNewCamp({ ...newCamp, occasion: e.target.value as PromotionalCampaign['occasion'] })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              {OCCASIONS.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
            <input
              required
              placeholder="Banner Headline *"
              value={newCamp.headline}
              onChange={(e) => setNewCamp({ ...newCamp, headline: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <textarea
              rows={2}
              placeholder="Supporting Copy"
              value={newCamp.supportingText}
              onChange={(e) => setNewCamp({ ...newCamp, supportingText: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#64748B]">Start Date</label>
                <input
                  type="date"
                  value={newCamp.startDate}
                  onChange={(e) => setNewCamp({ ...newCamp, startDate: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[#64748B]">Expiry Date</label>
                <input
                  type="date"
                  value={newCamp.expiryDate}
                  onChange={(e) => setNewCamp({ ...newCamp, expiryDate: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 font-mono"
                />
              </div>
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={newCamp.dealerApproved}
                onChange={(e) => setNewCamp({ ...newCamp, dealerApproved: e.target.checked })}
              />
              <span>Dealership management approved this promotional claim</span>
            </label>
            <select
              value={newCamp.status}
              onChange={(e) =>
                setNewCamp({ ...newCamp, status: e.target.value as PromotionalCampaign['status'] })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
            <button type="submit" className="w-full py-2 font-semibold text-white bg-[#B51224] rounded-lg cursor-pointer">
              Save Campaign
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {campaigns.map((c) => {
              const live = isCampaignActive(c);
              return (
                <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-[#B51224]">{c.occasion}</p>
                    <h3 className="font-display text-base font-bold text-[#18232F]">{c.headline}</h3>
                    <p className="mt-1 text-[#64748B]">{c.supportingText}</p>
                    <p className="mt-2 font-mono text-[11px] text-[#64748B]">
                      {c.startDate} to {c.expiryDate} · {c.status} ·{' '}
                      <strong className={live ? 'text-[#15803D]' : 'text-[#64748B]'}>
                        {live ? 'Live on Storefront' : 'Inactive / Expired'}
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${c.title}`}
                    onClick={() =>
                      void apiRequest(`/api/admin/campaigns/${c.id}`, {
                        method: 'DELETE',
                        token: auth.token,
                      }).then(() => Promise.all([load(), refreshBootstrap()]))
                    }
                    className="p-1.5 text-[#B51224] hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
