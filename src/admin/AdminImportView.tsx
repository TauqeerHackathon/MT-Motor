import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, CloudUpload, GitMerge, RefreshCw, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type {
  ImportJob,
  ImportedListing,
  MigrationReport,
  VerificationQueueItem,
} from '../types/domain';
import { formatINR } from '../utils/domainLogic';

interface ImportsResponse {
  jobs: ImportJob[];
  stagedListings: ImportedListing[];
  verificationQueue: VerificationQueueItem[];
  lastMigrationReport: MigrationReport | null;
  autoSyncEnabled: boolean;
}

const SAMPLE_CSV = `brand,model,variant,year,price,fuel,transmission,km,sourceListingId,sourceUrl
Maruti Suzuki,Swift,VXi,2019,495000,Petrol,Manual,48500,OLX-TEST-881,https://www.olx.in/profile/431532751
Tata,Punch,Accomplished,2022,685000,Petrol,Manual,24000,CW-TEST-882,https://www.carwale.com/used/lucknow/dealers/mt-car-deal/`;

export function AdminImportView() {
  const { auth } = useApp();
  const [data, setData] = useState<ImportsResponse | null>(null);
  const [urlsText, setUrlsText] = useState('');
  const [csvText, setCsvText] = useState('');
  const [platform, setPlatform] = useState<'OLX' | 'CarWale'>('OLX');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const res = await apiRequest<ImportsResponse>('/api/admin/imports', { token: auth.token });
    setData(res);
  }, [auth.token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleUrlImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const urls = urlsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (urls.length === 0) return;

    setBusy(true);
    try {
      const res = await apiRequest<{
        staged: ImportedListing[];
        rejected: Array<{ url: string; reason: string }>;
      }>('/api/admin/imports/url', {
        method: 'POST',
        token: auth.token,
        body: { urls },
      });
      setFeedback(
        `Staged ${res.staged.length} URL(s). ${
          res.rejected.length > 0
            ? `Rejected ${res.rejected.length} URL(s): ${res.rejected.map((r) => r.reason).join('; ')}`
            : ''
        }`
      );
      setUrlsText('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'URL staging failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleBatchCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!csvText.trim()) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ job: ImportJob }>('/api/admin/imports/batch', {
        method: 'POST',
        token: auth.token,
        body: { method: 'csv', sourcePlatform: platform, csvText },
      });
      setFeedback(
        `Staged ${res.job.recordsStaged} record(s) into staging queue (${res.job.duplicatesDetected} duplicate(s), ${res.job.conflictsDetected} conflict(s)). Zero records auto-published.`
      );
      setCsvText('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleStagedAction = async (id: string, action: 'approve_draft' | 'merge' | 'reject') => {
    await apiRequest(`/api/admin/imports/listings/${id}/action`, {
      method: 'POST',
      token: auth.token,
      body: { action },
    });
    await loadData();
  };

  const handleQueueStatus = async (id: string, status: 'resolved' | 'dismissed') => {
    await apiRequest(`/api/admin/verification-queue/${id}`, {
      method: 'PATCH',
      token: auth.token,
      body: { status },
    });
    await loadData();
  };

  const handleRunMigration = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ report: MigrationReport }>(
        '/api/admin/imports/run-phase1-migration',
        { method: 'POST', token: auth.token }
      );
      setFeedback(
        `Idempotent Phase 1 migration executed: ${res.report.importedNewCount} new imported, ${res.report.alreadyMigratedSkipped} already present skipped, ${res.report.conflictsQueued} new conflicts queued.`
      );
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#18232F]">
            OLX &amp; CarWale Import &amp; Verification Centre
          </h1>
          <p className="text-xs text-[#64748B]">
            OLX Seller ID 431532751 · CarWale mt-car-deal · All imports enter Staging first and never auto-publish. Automatic sync remains disabled until authorized partner API access is confirmed.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleRunMigration()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#18232F] hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Run Idempotent Phase 1 Migration</span>
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-[#15803D]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3.5 text-xs text-[#B51224]">
          {error}
        </div>
      )}

      {/* Migration Summary */}
      {data?.lastMigrationReport && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 text-xs">
          <div>
            <p className="text-[#64748B]">Phase 1 Source Total</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">{data.lastMigrationReport.totalSourceRecords}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Primary / Historical</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">
              {data.lastMigrationReport.primaryCatalogueCount} / {data.lastMigrationReport.historicalReferenceCount}
            </p>
          </div>
          <div>
            <p className="text-[#64748B]">Duplicates Detected</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">{data.lastMigrationReport.duplicatesDetected}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Inaccessible URLs</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">{data.lastMigrationReport.inaccessibleSources}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Unconfirmed Stock</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">{data.lastMigrationReport.unconfirmedAvailabilityCount}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Missing Photos</p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums">{data.lastMigrationReport.missingMediaCount}</p>
          </div>
        </div>
      )}

      {/* Import Intake Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleUrlImport} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#18232F] flex items-center gap-2">
            <CloudUpload className="h-4 w-4 text-[#B51224]" />
            <span>Stage Listing URLs (SSRF-Protected Allowlist)</span>
          </h2>
          <p className="text-xs text-[#64748B]">
            Only HTTPS URLs on <code className="font-mono">olx.in</code> and{' '}
            <code className="font-mono">carwale.com</code> are accepted. Private/loopback hosts are blocked. No automated CAPTCHA bypass is performed.
          </p>
          <textarea
            rows={4}
            value={urlsText}
            onChange={(e) => setUrlsText(e.target.value)}
            placeholder="https://www.olx.in/profile/431532751&#10;https://www.carwale.com/used/lucknow/dealers/mt-car-deal/"
            className="w-full rounded-lg border border-slate-300 p-3 text-xs font-mono"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg cursor-pointer"
          >
            Validate &amp; Stage URLs
          </button>
        </form>

        <form onSubmit={handleBatchCsvImport} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#18232F]">
              Batch CSV Inventory Staging
            </h2>
            <button
              type="button"
              onClick={() => setCsvText(SAMPLE_CSV)}
              className="text-xs font-medium text-[#B51224] hover:underline cursor-pointer"
            >
              Load Sample CSV
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="imp-plat">Source Platform:</label>
            <select
              id="imp-plat"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as 'OLX' | 'CarWale')}
              className="rounded border border-slate-300 bg-white px-2.5 py-1"
            >
              <option value="OLX">OLX</option>
              <option value="CarWale">CarWale</option>
            </select>
          </div>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="Paste CSV rows with headers: brand,model,variant,year,price,fuel,transmission,km,sourceListingId,sourceUrl"
            className="w-full rounded-lg border border-slate-300 p-3 text-xs font-mono"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#18232F] hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            Stage CSV &amp; Run Duplicate Check
          </button>
        </form>
      </div>

      {/* Staged Listings Queue */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="font-display text-base font-bold text-[#18232F] mb-3">
          Staging Queue ({data?.stagedListings.length ?? 0})
        </h2>
        {!data?.stagedListings.length ? (
          <p className="text-xs text-[#64748B]">
            No newly staged records waiting for review. Stage a URL or CSV batch above to inspect duplicate and conflict warnings.
          </p>
        ) : (
          <div className="space-y-3">
            {data.stagedListings.map((s) => (
              <div key={s.id} className="border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-[#18232F]">
                    {s.title} · <span className="font-mono">{formatINR(s.askingPrice)}</span> · {s.sourcePlatform} ({s.reviewStatus})
                  </p>
                  {s.conflictFlags.map((c, idx) => (
                    <p key={idx} className="text-[#B51224] flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>{c}</span>
                    </p>
                  ))}
                  {s.validationWarnings.map((w, idx) => (
                    <p key={idx} className="text-[#B45309]">{w}</p>
                  ))}
                </div>
                {(s.reviewStatus === 'pending' || s.reviewStatus === 'conflict') && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleStagedAction(s.id, 'approve_draft')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#15803D] text-white cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Approve to Draft</span>
                    </button>
                    {s.matchedVehicleId && (
                      <button
                        type="button"
                        onClick={() => void handleStagedAction(s.id, 'merge')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#18232F] text-white cursor-pointer"
                      >
                        <GitMerge className="h-3.5 w-3.5" />
                        <span>Safe Merge URL</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleStagedAction(s.id, 'reject')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-300 text-[#64748B] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verification Queue */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="font-display text-base font-bold text-[#18232F] mb-3">
          Source Verification &amp; Conflict Queue ({data?.verificationQueue.filter((q) => q.status === 'open').length ?? 0} Open)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs text-left">
            <thead className="bg-[#F7F8FA] border-b border-slate-200 text-[#64748B]">
              <tr>
                <th className="p-2.5">Record / Source</th>
                <th className="p-2.5">Issue Type</th>
                <th className="p-2.5">Details</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.verificationQueue || []).map((q) => (
                <tr key={q.id}>
                  <td className="p-2.5 font-medium text-[#18232F]">
                    {q.title}
                    <div className="text-[11px] text-[#64748B] font-mono">
                      {q.sourcePlatform} · {q.sourceListingId || 'No ID'}
                    </div>
                  </td>
                  <td className="p-2.5 capitalize">{q.issueType.replace(/_/g, ' ')}</td>
                  <td className="p-2.5 text-[#64748B] max-w-md">{q.details}</td>
                  <td className="p-2.5 capitalize font-medium">{q.status}</td>
                  <td className="p-2.5 text-right whitespace-nowrap">
                    {q.status === 'open' ? (
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleQueueStatus(q.id, 'resolved')}
                          className="px-2.5 py-1 rounded bg-[#15803D] text-white cursor-pointer"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQueueStatus(q.id, 'dismissed')}
                          className="px-2.5 py-1 rounded border border-slate-300 text-[#64748B] cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    ) : (
                      <span className="text-[#64748B]">{q.resolvedBy || 'Closed'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
