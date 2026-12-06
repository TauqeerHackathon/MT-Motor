import { EmiCalculatorWidget } from '../components/EmiCalculatorWidget';
import { SeoHead } from '../components/SeoHead';

export function FinancePage() {
  return (
    <>
      <SeoHead
        title="Used Car EMI Calculator & Finance Enquiry — MT MOTORS Lucknow"
        description="Plan your monthly EMI with our reducing-balance calculator and request financing guidance from MT MOTORS & MT CAR DEALS in Lucknow."
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div>
          <p className="text-xs font-semibold text-[#B51224]">Financing Guidance · Lucknow</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-[#18232F]">
            EMI Calculator &amp; Finance Enquiry
          </h1>
          <p className="mt-2 text-sm text-[#64748B] max-w-2xl">
            Estimate indicative monthly instalments for pre-owned vehicles using the standard reducing-balance formula. Loan eligibility, interest rates, and approval remain subject to individual lender assessment.
          </p>
        </div>

        <EmiCalculatorWidget defaultPrice={500000} />

        <div className="bg-[#F7F8FA] border border-slate-200 rounded-xl p-6 text-xs text-[#64748B] space-y-2">
          <p className="font-semibold text-[#18232F]">Important Disclosure</p>
          <p>
            MT MOTORS &amp; MT CAR DEALS does not guarantee loan approval or publish unconfirmed bank/NBFC partnership claims. Please never share Aadhaar numbers, PAN numbers, OTPs, or banking credentials over unsecured web forms.
          </p>
        </div>
      </div>
    </>
  );
}
