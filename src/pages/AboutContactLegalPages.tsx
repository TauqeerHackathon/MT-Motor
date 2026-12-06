import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { ShowroomMapSection } from '../components/ShowroomMapSection';
import { TestDriveForm } from '../components/TestDriveForm';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Vehicle } from '../types/domain';

export function AboutPage() {
  const { cms, siteSettings } = useApp();

  return (
    <>
      <SeoHead
        title={`About ${siteSettings.businessName} — Aliganj, Lucknow`}
        description="Learn about MT MOTORS & MT CAR DEALS located at Shop No. 34, Aarohi Complex, Sector H, Purania, Aliganj, Lucknow."
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div>
          <p className="text-xs font-semibold text-[#B51224]">Aliganj, Lucknow · Pre-Owned Car Dealership</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-[#18232F]">
            {cms.aboutHeading}
          </h1>
          <p className="mt-4 text-base text-[#18232F] leading-relaxed">{cms.aboutBody}</p>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {cms.services.map((s) => (
            <div key={s.id} className="bg-[#F7F8FA] border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-lg font-bold text-[#18232F]">{s.title}</h2>
              <p className="mt-2 text-sm text-[#64748B] leading-relaxed">{s.description}</p>
            </div>
          ))}
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold text-[#18232F]">Frequently Asked Questions</h2>
          <div className="mt-5 divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white">
            {cms.faqs.map((f) => (
              <div key={f.id} className="p-5">
                <h3 className="font-display text-base font-semibold text-[#18232F]">{f.question}</h3>
                <p className="mt-1.5 text-sm text-[#64748B] leading-relaxed">{f.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
      <ShowroomMapSection />
    </>
  );
}

export function ContactPage() {
  const { siteSettings, utm } = useApp();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ items: Vehicle[] }>('/api/public/vehicles?limit=50')
      .then((res) => setVehicles(res.items))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const resp = await apiRequest<{ id: string; message: string }>('/api/public/enquiries', {
        method: 'POST',
        body: {
          fullName,
          phone,
          email,
          message,
          consentGiven,
          source: 'general_contact',
          enquiryType: 'General Showroom Enquiry',
          utm,
        },
      });
      setSuccessMsg(resp.message);
      setFullName('');
      setPhone('');
      setEmail('');
      setMessage('');
      setConsentGiven(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title="Contact MT MOTORS & MT CAR DEALS — Aliganj, Lucknow"
        description="Contact MT MOTORS in Aarohi Complex, Sector H, Purania, Aliganj, Lucknow. Call +91 9453131473 or book a test drive."
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#18232F]">
          Contact &amp; Showroom Visit
        </h1>
        <p className="mt-2 text-sm text-[#64748B]">
          Reach our Aliganj, Lucknow showroom by phone, email, or enquiry form.
        </p>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* General Enquiry Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-6 bg-white border border-slate-200/90 rounded-xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#18232F]">Send an Enquiry</h2>
            <div>
              <label htmlFor="ct-name" className="block text-xs font-medium text-[#18232F]">Full Name *</label>
              <input
                id="ct-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ct-phone" className="block text-xs font-medium text-[#18232F]">Phone *</label>
                <input
                  id="ct-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="ct-email" className="block text-xs font-medium text-[#18232F]">Email (Optional)</label>
                <input
                  id="ct-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ct-msg" className="block text-xs font-medium text-[#18232F]">Message *</label>
              <textarea
                id="ct-msg"
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us which car or service you are interested in"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
              <span>I consent to MT MOTORS responding to my enquiry.</span>
            </label>
            {error && <p className="text-xs font-medium text-[#B51224]">{error}</p>}
            {successMsg && (
              <div role="status" className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-[#15803D]">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#18232F] hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              {submitting ? 'Sending...' : 'Send Message'}
            </button>

            <div className="pt-5 border-t border-slate-100 space-y-2 text-xs text-[#64748B]">
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#B51224]" />
                <a href={siteSettings.phoneUrl} className="font-mono font-semibold text-[#18232F]">
                  {siteSettings.phone}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#B51224]" />
                <a href={siteSettings.emailUrl} className="text-[#18232F]">
                  {siteSettings.email}
                </a>
              </p>
              <p className="flex items-start gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#B51224] mt-0.5 shrink-0" />
                <span>{siteSettings.address}</span>
              </p>
              <p className="pt-2">
                Official Instagram:{' '}
                <a
                  href={siteSettings.socialLinks.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#B51224] hover:underline"
                >
                  <span>{siteSettings.socialLinks.instagramUsername}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </p>
            </div>
          </form>

          {/* Test Drive Form */}
          <div className="lg:col-span-6">
            <TestDriveForm vehicles={vehicles} />
          </div>
        </div>
      </div>

      <ShowroomMapSection />
    </>
  );
}

export function LegalPage({ kind }: { kind: 'privacy' | 'terms' | 'disclaimer' }) {
  const { cms, siteSettings } = useApp();
  const title =
    kind === 'privacy'
      ? 'Privacy Policy'
      : kind === 'terms'
      ? 'Terms & Conditions'
      : 'Dealership Disclaimer';
  const body =
    kind === 'privacy'
      ? cms.privacyPolicy
      : kind === 'terms'
      ? cms.termsAndConditions
      : cms.disclaimer;

  return (
    <>
      <SeoHead
        title={`${title} — ${siteSettings.businessName}`}
        description={`${title} for ${siteSettings.businessName}, Aliganj, Lucknow.`}
      />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="font-display text-3xl font-extrabold text-[#18232F]">{title}</h1>
        <p className="mt-2 text-xs text-[#64748B]">{siteSettings.businessName} · Lucknow, Uttar Pradesh</p>
        <div className="mt-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 text-sm text-[#18232F] leading-relaxed whitespace-pre-line">
          {body}
        </div>
      </div>
    </>
  );
}
