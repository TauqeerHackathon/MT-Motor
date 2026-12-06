import React, { useState } from 'react';
import { Calendar, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Vehicle } from '../types/domain';
import { getIstDateString } from '../utils/domainLogic';

interface TestDriveFormProps {
  vehicles?: Vehicle[];
  preselectedVehicle?: Vehicle | null;
}

export function TestDriveForm({ vehicles = [], preselectedVehicle = null }: TestDriveFormProps) {
  const { allowedTimeSlots, utm, trackEvent } = useApp();
  const minDateIst = getIstDateString();

  const [vehicleId, setVehicleId] = useState(preselectedVehicle?.id ?? '');
  const [preferredDate, setPreferredDate] = useState(minDateIst);
  const [preferredTimeSlot, setPreferredTimeSlot] = useState(allowedTimeSlots[1] || '11:00');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [message, setMessage] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const selected =
        preselectedVehicle || vehicles.find((v) => v.id === vehicleId) || null;
      const resp = await apiRequest<{ id: string; message: string }>('/api/public/test-drives', {
        method: 'POST',
        body: {
          vehicleId: selected?.id ?? null,
          vehicleTitle: selected?.title ?? 'General Showroom Test Drive',
          preferredDate,
          preferredTimeSlot,
          customerName,
          customerPhone,
          message,
          consentGiven,
          utm,
        },
      });
      setSuccessMsg(resp.message);
      setCustomerName('');
      setCustomerPhone('');
      setMessage('');
      setConsentGiven(false);
      trackEvent('Schedule', { vehicleId: selected?.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit test-drive request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-4">
      <div className="flex items-center gap-2">
        <Calendar className="h-5 w-5 text-[#B51224]" />
        <h3 className="font-display text-lg font-bold text-[#18232F]">
          Request a Showroom Test Drive
        </h3>
      </div>
      <p className="text-xs text-[#64748B]">
        Appointments operate in Asia/Kolkata (IST) during showroom hours (10:00 AM – 7:00 PM). Requests are confirmed by our team.
      </p>

      {!preselectedVehicle && vehicles.length > 0 && (
        <div>
          <label htmlFor="td-vehicle" className="block text-xs font-medium text-[#18232F]">
            Preferred Vehicle
          </label>
          <select
            id="td-vehicle"
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#B51224]"
          >
            <option value="">General Showroom Visit / Any Matching Car</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title} ({v.stockId})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="td-date" className="block text-xs font-medium text-[#18232F]">
            Preferred Date (IST) *
          </label>
          <input
            id="td-date"
            type="date"
            required
            min={minDateIst}
            value={preferredDate}
            onChange={(e) => setPreferredDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#B51224]"
          />
        </div>
        <div>
          <label htmlFor="td-slot" className="block text-xs font-medium text-[#18232F]">
            Preferred Time (IST) *
          </label>
          <select
            id="td-slot"
            required
            value={preferredTimeSlot}
            onChange={(e) => setPreferredTimeSlot(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#B51224]"
          >
            {allowedTimeSlots.map((slot) => (
              <option key={slot} value={slot}>
                {slot} IST
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="td-name" className="block text-xs font-medium text-[#18232F]">
            Full Name *
          </label>
          <input
            id="td-name"
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Your full name"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#B51224]"
          />
        </div>
        <div>
          <label htmlFor="td-phone" className="block text-xs font-medium text-[#18232F]">
            Phone Number *
          </label>
          <input
            id="td-phone"
            type="tel"
            required
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="10-digit mobile number"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#B51224]"
          />
        </div>
      </div>

      <div>
        <label htmlFor="td-msg" className="block text-xs font-medium text-[#18232F]">
          Notes (Optional)
        </label>
        <textarea
          id="td-msg"
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Any questions about service records, exchange, or arrival time"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#B51224]"
        />
      </div>

      <label className="flex items-start gap-2 text-xs text-[#64748B] cursor-pointer">
        <input
          type="checkbox"
          required
          checked={consentGiven}
          onChange={(e) => setConsentGiven(e.target.checked)}
          className="mt-0.5 accent-[#B51224]"
        />
        <span>
          I consent to MT MOTORS contacting me to confirm this test-drive appointment request.
        </span>
      </label>

      {error && <p className="text-xs font-medium text-[#B51224]">{error}</p>}

      {successMsg && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 text-sm font-medium text-[#15803D]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
      >
        {submitting ? 'Submitting Request...' : 'Submit Test-Drive Request'}
      </button>
    </form>
  );
}
