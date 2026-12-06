import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Kanban,
  List,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type {
  CustomerLead,
  LeadActivity,
  LeadPriority,
  LeadStatus,
  StaffProfile,
} from '../types/domain';
import { buildWhatsAppUrl, formatINR, serializeCsv } from '../utils/domainLogic';

const KANBAN_COLUMNS: Array<{ key: LeadStatus; label: string }> = [
  { key: 'new', label: 'New' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'contacted', label: 'Contacted' },
  { key: 'interested', label: 'Interested' },
  { key: 'test_drive_scheduled', label: 'Test Drive' },
  { key: 'negotiation', label: 'Negotiation' },
  { key: 'converted', label: 'Converted' },
  { key: 'lost', label: 'Lost' },
];

const ALL_STATUSES: LeadStatus[] = [
  'new',
  'assigned',
  'contacted',
  'interested',
  'test_drive_scheduled',
  'negotiation',
  'converted',
  'lost',
  'callback_requested',
  'follow_up_pending',
  'not_reachable',
  'closed',
];

const SAMPLE_META_CSV = `meta_lead_id,form_id,campaign_name,full_name,phone_number,city,vehicle,budget
META-LKO-9001,FORM-SUV-01,Lucknow_SUV_Campaign,Rohan Tiwari,9839011223,Lucknow,Hyundai Creta,9-10 Lakh`;

export function AdminCrmView() {
  const { auth, hasPerm, siteSettings } = useApp();
  const canAssign = hasPerm('crm:assign');
  const canExport = hasPerm('crm:export');

  const [leads, setLeads] = useState<CustomerLead[]>([]);
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [bulkIds, setBulkIds] = useState<string[]>([]);
  const [bulkStaffId, setBulkStaffId] = useState('');

  // Modals
  const [addOpen, setAddOpen] = useState(false);
  const [newLead, setNewLead] = useState({
    fullName: '',
    phone: '',
    email: '',
    interestedVehicleTitle: '',
    budgetRange: '',
    message: '',
  });
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [leadRes, staffRes] = await Promise.all([
      apiRequest<{ items: CustomerLead[]; activities: LeadActivity[] }>('/api/admin/leads', {
        token: auth.token,
      }),
      apiRequest<{ items: StaffProfile[] }>('/api/admin/staff', { token: auth.token }),
    ]);
    setLeads(leadRes.items);
    setActivities(leadRes.activities);
    setStaff(staffRes.items);
  }, [auth.token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = leads.filter((l) => {
    if (statusFilter !== 'all' && l.status !== statusFilter) return false;
    if (search.trim()) {
      const hay = `${l.fullName} ${l.phone} ${l.interestedVehicleTitle ?? ''} ${l.source}`.toLowerCase();
      if (!hay.includes(search.trim().toLowerCase())) return false;
    }
    return true;
  });

  const selectedLead = leads.find((l) => l.id === selectedLeadId) || null;
  const selectedActivities = activities.filter((a) => a.leadId === selectedLeadId);

  const patchLead = async (id: string, patch: Record<string, unknown>) => {
    await apiRequest(`/api/admin/leads/${id}`, {
      method: 'PATCH',
      token: auth.token,
      body: patch,
    });
    await loadData();
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !noteText.trim()) return;
    await apiRequest(`/api/admin/leads/${selectedLead.id}/activities`, {
      method: 'POST',
      token: auth.token,
      body: { type: 'note', message: noteText.trim() },
    });
    setNoteText('');
    await loadData();
  };

  const handleBulkAssign = async () => {
    if (bulkIds.length === 0 || !bulkStaffId) return;
    await apiRequest('/api/admin/leads/bulk-assign', {
      method: 'POST',
      token: auth.token,
      body: { ids: bulkIds, assignedToUserId: bulkStaffId },
    });
    setBulkIds([]);
    await loadData();
  };

  const handleCreateManualLead = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/leads', {
      method: 'POST',
      token: auth.token,
      body: { ...newLead, source: 'manual_entry' },
    });
    setAddOpen(false);
    setNewLead({ fullName: '', phone: '', email: '', interestedVehicleTitle: '', budgetRange: '', message: '' });
    await loadData();
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ imported: number; skippedDuplicates: number }>(
      '/api/admin/leads/import-csv',
      {
        method: 'POST',
        token: auth.token,
        body: { csvText, source: 'meta_instant_form' },
      }
    );
    setFeedback(
      `Imported ${res.imported} lead(s) into CRM (${res.skippedDuplicates} duplicate Meta Lead IDs skipped).`
    );
    setCsvOpen(false);
    setCsvText('');
    await loadData();
  };

  const handleDeleteLead = async (id: string) => {
    await apiRequest(`/api/admin/leads/${id}`, { method: 'DELETE', token: auth.token });
    if (selectedLeadId === id) setSelectedLeadId(null);
    await loadData();
  };

  const exportCsv = () => {
    const csv = serializeCsv(
      filtered.map((l) => ({
        id: l.id,
        fullName: l.fullName,
        phone: l.phone,
        email: l.email ?? '',
        source: l.source,
        status: l.status,
        priority: l.priority,
        interestedVehicle: l.interestedVehicleTitle ?? '',
        utmSource: l.utm.utm_source ?? '',
        utmCampaign: l.utm.utm_campaign ?? '',
        createdAt: l.createdAt,
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mtmotors-crm-leads.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Duplicate phone count helper
  const phoneCounts = leads.reduce<Record<string, number>>((acc, l) => {
    const key = l.phone.replace(/[^0-9]/g, '').slice(-10);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#18232F]">Customer CRM &amp; Pipeline</h1>
          <p className="text-xs text-[#64748B]">
            Role-scoped lead access, duplicate phone detection, activity timelines, UTM attribution, and Meta Instant Form CSV fallback import.
          </p>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0">
          <div className="inline-flex p-1 bg-slate-200/70 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded cursor-pointer ${
                viewMode === 'list' ? 'bg-white text-[#18232F] font-semibold shadow-sm' : 'text-[#64748B]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded cursor-pointer ${
                viewMode === 'kanban' ? 'bg-white text-[#18232F] font-semibold shadow-sm' : 'text-[#64748B]'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              <span>Kanban</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCsvOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import Meta / CSV</span>
          </button>

          {canExport && (
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Lead</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-[#15803D]">
          {feedback}
        </div>
      )}

      {/* Filters + Bulk Assign */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search customer leads"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, car..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </div>
          <select
            aria-label="Filter leads by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white capitalize"
          >
            <option value="all">All Statuses</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s} className="capitalize">
                {s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              </option>
            ))}
          </select>
        </div>

        {canAssign && bulkIds.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span>{bulkIds.length} selected:</span>
            <select
              value={bulkStaffId}
              onChange={(e) => setBulkStaffId(e.target.value)}
              className="rounded border border-slate-300 px-2 py-1.5 bg-white"
            >
              <option value="">Select Executive</option>
              {staff.filter((s) => s.active).map((s) => (
                <option key={s.id} value={s.id}>{s.fullName}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleBulkAssign()}
              className="px-3 py-1.5 rounded bg-[#18232F] text-white cursor-pointer"
            >
              Assign
            </button>
          </div>
        )}
      </div>

      {/* List or Kanban View */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-[#64748B]">
          No customer leads recorded yet. Enquiries submitted from the storefront, test-drive requests, or CSV imports will appear here.
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-xs text-left">
              <thead className="bg-[#F7F8FA] border-b border-slate-200 text-[#64748B]">
                <tr>
                  <th className="p-3 w-8">
                    <input
                      type="checkbox"
                      aria-label="Select all leads"
                      checked={bulkIds.length === filtered.length}
                      onChange={(e) => setBulkIds(e.target.checked ? filtered.map((l) => l.id) : [])}
                    />
                  </th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Interest / Source</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Priority</th>
                  <th className="p-3">Assigned Staff</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((l) => {
                  const pKey = l.phone.replace(/[^0-9]/g, '').slice(-10);
                  const isDup = (phoneCounts[pKey] || 0) > 1;
                  return (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          aria-label={`Select lead ${l.fullName}`}
                          checked={bulkIds.includes(l.id)}
                          onChange={(e) =>
                            setBulkIds((prev) =>
                              e.target.checked ? [...prev, l.id] : prev.filter((id) => id !== l.id)
                            )
                          }
                        />
                      </td>
                      <td className="p-3">
                        <p className="font-semibold text-[#18232F]">
                          {l.fullName}
                          {isDup && <span className="ml-1.5 text-[11px] text-[#B45309]">(Repeat Phone)</span>}
                        </p>
                        <p className="font-mono text-[11px] text-[#64748B]">{l.phone}</p>
                      </td>
                      <td className="p-3">
                        <p className="text-[#18232F]">{l.interestedVehicleTitle || l.enquiryType}</p>
                        <p className="text-[11px] text-[#64748B] capitalize">
                          {l.source.replace(/_/g, ' ')}
                          {l.utm.utm_campaign ? ` · ${l.utm.utm_campaign}` : ''}
                        </p>
                      </td>
                      <td className="p-3">
                        <select
                          aria-label={`Status for ${l.fullName}`}
                          value={l.status}
                          onChange={(e) => void patchLead(l.id, { status: e.target.value })}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs capitalize"
                        >
                          {ALL_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <select
                          aria-label={`Priority for ${l.fullName}`}
                          value={l.priority}
                          onChange={(e) => void patchLead(l.id, { priority: e.target.value as LeadPriority })}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs capitalize"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                          <option value="urgent">Urgent</option>
                        </select>
                      </td>
                      <td className="p-3">
                        <select
                          aria-label={`Assign ${l.fullName}`}
                          disabled={!canAssign}
                          value={l.assignedToUserId || ''}
                          onChange={(e) => void patchLead(l.id, { assignedToUserId: e.target.value || null })}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                        >
                          <option value="">Unassigned</option>
                          {staff.filter((s) => s.active).map((s) => (
                            <option key={s.id} value={s.id}>{s.fullName}</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedLeadId(l.id)}
                          className="px-3 py-1.5 rounded bg-[#18232F] text-white text-xs cursor-pointer"
                        >
                          Open Detail
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {KANBAN_COLUMNS.map((col) => {
            const colLeads = filtered.filter((l) => l.status === col.key);
            return (
              <div
                key={col.key}
                className="w-64 shrink-0 bg-[#F7F8FA] border border-slate-200 rounded-xl p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#18232F] px-1">
                  <span>{col.label}</span>
                  <span className="font-mono text-[#64748B]">{colLeads.length}</span>
                </div>
                {colLeads.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedLeadId(l.id)}
                    className="w-full text-left bg-white border border-slate-200 rounded-lg p-3 hover:border-[#B51224] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#18232F] truncate">{l.fullName}</p>
                    <p className="text-[11px] font-mono text-[#64748B]">{l.phone}</p>
                    <p className="mt-1 text-[11px] text-[#64748B] truncate">
                      {l.interestedVehicleTitle || l.enquiryType}
                    </p>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Lead Detail Drawer */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="bg-white w-full max-w-lg h-full overflow-y-auto p-6 shadow-xl flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#18232F]">{selectedLead.fullName}</h2>
                  <p className="text-xs font-mono text-[#64748B]">{selectedLead.phone}</p>
                  {selectedLead.email && <p className="text-xs text-[#64748B]">{selectedLead.email}</p>}
                </div>
                <button
                  type="button"
                  aria-label="Close lead detail"
                  onClick={() => setSelectedLeadId(null)}
                  className="p-1.5 text-[#64748B] hover:text-[#18232F] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${selectedLead.phone}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B51224] rounded-lg"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Call Customer</span>
                </a>
                {siteSettings.whatsappConfirmedByDealer && (
                  <a
                    href={buildWhatsAppUrl(
                      `https://wa.me/${selectedLead.phone.replace(/[^0-9]/g, '')}`,
                      'Hello {name}, this is MT Motors Lucknow regarding your enquiry for {vehicle}.',
                      {
                        name: selectedLead.fullName,
                        vehicle: selectedLead.interestedVehicleTitle || 'our pre-owned cars',
                      }
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#25D366] rounded-lg"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                )}
                {canAssign && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteLead(selectedLead.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#B51224] border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete (Privacy)</span>
                  </button>
                )}
              </div>

              <div className="bg-[#F7F8FA] rounded-lg p-4 text-xs space-y-1.5">
                <p>
                  <span className="text-[#64748B]">Interested Car:</span>{' '}
                  <strong>{selectedLead.interestedVehicleTitle || 'General'}</strong>
                </p>
                {selectedLead.advertisedPrice && (
                  <p>
                    <span className="text-[#64748B]">Advertised Price:</span>{' '}
                    <span className="font-mono">{formatINR(selectedLead.advertisedPrice)}</span>
                  </p>
                )}
                <p>
                  <span className="text-[#64748B]">Source:</span>{' '}
                  <span className="capitalize">{selectedLead.source.replace(/_/g, ' ')}</span>
                </p>
                {selectedLead.message && (
                  <p>
                    <span className="text-[#64748B]">Customer Message:</span> {selectedLead.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[#64748B] mb-1">Follow-Up Date</label>
                  <input
                    type="date"
                    value={selectedLead.followUpDate || ''}
                    onChange={(e) => void patchLead(selectedLead.id, { followUpDate: e.target.value })}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#64748B] mb-1">Stage</label>
                  <select
                    value={selectedLead.status}
                    onChange={(e) => void patchLead(selectedLead.id, { status: e.target.value })}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Add Internal Note */}
              <form onSubmit={addNote} className="space-y-2">
                <label htmlFor="crm-note" className="block text-xs font-semibold text-[#18232F]">
                  Add Internal Note / Call Summary
                </label>
                <textarea
                  id="crm-note"
                  rows={2}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Spoke with customer, requested showroom visit on Saturday..."
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-[#18232F] rounded-lg cursor-pointer"
                >
                  Save Note
                </button>
              </form>

              {/* Activity Timeline */}
              <div>
                <h3 className="text-xs font-semibold text-[#64748B] mb-2">
                  Activity Timeline ({selectedActivities.length})
                </h3>
                <div className="space-y-2">
                  {selectedActivities.map((a) => (
                    <div key={a.id} className="border border-slate-200 rounded-lg p-3 text-xs">
                      <p className="text-[#18232F]">{a.message}</p>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        {a.createdBy} · {new Date(a.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Lead Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateManualLead} className="bg-white rounded-xl max-w-md w-full p-6 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-[#18232F]">Add Manual Showroom Lead</h3>
              <button type="button" onClick={() => setAddOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              placeholder="Customer Full Name *"
              value={newLead.fullName}
              onChange={(e) => setNewLead({ ...newLead, fullName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="10-digit Phone *"
              value={newLead.phone}
              onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
            />
            <input
              placeholder="Interested Vehicle"
              value={newLead.interestedVehicleTitle}
              onChange={(e) => setNewLead({ ...newLead, interestedVehicleTitle: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              placeholder="Notes"
              value={newLead.message}
              onChange={(e) => setNewLead({ ...newLead, message: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button type="submit" className="w-full py-2 text-xs font-semibold text-white bg-[#B51224] rounded-lg cursor-pointer">
              Save Lead
            </button>
          </form>
        </div>
      )}

      {/* Meta Instant Form CSV Import Modal */}
      {csvOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCsvImport} className="bg-white rounded-xl max-w-lg w-full p-6 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#18232F]">
                Meta Instant Form / CSV Lead Import
              </h3>
              <button type="button" onClick={() => setCsvOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[#64748B]">
              Fallback CSV import for authorized Meta Instant Form exports. Duplicate imports are automatically prevented via <code className="font-mono">meta_lead_id</code>.
            </p>
            <button
              type="button"
              onClick={() => setCsvText(SAMPLE_META_CSV)}
              className="text-[#B51224] font-medium hover:underline cursor-pointer"
            >
              Load Sample Meta CSV
            </button>
            <textarea
              rows={5}
              required
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Paste CSV with meta_lead_id, full_name, phone_number..."
              className="w-full rounded-lg border border-slate-300 p-2.5 font-mono"
            />
            <button type="submit" className="w-full py-2 font-semibold text-white bg-[#18232F] rounded-lg cursor-pointer">
              Import Leads into CRM
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
