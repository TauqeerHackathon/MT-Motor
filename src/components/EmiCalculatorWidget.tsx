import React, { useMemo, useState } from 'react';
import { Calculator, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import { calculateEMI, formatINR } from '../utils/domainLogic';

interface EmiCalculatorWidgetProps {
  defaultPrice?: number;
  vehicleId?: string | null;
  vehicleTitle?: string | null;
}

export function EmiCalculatorWidget({
  defaultPrice = 500000,
  vehicleId = null,
  vehicleTitle = null,
}: EmiCalculatorWidgetProps) {
  const { utm, trackEvent, language } = useApp();
  const hi = language === 'hi';

  const [vehiclePrice, setVehiclePrice] = useState(defaultPrice > 0 ? defaultPrice : 500000);
  const [downPayment, setDownPayment] = useState(Math.round((defaultPrice > 0 ? defaultPrice : 500000) * 0.2));
  const [interestRate, setInterestRate] = useState(10.5);
  const [tenureMonths, setTenureMonths] = useState(48);

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const result = useMemo(
    () => calculateEMI(vehiclePrice, downPayment, interestRate, tenureMonths),
    [vehiclePrice, downPayment, interestRate, tenureMonths]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const resp = await apiRequest<{ id: string; message: string }>('/api/public/finance', {
        method: 'POST',
        body: {
          customerName,
          phone,
          interestedVehicleId: vehicleId,
          interestedVehicleTitle: vehicleTitle || 'Pre-Owned Car Finance Enquiry',
          vehiclePrice,
          downPayment,
          illustrativeInterestRate: interestRate,
          loanTenureMonths: tenureMonths,
          consentGiven,
          utm,
        },
      });
      setSuccessMsg(resp.message);
      setCustomerName('');
      setPhone('');
      setConsentGiven(false);
      trackEvent('FinanceEnquiry', { vehicleId: vehicleId ?? undefined, valueInr: vehiclePrice });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit finance enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-6 sm:p-8">
      <div className="flex items-center gap-2.5">
        <Calculator className="h-5 w-5 text-[#B51224]" />
        <h3 className="font-display text-xl font-bold text-[#18232F]">
          {hi ? 'अनुमानित EMI कैलकुलेटर' : 'Illustrative EMI Calculator'}
        </h3>
      </div>
      <p className="mt-1 text-xs text-[#64748B]">
        Standard reducing-balance formula (including 0% interest handling). Figures are mathematical estimates only — not a guaranteed loan offer.
      </p>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Controls */}
        <div className="lg:col-span-7 space-y-5">
          <div>
            <div className="flex justify-between text-sm">
              <label htmlFor="emi-price" className="font-medium text-[#18232F]">
                Vehicle Price (INR)
              </label>
              <span className="font-mono font-semibold text-[#18232F] tabular-nums">
                {formatINR(vehiclePrice)}
              </span>
            </div>
            <input
              id="emi-price"
              type="number"
              min={50000}
              max={5000000}
              step={5000}
              value={vehiclePrice}
              onChange={(e) => {
                const next = Math.max(0, Number(e.target.value) || 0);
                setVehiclePrice(next);
                if (downPayment > next) setDownPayment(next);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#B51224]"
            />
          </div>

          <div>
            <div className="flex justify-between text-sm">
              <label htmlFor="emi-down" className="font-medium text-[#18232F]">
                Down Payment (INR)
              </label>
              <span className="font-mono font-semibold text-[#18232F] tabular-nums">
                {formatINR(downPayment)}
              </span>
            </div>
            <input
              id="emi-down"
              type="range"
              min={0}
              max={vehiclePrice}
              step={5000}
              value={Math.min(downPayment, vehiclePrice)}
              onChange={(e) => setDownPayment(Number(e.target.value))}
              className="mt-2 w-full accent-[#B51224]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-sm">
                <label htmlFor="emi-rate" className="font-medium text-[#18232F]">
                  Interest Rate (% p.a.)
                </label>
                <span className="font-mono font-semibold tabular-nums">{interestRate}%</span>
              </div>
              <input
                id="emi-rate"
                type="number"
                min={0}
                max={24}
                step={0.25}
                value={interestRate}
                onChange={(e) => setInterestRate(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#B51224]"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm">
                <label htmlFor="emi-tenure" className="font-medium text-[#18232F]">
                  Loan Tenure (Months)
                </label>
                <span className="font-mono font-semibold tabular-nums">{tenureMonths} mo</span>
              </div>
              <select
                id="emi-tenure"
                value={tenureMonths}
                onChange={(e) => setTenureMonths(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#B51224]"
              >
                {[12, 24, 36, 48, 60, 72, 84].map((m) => (
                  <option key={m} value={m}>
                    {m} Months ({(m / 12).toFixed(m % 12 === 0 ? 0 : 1)} yrs)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Output summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
            <div>
              <p className="text-xs text-[#64748B]">Estimated EMI</p>
              <p
                data-testid="emi-monthly-output"
                className="mt-1 font-mono text-lg font-bold text-[#B51224] tabular-nums"
              >
                {formatINR(result.monthlyEmi)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Loan Amount</p>
              <p className="mt-1 font-mono text-base font-semibold text-[#18232F] tabular-nums">
                {formatINR(result.loanAmount)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Total Interest</p>
              <p className="mt-1 font-mono text-base font-semibold text-[#18232F] tabular-nums">
                {formatINR(result.totalInterest)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Total Payable</p>
              <p className="mt-1 font-mono text-base font-semibold text-[#18232F] tabular-nums">
                {formatINR(result.totalPayable)}
              </p>
            </div>
          </div>
        </div>

        {/* Finance Enquiry Form (Strictly no Aadhaar/PAN/bank details) */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-[#FFF9F0] border border-[#D49A25]/30 rounded-xl p-5 space-y-4">
          <h4 className="font-display text-base font-semibold text-[#18232F]">
            Request Finance Callback
          </h4>
          <p className="text-xs text-[#64748B]">
            We never ask for Aadhaar, PAN, or banking details through this online form.
          </p>

          <div>
            <label htmlFor="fin-name" className="block text-xs font-medium text-[#18232F]">
              Full Name *
            </label>
            <input
              id="fin-name"
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Your name"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#B51224]"
            />
          </div>

          <div>
            <label htmlFor="fin-phone" className="block text-xs font-medium text-[#18232F]">
              Phone Number *
            </label>
            <input
              id="fin-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile number"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#B51224]"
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
              I consent to MT MOTORS contacting me regarding indicative financing options. I understand loan approval is subject to lender terms.
            </span>
          </label>

          {error && <p className="text-xs font-medium text-[#B51224]">{error}</p>}
          {successMsg && (
            <div className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-[#15803D]">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {submitting ? 'Submitting...' : 'Submit Finance Enquiry'}
          </button>
        </form>
      </div>
    </div>
  );
}
