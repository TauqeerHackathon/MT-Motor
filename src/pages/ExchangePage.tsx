import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Vehicle } from '../types/domain';
import { calculateIndicativeExchange, formatINR, getIstDateString } from '../utils/domainLogic';

export function ExchangePage() {
  const { utm, trackEvent } = useApp();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    email: '',
    existingBrand: '',
    existingModel: '',
    existingYear: '2017',
    existingFuel: 'Petrol',
    existingKilometres: '55000',
    expectedExchangeValue: '250000',
    desiredVehicleId: '',
    preferredShowroomVisit: getIstDateString(),
    consentGiven: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ items: Vehicle[] }>('/api/public/vehicles?limit=50')
      .then((res) => setVehicles(res.items))
      .catch(() => {});
  }, []);

  const selectedDesired = useMemo(
    () => vehicles.find((v) => v.id === form.desiredVehicleId) || null,
    [vehicles, form.desiredVehicleId]
  );

  const estimate = useMemo(
    () =>
      calculateIndicativeExchange(
        selectedDesired?.askingPrice ?? 0,
        Number(form.expectedExchangeValue) || 0
      ),
    [selectedDesired, form.expectedExchangeValue]
  );

  const update = (k: keyof typeof form, v: string | boolean) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const resp = await apiRequest<{ id: string; message: string }>('/api/public/exchange', {
        method: 'POST',
        body: {
          ...form,
          existingYear: Number(form.existingYear),
          existingKilometres: Number(form.existingKilometres),
          expectedExchangeValue: form.expectedExchangeValue ? Number(form.expectedExchangeValue) : null,
          desiredVehicleTitle: selectedDesired?.title ?? 'Open to Showroom Options',
          utm,
        },
      });
      setSuccessMsg(resp.message);
      trackEvent('ExchangeCarEnquiry', { vehicleId: selectedDesired?.id });
      setForm((prev) => ({
        ...prev,
        customerName: '',
        phone: '',
        email: '',
        consentGiven: false,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit exchange enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title="Car Exchange in Lucknow — MT MOTORS & MT CAR DEALS"
        description="Exchange your existing car towards a pre-owned vehicle at MT MOTORS, Aliganj, Lucknow. Estimate indicative balance and schedule a showroom inspection."
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <p className="text-xs font-semibold text-[#B51224]">Upgrade Your Vehicle · Aliganj, Lucknow</p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-[#18232F]">
          Car Exchange Enquiry
        </h1>
        <p className="mt-2 text-sm text-[#64748B] max-w-2xl">
          Trade in your current vehicle toward a catalogue car at MT MOTORS. Use the indicative calculator below before scheduling an in-person inspection.
        </p>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSubmit} className="lg:col-span-8 bg-white border border-slate-200/90 rounded-xl p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-lg font-bold text-[#18232F]">Your Existing Car &amp; Desired Upgrade</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ex-brand" className="block text-xs font-medium text-[#18232F]">Existing Car Brand *</label>
                <input
                  id="ex-brand"
                  required
                  placeholder="e.g. Maruti Suzuki"
                  value={form.existingBrand}
                  onChange={(e) => update('existingBrand', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ex-model" className="block text-xs font-medium text-[#18232F]">Existing Car Model *</label>
                <input
                  id="ex-model"
                  required
                  placeholder="e.g. Alto 800"
                  value={form.existingModel}
                  onChange={(e) => update('existingModel', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ex-year" className="block text-xs font-medium text-[#18232F]">Model Year *</label>
                <input
                  id="ex-year"
                  type="number"
                  required
                  value={form.existingYear}
                  onChange={(e) => update('existingYear', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="ex-km" className="block text-xs font-medium text-[#18232F]">Kilometres Driven *</label>
                <input
                  id="ex-km"
                  type="number"
                  required
                  value={form.existingKilometres}
                  onChange={(e) => update('existingKilometres', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="ex-val" className="block text-xs font-medium text-[#18232F]">Expected Exchange Value (INR)</label>
                <input
                  id="ex-val"
                  type="number"
                  value={form.expectedExchangeValue}
                  onChange={(e) => update('expectedExchangeValue', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="ex-desired" className="block text-xs font-medium text-[#18232F]">Desired Purchase Vehicle</label>
                <select
                  id="ex-desired"
                  value={form.desiredVehicleId}
                  onChange={(e) => update('desiredVehicleId', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Open to Showroom Options</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} — {formatINR(v.askingPrice, v.priceOnRequest)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ex-name" className="block text-xs font-medium text-[#18232F]">Your Name *</label>
                <input
                  id="ex-name"
                  required
                  value={form.customerName}
                  onChange={(e) => update('customerName', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ex-phone" className="block text-xs font-medium text-[#18232F]">Phone Number *</label>
                <input
                  id="ex-phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="ex-visit" className="block text-xs font-medium text-[#18232F]">Preferred Showroom Visit</label>
                <input
                  id="ex-visit"
                  type="date"
                  min={getIstDateString()}
                  value={form.preferredShowroomVisit}
                  onChange={(e) => update('preferredShowroomVisit', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-[#64748B] cursor-pointer">
              <input
                type="checkbox"
                required
                checked={form.consentGiven}
                onChange={(e) => update('consentGiven', e.target.checked)}
                className="mt-0.5 accent-[#B51224]"
              />
              <span>
                I understand the exchange estimate is non-binding and final trade-in valuation requires physical inspection at the showroom.
              </span>
            </label>

            {error && <p className="text-xs font-medium text-[#B51224]">{error}</p>}
            {successMsg && (
              <div role="status" className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-[#15803D]">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Exchange Enquiry'}
            </button>
          </form>

          {/* Indicative Difference Panel */}
          <aside className="lg:col-span-4 bg-[#FFF9F0] border border-[#D49A25]/35 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-[#B51224]" />
              <h3 className="font-display text-base font-bold text-[#18232F]">
                Indicative Price Difference
              </h3>
            </div>
            <p className="text-xs text-[#64748B]">
              Illustrative calculation only — not a confirmed exchange offer.
            </p>
            <dl className="space-y-3 text-sm pt-2 border-t border-[#D49A25]/25">
              <div className="flex justify-between">
                <dt className="text-[#64748B]">Desired Car Price</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {selectedDesired ? formatINR(selectedDesired.askingPrice, selectedDesired.priceOnRequest) : 'Select a car'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#64748B]">Your Expected Value</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {formatINR(Number(form.expectedExchangeValue) || null)}
                </dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#D49A25]/25 text-base">
                <dt className="font-semibold text-[#18232F]">Approx. Difference</dt>
                <dd className="font-mono font-bold text-[#B51224] tabular-nums">
                  {selectedDesired?.askingPrice
                    ? formatINR(estimate.indicativeBalancePayable)
                    : '—'}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>
    </>
  );
}
