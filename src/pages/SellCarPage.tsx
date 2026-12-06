import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import { getIstDateString } from '../utils/domainLogic';

export function SellCarPage() {
  const { utm, trackEvent, siteSettings } = useApp();
  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    email: '',
    city: 'Lucknow',
    brand: '',
    model: '',
    variant: '',
    manufacturingYear: '2019',
    registrationYear: '2019',
    fuel: 'Petrol',
    transmission: 'Manual',
    kilometres: '',
    ownershipCount: '1st Owner',
    expectedPrice: '',
    vehicleCondition: '',
    preferredAssessmentDate: getIstDateString(),
    photoPermissionGranted: false,
    consentGiven: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const update = (k: keyof typeof form, v: string | boolean) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const resp = await apiRequest<{ id: string; message: string }>('/api/public/sell-car', {
        method: 'POST',
        body: {
          ...form,
          manufacturingYear: Number(form.manufacturingYear),
          registrationYear: form.registrationYear ? Number(form.registrationYear) : null,
          kilometres: Number(form.kilometres),
          expectedPrice: form.expectedPrice ? Number(form.expectedPrice) : null,
          utm,
        },
      });
      setSuccessMsg(resp.message);
      trackEvent('SellCarEnquiry');
      setForm((prev) => ({
        ...prev,
        customerName: '',
        phone: '',
        email: '',
        brand: '',
        model: '',
        variant: '',
        kilometres: '',
        expectedPrice: '',
        vehicleCondition: '',
        consentGiven: false,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit sell-car request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title="Sell Your Car in Lucknow — MT MOTORS & MT CAR DEALS"
        description="Submit your used car details for an in-person showroom inspection and purchase offer at MT MOTORS, Aliganj, Lucknow."
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <p className="text-xs font-semibold text-[#B51224]">Used Car Acquisition · Aliganj, Lucknow</p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-[#18232F]">
          Sell Your Car to MT MOTORS
        </h1>
        <p className="mt-2 text-sm text-[#64748B] max-w-2xl">
          Share your vehicle details below to schedule an in-person evaluation at Aarohi Complex, Aliganj. We provide transparent dealer offers after physical inspection rather than misleading instant automated price promises.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 bg-white border border-slate-200/90 rounded-xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#18232F]">01. Owner Contact</h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sc-name" className="block text-xs font-medium text-[#18232F]">Full Name *</label>
                <input
                  id="sc-name"
                  required
                  value={form.customerName}
                  onChange={(e) => update('customerName', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sc-phone" className="block text-xs font-medium text-[#18232F]">Phone Number *</label>
                <input
                  id="sc-phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  placeholder="10-digit mobile number"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="sc-email" className="block text-xs font-medium text-[#18232F]">Email (Optional)</label>
                <input
                  id="sc-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sc-city" className="block text-xs font-medium text-[#18232F]">City *</label>
                <input
                  id="sc-city"
                  required
                  value={form.city}
                  onChange={(e) => update('city', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100">
            <h2 className="font-display text-lg font-bold text-[#18232F]">02. Vehicle Specifications</h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="sc-brand" className="block text-xs font-medium text-[#18232F]">Brand *</label>
                <input
                  id="sc-brand"
                  required
                  placeholder="e.g. Maruti Suzuki"
                  value={form.brand}
                  onChange={(e) => update('brand', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sc-model" className="block text-xs font-medium text-[#18232F]">Model *</label>
                <input
                  id="sc-model"
                  required
                  placeholder="e.g. Swift"
                  value={form.model}
                  onChange={(e) => update('model', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sc-variant" className="block text-xs font-medium text-[#18232F]">Variant</label>
                <input
                  id="sc-variant"
                  placeholder="e.g. VXi"
                  value={form.variant}
                  onChange={(e) => update('variant', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sc-year" className="block text-xs font-medium text-[#18232F]">Mfg. Year *</label>
                <input
                  id="sc-year"
                  type="number"
                  required
                  min={1995}
                  max={2027}
                  value={form.manufacturingYear}
                  onChange={(e) => update('manufacturingYear', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="sc-fuel" className="block text-xs font-medium text-[#18232F]">Fuel *</label>
                <select
                  id="sc-fuel"
                  value={form.fuel}
                  onChange={(e) => update('fuel', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Petrol">Petrol</option>
                  <option value="Diesel">Diesel</option>
                  <option value="Petrol + CNG">Petrol + CNG</option>
                  <option value="CNG">CNG</option>
                  <option value="Electric">Electric</option>
                </select>
              </div>
              <div>
                <label htmlFor="sc-trans" className="block text-xs font-medium text-[#18232F]">Transmission *</label>
                <select
                  id="sc-trans"
                  value={form.transmission}
                  onChange={(e) => update('transmission', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Manual">Manual</option>
                  <option value="Automatic">Automatic</option>
                  <option value="AMT">AMT</option>
                  <option value="CVT">CVT</option>
                </select>
              </div>

              <div>
                <label htmlFor="sc-km" className="block text-xs font-medium text-[#18232F]">Kilometres Driven *</label>
                <input
                  id="sc-km"
                  type="number"
                  required
                  min={0}
                  value={form.kilometres}
                  onChange={(e) => update('kilometres', e.target.value)}
                  placeholder="e.g. 45000"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="sc-owner" className="block text-xs font-medium text-[#18232F]">Ownership *</label>
                <select
                  id="sc-owner"
                  value={form.ownershipCount}
                  onChange={(e) => update('ownershipCount', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="1st Owner">1st Owner</option>
                  <option value="2nd Owner">2nd Owner</option>
                  <option value="3rd Owner">3rd Owner</option>
                  <option value="4th+ Owner">4th+ Owner</option>
                </select>
              </div>
              <div>
                <label htmlFor="sc-price" className="block text-xs font-medium text-[#18232F]">Expected Price (INR)</label>
                <input
                  id="sc-price"
                  type="number"
                  min={0}
                  value={form.expectedPrice}
                  onChange={(e) => update('expectedPrice', e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sc-date" className="block text-xs font-medium text-[#18232F]">
                  Preferred Showroom Assessment Date
                </label>
                <input
                  id="sc-date"
                  type="date"
                  min={getIstDateString()}
                  value={form.preferredAssessmentDate}
                  onChange={(e) => update('preferredAssessmentDate', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="sc-cond" className="block text-xs font-medium text-[#18232F]">
                  Vehicle Condition &amp; Service Notes
                </label>
                <input
                  id="sc-cond"
                  value={form.vehicleCondition}
                  onChange={(e) => update('vehicleCondition', e.target.value)}
                  placeholder="Insurance validity, tyre condition, scratches, etc."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <label className="flex items-start gap-2 text-xs text-[#64748B] cursor-pointer">
              <input
                type="checkbox"
                required
                checked={form.consentGiven}
                onChange={(e) => update('consentGiven', e.target.checked)}
                className="mt-0.5 accent-[#B51224]"
              />
              <span>
                I consent to {siteSettings.businessName} contacting me regarding this vehicle assessment. I understand final purchase value is decided only after physical inspection and RC verification.
              </span>
            </label>
          </div>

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
            className="px-6 py-3 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            {submitting ? 'Submitting Request...' : 'Submit Sell-Car Valuation Request'}
          </button>
        </form>
      </div>
    </>
  );
}
