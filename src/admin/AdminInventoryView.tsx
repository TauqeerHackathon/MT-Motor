import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Download, Edit3, History, Plus, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type {
  AvailabilityStatus,
  BodyType,
  FuelType,
  MediaPermissionStatus,
  PublicationStatus,
  SourcePlatform,
  SourceVerificationStatus,
  TransmissionType,
  Vehicle,
  VehiclePriceHistoryEntry,
  VehicleStatusHistoryEntry,
} from '../types/domain';
import { formatINR, formatKilometres, serializeCsv } from '../utils/domainLogic';

const EMPTY_WIZARD = {
  brand: '',
  model: '',
  variant: '',
  manufacturingYear: '2020',
  registrationYear: '2020',
  stockId: '',
  bodyType: 'Hatchback' as BodyType,
  fuel: 'Petrol' as FuelType,
  transmission: 'Manual' as TransmissionType,
  engineCapacityCc: '',
  kilometres: '',
  colour: '',
  seatingCapacity: '5',
  featuresText: '',
  ownershipCount: '',
  registrationState: 'Uttar Pradesh',
  insuranceStatus: '',
  serviceHistoryStatus: '',
  inspectionStatus: '',
  knownConditionDetails: '',
  documentationStatus: '',
  askingPrice: '',
  previousPrice: '',
  negotiable: true,
  priceOnRequest: false,
  coverImageUrl: '',
  sourcePlatform: 'Manual' as SourcePlatform,
  sourceListingId: '',
  sourceUrl: '',
  verificationNotes: '',
  availabilityStatus: 'unconfirmed' as AvailabilityStatus,
  sourceVerificationStatus: 'pending' as SourceVerificationStatus,
  publicationStatus: 'draft' as PublicationStatus,
  mediaPermission: 'unknown' as MediaPermissionStatus,
  featured: false,
};

export function AdminInventoryView() {
  const { auth, hasPerm } = useApp();
  const canManage = hasPerm('inventory:manage');

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [availFilter, setAvailFilter] = useState('all');
  const [pubFilter, setPubFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // 7-Step Wizard State
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [wizardStep, setWizardStep] = useState(1);
  const [form, setForm] = useState(EMPTY_WIZARD);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // History modal
  const [historyTarget, setHistoryTarget] = useState<Vehicle | null>(null);
  const [historyData, setHistoryData] = useState<{
    priceHistory: VehiclePriceHistoryEntry[];
    statusHistory: VehicleStatusHistoryEntry[];
  }>({ priceHistory: [], statusHistory: [] });

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items: Vehicle[] }>('/api/admin/vehicles', { token: auth.token });
      setVehicles(res.items);
    } finally {
      setLoading(false);
    }
  }, [auth.token]);

  useEffect(() => {
    void loadVehicles();
  }, [loadVehicles]);

  const filtered = vehicles.filter((v) => {
    if (availFilter !== 'all' && v.availabilityStatus !== availFilter) return false;
    if (pubFilter !== 'all' && v.publicationStatus !== pubFilter) return false;
    if (search.trim()) {
      const hay = `${v.title} ${v.stockId} ${v.brand} ${v.model} ${v.sourcePlatform} ${v.sourceListingId ?? ''}`.toLowerCase();
      if (!hay.includes(search.trim().toLowerCase())) return false;
    }
    return true;
  });

  const openCreateWizard = () => {
    setEditingId(null);
    setForm({ ...EMPTY_WIZARD, stockId: `MTM-${Math.floor(200 + Math.random() * 799)}` });
    setWizardStep(1);
    setFormError(null);
    setWizardOpen(true);
  };

  const openEditWizard = (v: Vehicle) => {
    setEditingId(v.id);
    setForm({
      brand: v.brand,
      model: v.model,
      variant: v.variant || '',
      manufacturingYear: v.manufacturingYear ? String(v.manufacturingYear) : '',
      registrationYear: v.registrationYear ? String(v.registrationYear) : '',
      stockId: v.stockId,
      bodyType: v.bodyType,
      fuel: v.fuel,
      transmission: v.transmission,
      engineCapacityCc: v.engineCapacityCc ? String(v.engineCapacityCc) : '',
      kilometres: v.kilometres !== null ? String(v.kilometres) : '',
      colour: v.colour || '',
      seatingCapacity: v.seatingCapacity ? String(v.seatingCapacity) : '',
      featuresText: v.features.join(', '),
      ownershipCount: v.ownershipCount || '',
      registrationState: v.registrationState || '',
      insuranceStatus: v.insuranceStatus || '',
      serviceHistoryStatus: v.serviceHistoryStatus || '',
      inspectionStatus: v.inspectionStatus || '',
      knownConditionDetails: v.knownConditionDetails || '',
      documentationStatus: v.documentationStatus || '',
      askingPrice: v.askingPrice !== null ? String(v.askingPrice) : '',
      previousPrice: v.previousPrice !== null ? String(v.previousPrice) : '',
      negotiable: v.negotiable,
      priceOnRequest: v.priceOnRequest,
      coverImageUrl: v.coverImageUrl || '',
      sourcePlatform: v.sourcePlatform,
      sourceListingId: v.sourceListingId || '',
      sourceUrl: v.sourceUrl || '',
      verificationNotes: v.verificationNotes || '',
      availabilityStatus: v.availabilityStatus,
      sourceVerificationStatus: v.sourceVerificationStatus,
      publicationStatus: v.publicationStatus,
      mediaPermission: v.mediaPermission,
      featured: v.featured,
    });
    setWizardStep(1);
    setFormError(null);
    setWizardOpen(true);
  };

  const handleSaveWizard = async () => {
    setFormError(null);
    if (!form.brand.trim() || !form.model.trim()) {
      setFormError('Brand and Model are required (Step 1).');
      setWizardStep(1);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        manufacturingYear: form.manufacturingYear ? Number(form.manufacturingYear) : null,
        registrationYear: form.registrationYear ? Number(form.registrationYear) : null,
        engineCapacityCc: form.engineCapacityCc ? Number(form.engineCapacityCc) : null,
        kilometres: form.kilometres !== '' ? Number(form.kilometres) : null,
        seatingCapacity: form.seatingCapacity ? Number(form.seatingCapacity) : null,
        askingPrice: form.askingPrice !== '' ? Number(form.askingPrice) : null,
        previousPrice: form.previousPrice !== '' ? Number(form.previousPrice) : null,
        features: form.featuresText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      if (editingId) {
        await apiRequest(`/api/admin/vehicles/${editingId}`, {
          method: 'PUT',
          token: auth.token,
          body: payload,
        });
      } else {
        await apiRequest('/api/admin/vehicles', {
          method: 'POST',
          token: auth.token,
          body: payload,
        });
      }
      setWizardOpen(false);
      await loadVehicles();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save vehicle.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (v: Vehicle, patch: Partial<Vehicle>) => {
    await apiRequest(`/api/admin/vehicles/${v.id}`, {
      method: 'PUT',
      token: auth.token,
      body: patch,
    });
    await loadVehicles();
  };

  const handleDuplicate = async (id: string) => {
    await apiRequest(`/api/admin/vehicles/${id}/duplicate`, { method: 'POST', token: auth.token });
    await loadVehicles();
  };

  const handleDelete = async (id: string) => {
    await apiRequest(`/api/admin/vehicles/${id}`, { method: 'DELETE', token: auth.token });
    await loadVehicles();
  };

  const handleBulkAction = async (action: string) => {
    if (selectedIds.length === 0) return;
    await apiRequest('/api/admin/vehicles/bulk', {
      method: 'POST',
      token: auth.token,
      body: { ids: selectedIds, action },
    });
    setSelectedIds([]);
    await loadVehicles();
  };

  const openHistory = async (v: Vehicle) => {
    setHistoryTarget(v);
    const res = await apiRequest<{
      priceHistory: VehiclePriceHistoryEntry[];
      statusHistory: VehicleStatusHistoryEntry[];
    }>(`/api/admin/vehicles/${v.id}/history`, { token: auth.token });
    setHistoryData(res);
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const csv = serializeCsv(
      filtered.map((v) => ({
        stockId: v.stockId,
        title: v.title,
        brand: v.brand,
        model: v.model,
        year: v.manufacturingYear ?? '',
        askingPriceInr: v.askingPrice ?? '',
        fuel: v.fuel,
        transmission: v.transmission,
        kilometres: v.kilometres ?? '',
        availabilityStatus: v.availabilityStatus,
        sourceVerificationStatus: v.sourceVerificationStatus,
        publicationStatus: v.publicationStatus,
        mediaPermission: v.mediaPermission,
        sourcePlatform: v.sourcePlatform,
        sourceListingId: v.sourceListingId ?? '',
      }))
    );
    downloadFile(csv, 'mtmotors-inventory.csv', 'text/csv;charset=utf-8');
  };

  const exportJson = () => {
    downloadFile(JSON.stringify(filtered, null, 2), 'mtmotors-inventory.json', 'application/json');
  };

  const WIZARD_STEPS = [
    '1. Identity',
    '2. Tech Specs',
    '3. Ownership',
    '4. Pricing',
    '5. Media',
    '6. Verification',
    '7. Preview',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#18232F]">Vehicle Inventory Management</h1>
          <p className="text-xs text-[#64748B]">
            Separate governance for Availability, Source Verification, Publication Status, and Media Permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openCreateWizard}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Vehicle</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters & Bulk Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Filter inventory table"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search stock ID, brand, model..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </div>
          <select
            aria-label="Availability filter"
            value={availFilter}
            onChange={(e) => setAvailFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
          >
            <option value="all">All Availability</option>
            <option value="unconfirmed">Unconfirmed</option>
            <option value="available">Available</option>
            <option value="reserved">Reserved</option>
            <option value="sold">Sold</option>
            <option value="withdrawn">Withdrawn</option>
          </select>
          <select
            aria-label="Publication filter"
            value={pubFilter}
            onChange={(e) => setPubFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
          >
            <option value="all">All Publication</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="pending_review">Pending Review</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        {canManage && selectedIds.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-[#18232F]">{selectedIds.length} selected:</span>
            <button
              type="button"
              onClick={() => void handleBulkAction('mark_available')}
              className="px-2.5 py-1.5 rounded bg-emerald-700 text-white cursor-pointer"
            >
              Mark Available
            </button>
            <button
              type="button"
              onClick={() => void handleBulkAction('mark_sold')}
              className="px-2.5 py-1.5 rounded bg-slate-700 text-white cursor-pointer"
            >
              Mark Sold
            </button>
            <button
              type="button"
              onClick={() => void handleBulkAction('archive')}
              className="px-2.5 py-1.5 rounded bg-[#B51224] text-white cursor-pointer"
            >
              Archive
            </button>
          </div>
        )}
      </div>

      {/* Inventory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-xs text-left">
            <thead className="bg-[#F7F8FA] border-b border-slate-200 text-[#64748B]">
              <tr>
                <th className="p-3 w-8">
                  <input
                    type="checkbox"
                    aria-label="Select all visible vehicles"
                    checked={filtered.length > 0 && selectedIds.length === filtered.length}
                    onChange={(e) => setSelectedIds(e.target.checked ? filtered.map((v) => v.id) : [])}
                  />
                </th>
                <th className="p-3">Stock / Vehicle</th>
                <th className="p-3 text-right">Asking Price</th>
                <th className="p-3">Specs</th>
                <th className="p-3">Availability</th>
                <th className="p-3">Publication</th>
                <th className="p-3">Source / Media</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#64748B]">Loading inventory...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#64748B]">No vehicles match your filters.</td>
                </tr>
              ) : (
                filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${v.title}`}
                        checked={selectedIds.includes(v.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, v.id] : prev.filter((id) => id !== v.id)
                          )
                        }
                      />
                    </td>
                    <td className="p-3">
                      <p className="font-semibold text-[#18232F]">{v.title}</p>
                      <p className="font-mono text-[11px] text-[#64748B] tabular-nums">
                        {v.stockId} · {v.bodyType}
                        {v.featured ? ' · Featured' : ''}
                        {v.isHistoricalReference ? ' · Historical Ref' : ''}
                      </p>
                    </td>
                    <td className="p-3 text-right font-mono font-semibold text-[#18232F] tabular-nums">
                      {formatINR(v.askingPrice, v.priceOnRequest)}
                    </td>
                    <td className="p-3 text-[#64748B] tabular-nums">
                      {v.manufacturingYear ?? '—'} · {v.fuel} · {v.transmission}
                      <div>{formatKilometres(v.kilometres)}</div>
                    </td>
                    <td className="p-3">
                      <select
                        aria-label={`Availability for ${v.stockId}`}
                        disabled={!canManage}
                        value={v.availabilityStatus}
                        onChange={(e) =>
                          void handleQuickPatch(v, { availabilityStatus: e.target.value as AvailabilityStatus })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="unconfirmed">Unconfirmed</option>
                        <option value="available">Available</option>
                        <option value="reserved">Reserved</option>
                        <option value="sold">Sold</option>
                        <option value="withdrawn">Withdrawn</option>
                      </select>
                    </td>
                    <td className="p-3">
                      <select
                        aria-label={`Publication for ${v.stockId}`}
                        disabled={!canManage}
                        value={v.publicationStatus}
                        onChange={(e) =>
                          void handleQuickPatch(v, { publicationStatus: e.target.value as PublicationStatus })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="draft">Draft</option>
                        <option value="pending_review">Pending Review</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </td>
                    <td className="p-3 text-[#64748B]">
                      <div>
                        {v.sourcePlatform} · <span className="capitalize">{v.sourceVerificationStatus}</span>
                      </div>
                      <div className="text-[11px]">Media: {v.mediaPermission}</div>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Price & Status History"
                          aria-label={`History for ${v.stockId}`}
                          onClick={() => void openHistory(v)}
                          className="p-1.5 rounded hover:bg-slate-200 text-[#64748B] cursor-pointer"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              title="Edit Vehicle"
                              aria-label={`Edit ${v.stockId}`}
                              onClick={() => openEditWizard(v)}
                              className="p-1.5 rounded hover:bg-slate-200 text-[#18232F] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Duplicate Record"
                              aria-label={`Duplicate ${v.stockId}`}
                              onClick={() => void handleDuplicate(v.id)}
                              className="p-1.5 rounded hover:bg-slate-200 text-[#64748B] cursor-pointer"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Archive & Delete"
                              aria-label={`Delete ${v.stockId}`}
                              onClick={() => void handleDelete(v.id)}
                              className="p-1.5 rounded hover:bg-red-50 text-[#B51224] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 7-Step Add/Edit Vehicle Wizard Modal */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-3xl w-full border border-slate-200 shadow-xl overflow-hidden my-8">
            <div className="px-6 py-4 bg-[#18232F] text-white flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold">
                  {editingId ? 'Edit Vehicle Record' : 'Add Vehicle — 7-Step Wizard'}
                </h2>
                <p className="text-xs text-slate-300">
                  Step {wizardStep} of 7 · {WIZARD_STEPS[wizardStep - 1]}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close vehicle wizard"
                onClick={() => setWizardOpen(false)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Stepper Bar */}
            <div className="px-6 py-3 bg-[#F7F8FA] border-b border-slate-200 flex flex-wrap gap-1.5">
              {WIZARD_STEPS.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setWizardStep(idx + 1)}
                  className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                    wizardStep === idx + 1
                      ? 'bg-[#B51224] text-white'
                      : 'bg-white border border-slate-200 text-[#64748B]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="p-6 max-h-[62vh] overflow-y-auto space-y-4 text-sm">
              {wizardStep === 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium">Brand *</label>
                    <input
                      value={form.brand}
                      onChange={(e) => setForm({ ...form, brand: e.target.value })}
                      placeholder="e.g. Maruti Suzuki"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Model *</label>
                    <input
                      value={form.model}
                      onChange={(e) => setForm({ ...form, model: e.target.value })}
                      placeholder="e.g. Swift"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Variant</label>
                    <input
                      value={form.variant}
                      onChange={(e) => setForm({ ...form, variant: e.target.value })}
                      placeholder="e.g. VXi"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Internal Stock ID *</label>
                    <input
                      value={form.stockId}
                      onChange={(e) => setForm({ ...form, stockId: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Manufacturing Year</label>
                    <input
                      type="number"
                      value={form.manufacturingYear}
                      onChange={(e) => setForm({ ...form, manufacturingYear: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Body Type</label>
                    <select
                      value={form.bodyType}
                      onChange={(e) => setForm({ ...form, bodyType: e.target.value as BodyType })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {['Hatchback', 'Sedan', 'SUV', 'Compact SUV', 'MUV', 'Luxury', 'Other'].map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {wizardStep === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium">Fuel Type</label>
                    <select
                      value={form.fuel}
                      onChange={(e) => setForm({ ...form, fuel: e.target.value as FuelType })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {['Petrol', 'Diesel', 'Petrol + CNG', 'CNG', 'Electric', 'Hybrid'].map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Transmission</label>
                    <select
                      value={form.transmission}
                      onChange={(e) => setForm({ ...form, transmission: e.target.value as TransmissionType })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {['Manual', 'Automatic', 'AMT', 'CVT', 'DCT'].map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Kilometres Driven</label>
                    <input
                      type="number"
                      value={form.kilometres}
                      onChange={(e) => setForm({ ...form, kilometres: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Colour</label>
                    <input
                      value={form.colour}
                      onChange={(e) => setForm({ ...form, colour: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Engine Capacity (cc, verified only)</label>
                    <input
                      type="number"
                      value={form.engineCapacityCc}
                      onChange={(e) => setForm({ ...form, engineCapacityCc: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Seating Capacity</label>
                    <input
                      type="number"
                      value={form.seatingCapacity}
                      onChange={(e) => setForm({ ...form, seatingCapacity: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium">Features (comma separated)</label>
                    <input
                      value={form.featuresText}
                      onChange={(e) => setForm({ ...form, featuresText: e.target.value })}
                      placeholder="ABS, Dual Airbags, Rear Camera, Alloy Wheels"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              {wizardStep === 3 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <p className="sm:col-span-2 text-xs text-[#8F1020] bg-[#FFF9F0] p-3 rounded-lg border border-[#D49A25]/40">
                    Do not mark vehicles as inspected, accident-free, or certified without supporting inspection evidence. Leave unknown fields blank.
                  </p>
                  <div>
                    <label className="block text-xs font-medium">Ownership Count</label>
                    <input
                      value={form.ownershipCount}
                      onChange={(e) => setForm({ ...form, ownershipCount: e.target.value })}
                      placeholder="e.g. 1st Owner"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Registration State</label>
                    <input
                      value={form.registrationState}
                      onChange={(e) => setForm({ ...form, registrationState: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Insurance Status</label>
                    <input
                      value={form.insuranceStatus}
                      onChange={(e) => setForm({ ...form, insuranceStatus: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Inspection Status</label>
                    <input
                      value={form.inspectionStatus}
                      onChange={(e) => setForm({ ...form, inspectionStatus: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium">Known Condition Details</label>
                    <textarea
                      rows={3}
                      value={form.knownConditionDetails}
                      onChange={(e) => setForm({ ...form, knownConditionDetails: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              {wizardStep === 4 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium">Asking Price (INR)</label>
                    <input
                      type="number"
                      value={form.askingPrice}
                      onChange={(e) => setForm({ ...form, askingPrice: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Previous Price (INR)</label>
                    <input
                      type="number"
                      value={form.previousPrice}
                      onChange={(e) => setForm({ ...form, previousPrice: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={form.negotiable}
                      onChange={(e) => setForm({ ...form, negotiable: e.target.checked })}
                    />
                    <span>Price Negotiable</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={form.priceOnRequest}
                      onChange={(e) => setForm({ ...form, priceOnRequest: e.target.checked })}
                    />
                    <span>Show Price on Request</span>
                  </label>
                </div>
              )}

              {wizardStep === 5 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium">Authorized Cover Photo URL (from Media Library)</label>
                    <input
                      value={form.coverImageUrl}
                      onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
                      placeholder="/uploads/vehicles/..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Media Permission Status</label>
                    <select
                      value={form.mediaPermission}
                      onChange={(e) => setForm({ ...form, mediaPermission: e.target.value as MediaPermissionStatus })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="unknown">Unknown (Displays Official Placeholder)</option>
                      <option value="approved">Approved by Dealership / Rights Holder</option>
                      <option value="restricted">Restricted (Hidden from Public)</option>
                    </select>
                  </div>
                </div>
              )}

              {wizardStep === 6 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium">Source Platform</label>
                    <select
                      value={form.sourcePlatform}
                      onChange={(e) => setForm({ ...form, sourcePlatform: e.target.value as SourcePlatform })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {['Manual', 'OLX', 'CarWale', 'SellCarConversion', 'Other'].map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Source Listing ID</label>
                    <input
                      value={form.sourceListingId}
                      onChange={(e) => setForm({ ...form, sourceListingId: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium">Original Source URL</label>
                    <input
                      value={form.sourceUrl}
                      onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium">Verification Notes</label>
                    <textarea
                      rows={2}
                      value={form.verificationNotes}
                      onChange={(e) => setForm({ ...form, verificationNotes: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              {wizardStep === 7 && (
                <div className="space-y-4">
                  <div className="rounded-lg bg-[#F7F8FA] border border-slate-200 p-4">
                    <p className="font-display text-base font-bold text-[#18232F]">
                      {form.manufacturingYear} {form.brand} {form.model} {form.variant}
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#B51224]">
                      {formatINR(form.askingPrice ? Number(form.askingPrice) : null, form.priceOnRequest)}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Stock {form.stockId} · {form.fuel} · {form.transmission} · {form.bodyType}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium">Availability Status</label>
                      <select
                        value={form.availabilityStatus}
                        onChange={(e) => setForm({ ...form, availabilityStatus: e.target.value as AvailabilityStatus })}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="unconfirmed">Unconfirmed</option>
                        <option value="available">Available</option>
                        <option value="reserved">Reserved</option>
                        <option value="sold">Sold</option>
                        <option value="withdrawn">Withdrawn</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium">Source Verification</label>
                      <select
                        value={form.sourceVerificationStatus}
                        onChange={(e) =>
                          setForm({ ...form, sourceVerificationStatus: e.target.value as SourceVerificationStatus })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="pending">Pending</option>
                        <option value="verified">Verified</option>
                        <option value="conflict">Conflict</option>
                        <option value="inaccessible">Inaccessible</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium">Publication Status</label>
                      <select
                        value={form.publicationStatus}
                        onChange={(e) => setForm({ ...form, publicationStatus: e.target.value as PublicationStatus })}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="draft">Draft</option>
                        <option value="pending_review">Pending Review</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={form.featured}
                      onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    />
                    <span>Feature on Homepage Catalogue</span>
                  </label>
                </div>
              )}

              {formError && <p className="text-xs font-medium text-[#B51224]">{formError}</p>}
            </div>

            <div className="px-6 py-4 bg-[#F7F8FA] border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                disabled={wizardStep <= 1}
                onClick={() => setWizardStep((s) => Math.max(1, s - 1))}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <div className="flex items-center gap-2">
                {wizardStep < 7 ? (
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => Math.min(7, s + 1))}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#18232F] rounded-lg cursor-pointer"
                  >
                    Next Step
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveWizard()}
                    className="px-5 py-2 text-xs font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg cursor-pointer"
                  >
                    {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Save Vehicle Record'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#18232F]">
                Price &amp; Status History — {historyTarget.stockId}
              </h3>
              <button type="button" onClick={() => setHistoryTarget(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto text-xs">
              <p className="font-semibold text-[#64748B]">Price Changes ({historyData.priceHistory.length})</p>
              {historyData.priceHistory.length === 0 ? (
                <p className="text-[#64748B]">No price edits recorded yet.</p>
              ) : (
                historyData.priceHistory.map((h) => (
                  <div key={h.id} className="p-2.5 rounded bg-[#F7F8FA] border border-slate-200">
                    {formatINR(h.previousPrice)} → <strong>{formatINR(h.newPrice)}</strong> · {h.changedBy}
                  </div>
                ))
              )}

              <p className="font-semibold text-[#64748B] pt-2">Status Transitions ({historyData.statusHistory.length})</p>
              {historyData.statusHistory.length === 0 ? (
                <p className="text-[#64748B]">No status changes recorded yet.</p>
              ) : (
                historyData.statusHistory.map((h) => (
                  <div key={h.id} className="p-2.5 rounded bg-[#F7F8FA] border border-slate-200">
                    {h.field}: {h.previousValue} → <strong>{h.newValue}</strong> · {h.changedBy}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
