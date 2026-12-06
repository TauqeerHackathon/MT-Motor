import { useState } from 'react';
import { ExternalLink, MapPin, Navigation, Phone, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ShowroomMapSection() {
  const { siteSettings, language, trackEvent } = useApp();
  const [mapFailed, setMapFailed] = useState(false);
  const hi = language === 'hi';

  return (
    <section className="bg-[#F7F8FA] border-t border-slate-200/80 py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-[#B51224]">
                {hi ? 'शोरूम स्थान · अलीगंज, लखनऊ' : 'Showroom Location · Aliganj, Lucknow'}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#18232F]">
                {siteSettings.businessName}
              </h2>

              <div className="mt-6 space-y-4 text-sm text-[#18232F]">
                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-[#B51224] mt-1 shrink-0" />
                  <p className="leading-relaxed">{siteSettings.address}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-[#B51224] shrink-0" />
                  <a
                    href={siteSettings.phoneUrl}
                    onClick={() => trackEvent('ClickToCall')}
                    className="font-mono font-semibold hover:text-[#B51224] tabular-nums"
                  >
                    {siteSettings.phone}
                  </a>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="h-4 w-4 text-[#B51224] mt-0.5 shrink-0" />
                  <p className="text-[#64748B]">{siteSettings.businessHours}</p>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap gap-3">
              <a
                href={siteSettings.socialLinks.googleMapsDirectionsUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackEvent('ShowroomDirections')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg transition-colors whitespace-nowrap"
              >
                <Navigation className="h-4 w-4" />
                <span>{hi ? 'दिशा-निर्देश प्राप्त करें' : 'Get Directions'}</span>
              </a>
              <a
                href={siteSettings.socialLinks.googleBusinessProfileUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#18232F] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>{hi ? 'Google पर समीक्षाएं पढ़ें' : 'Read Reviews on Google'}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl overflow-hidden min-h-[320px] flex flex-col">
            {!mapFailed ? (
              <iframe
                title="MT Motors Aarohi Complex Aliganj Lucknow Map"
                src={siteSettings.socialLinks.googleMapsEmbedUrl}
                className="w-full h-full min-h-[340px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                onError={() => setMapFailed(true)}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#FFF9F0]">
                <MapPin className="h-8 w-8 text-[#B51224]" />
                <p className="mt-3 font-display text-base font-semibold text-[#18232F]">
                  Aarohi Complex, Sector H, Purania, Aliganj, Lucknow
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Interactive map preview is unavailable right now. Open Google Maps directly for turn-by-turn directions.
                </p>
                <a
                  href={siteSettings.socialLinks.googleMapsDirectionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-[#B51224] rounded-lg"
                >
                  Open in Google Maps
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
