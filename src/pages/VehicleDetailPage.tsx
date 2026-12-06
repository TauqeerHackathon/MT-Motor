import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Calculator,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Fuel,
  Gauge,
  GitCompareArrows,
  Heart,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  Settings2,
  Share2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { EmiCalculatorWidget } from '../components/EmiCalculatorWidget';
import { SeoHead } from '../components/SeoHead';
import { TestDriveForm } from '../components/TestDriveForm';
import { VehicleCard } from '../components/VehicleCard';
import { getImageTypeLabel } from '../components/VehiclePhotoFrame';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Vehicle } from '../types/domain';
import { buildWhatsAppUrl, formatINR, formatKilometres } from '../utils/domainLogic';

export function VehicleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const {
    siteSettings,
    savedVehicleIds,
    toggleSavedVehicle,
    compareVehicleIds,
    toggleCompareVehicle,
    utm,
    trackEvent,
  } = useApp();

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [similarVehicles, setSimilarVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Interactive gallery + fullscreen lightbox state
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  // Direct availability enquiry form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [enqSubmitting, setEnqSubmitting] = useState(false);
  const [enqSuccess, setEnqSuccess] = useState<string | null>(null);
  const [enqError, setEnqError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setNotFound(false);
    setActivePhotoIdx(0);
    setLightboxOpen(false);
    setZoomed(false);

    Promise.all([
      apiRequest<Vehicle>(`/api/public/vehicles/${encodeURIComponent(slug)}`),
      apiRequest<{ items: Vehicle[] }>('/api/public/vehicles?limit=50'),
    ])
      .then(([v, allRes]) => {
        if (!active) return;
        setVehicle(v);
        trackEvent('ViewContent', { vehicleId: v.id, title: v.title, price: v.askingPrice });

        // Compute related vehicles by bodyType, fuel, brand, or close budget
        const related = allRes.items
          .filter((item) => item.id !== v.id)
          .map((item) => {
            let score = 0;
            if (item.bodyType === v.bodyType) score += 3;
            if (item.fuel === v.fuel) score += 2;
            if (item.brand === v.brand) score += 2;
            if (v.askingPrice && item.askingPrice && Math.abs(v.askingPrice - item.askingPrice) <= 300000) {
              score += 2;
            }
            return { item, score };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 4)
          .map((entry) => entry.item);

        setSimilarVehicles(related);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  // Keyboard shortcuts for Lightbox (Escape, Left, Right)
  useEffect(() => {
    if (!lightboxOpen || !vehicle) return;
    const total = vehicle.media.length || (vehicle.coverImageUrl ? 1 : 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
        setZoomed(false);
      } else if (e.key === 'ArrowRight' && total > 1) {
        setActivePhotoIdx((i) => (i + 1) % total);
        setZoomed(false);
      } else if (e.key === 'ArrowLeft' && total > 1) {
        setActivePhotoIdx((i) => (i - 1 + total) % total);
        setZoomed(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, vehicle]);

  const handleEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle) return;
    setEnqError(null);
    setEnqSuccess(null);
    setEnqSubmitting(true);
    try {
      const resp = await apiRequest<{ id: string; message: string }>('/api/public/enquiries', {
        method: 'POST',
        body: {
          fullName,
          phone,
          message:
            message ||
            `Enquiry regarding ${vehicle.title} (${formatINR(vehicle.askingPrice, vehicle.priceOnRequest)}). Please confirm availability and final price.`,
          interestedVehicleId: vehicle.id,
          interestedVehicleTitle: vehicle.title,
          source: 'vehicle_enquiry',
          enquiryType: 'Vehicle Enquiry',
          consentGiven,
          utm,
        },
      });
      setEnqSuccess(resp.message);
      trackEvent('VehicleEnquiry', { vehicleId: vehicle.id });
      setFullName('');
      setPhone('');
      setMessage('');
      setConsentGiven(false);
    } catch (err) {
      setEnqError(err instanceof Error ? err.message : 'Unable to submit enquiry.');
    } finally {
      setEnqSubmitting(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2500);
    } catch {
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2500);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-96 bg-slate-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (notFound || !vehicle) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#18232F]">Vehicle Not Found</h1>
        <p className="mt-2 text-sm text-[#64748B]">
          This listing may have been sold, archived, or removed from public view.
        </p>
        <Link
          to="/inventory"
          className="mt-6 inline-flex px-5 py-2.5 text-sm font-semibold text-white bg-[#B51224] rounded-lg"
        >
          Return to Inventory
        </Link>
      </div>
    );
  }

  const photos =
    vehicle.media.length > 0
      ? vehicle.media.map((m) => ({ url: m.url, alt: m.altText, provenance: m.provenance }))
      : vehicle.coverImageUrl
      ? [{ url: vehicle.coverImageUrl, alt: vehicle.title, provenance: '' }]
      : [];
  const hasRealPhotos = photos.length > 0 && vehicle.imageType !== 'placeholder';
  const currentPhoto = photos[activePhotoIdx] || photos[0] || null;
  const accuracyLabel = getImageTypeLabel(vehicle.imageType);

  const isSaved = savedVehicleIds.includes(vehicle.id);
  const isCompared = compareVehicleIds.includes(vehicle.id);
  const whatsappUrl = buildWhatsAppUrl(
    siteSettings.candidateWhatsappUrl,
    siteSettings.whatsappTemplates.vehicleEnquiry,
    {
      vehicleTitle: vehicle.title,
      price: formatINR(vehicle.askingPrice, vehicle.priceOnRequest),
    }
  );

  const vehicleSpecificRows: Array<[string, string]> = [
    ['Stock Reference', vehicle.stockId],
    ['Brand & Model', `${vehicle.brand} ${vehicle.model}`],
    ['Variant', vehicle.variant || 'Not Confirmed'],
    ['Manufacturing Year', vehicle.manufacturingYear ? String(vehicle.manufacturingYear) : 'Not Confirmed'],
    ['Fuel Type', vehicle.fuel],
    ['Transmission', vehicle.transmission],
    [
      'Recorded Kilometres',
      vehicle.kilometres !== null ? formatKilometres(vehicle.kilometres) : 'Not Confirmed',
    ],
    ['Exterior Colour', vehicle.colour || 'Not Confirmed'],
    ['Body Type', vehicle.bodyType],
    ['Ownership', vehicle.ownershipCount || 'Not Confirmed'],
    ['Location', vehicle.location || 'Aliganj, Lucknow'],
    ['Registration State', vehicle.registrationState || 'Not Confirmed'],
    ['Insurance Status', vehicle.insuranceStatus || 'Confirm at Showroom'],
    ['Service History', vehicle.serviceHistoryStatus || 'Confirm at Showroom'],
    ['Physical Inspection', vehicle.inspectionStatus || 'Inspect in Person at Showroom'],
  ];

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Vehicle',
    name: vehicle.title,
    brand: { '@type': 'Brand', name: vehicle.brand },
    model: vehicle.model,
    vehicleModelDate: vehicle.manufacturingYear ?? undefined,
    fuelType: vehicle.fuel,
    vehicleTransmission: vehicle.transmission,
    bodyType: vehicle.bodyType,
    color: vehicle.colour ?? undefined,
    mileageFromOdometer: vehicle.kilometres
      ? { '@type': 'QuantitativeValue', value: vehicle.kilometres, unitCode: 'KMT' }
      : undefined,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: vehicle.askingPrice ?? undefined,
      availability:
        vehicle.availabilityStatus === 'available'
          ? 'https://schema.org/InStock'
          : 'https://schema.org/LimitedAvailability',
      seller: { '@type': 'AutoDealer', name: siteSettings.businessName },
    },
  };

  return (
    <>
      <SeoHead
        title={`${vehicle.title} — MT MOTORS & MT CAR DEALS Lucknow`}
        description={`${vehicle.title} (${vehicle.fuel}, ${vehicle.transmission}) at MT MOTORS & MT CAR DEALS, Aliganj, Lucknow. View photos, specs, EMI estimate, and book a test drive.`}
        structuredData={structuredData}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#64748B] mb-6">
          <Link to="/" className="hover:text-[#18232F]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to="/inventory" className="hover:text-[#18232F]">
            Inventory
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-[#18232F] font-medium truncate">{vehicle.title}</span>
        </nav>

        {/* Main PDP 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Gallery + Vehicle Details + Model-Level Reference Specs */}
          <div className="lg:col-span-7 space-y-6">
            {/* Interactive Gallery */}
            <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
              <div className="relative aspect-[4/3] bg-[#F1F3F6] overflow-hidden">
                {hasRealPhotos && currentPhoto ? (
                  <>
                    <img
                      src={currentPhoto.url}
                      alt={currentPhoto.alt}
                      referrerPolicy="no-referrer"
                      onClick={() => setLightboxOpen(true)}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src =
                          '/images/placeholders/car-silhouette.svg';
                      }}
                      className="h-full w-full object-cover cursor-zoom-in"
                    />

                    {/* Fullscreen Trigger */}
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      aria-label="Open full-screen photo viewer"
                      className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/65 hover:bg-black/80 text-white text-xs font-medium backdrop-blur-sm cursor-pointer"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>Fullscreen</span>
                    </button>

                    {/* Prev / Next Controls (only if > 1 photo) */}
                    {photos.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label="Previous vehicle photo"
                          onClick={() =>
                            setActivePhotoIdx((i) => (i - 1 + photos.length) % photos.length)
                          }
                          className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/90 hover:bg-white text-[#18232F] shadow flex items-center justify-center cursor-pointer"
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next vehicle photo"
                          onClick={() => setActivePhotoIdx((i) => (i + 1) % photos.length)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/90 hover:bg-white text-[#18232F] shadow flex items-center justify-center cursor-pointer"
                        >
                          <ChevronRight className="h-5 w-5" />
                        </button>
                      </>
                    )}

                    {/* Bottom Scrim: Image Type Label + Actual Count */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-4 pt-8 pb-3 flex items-end justify-between gap-3">
                      <p className="text-xs font-medium text-white/95">
                        {accuracyLabel || 'Original Source Listing Photograph'}
                      </p>
                      <span className="inline-flex items-center gap-1.5 text-xs font-mono text-white/95 tabular-nums shrink-0">
                        <Camera className="h-3.5 w-3.5" />
                        <span>
                          {activePhotoIdx + 1} / {photos.length}
                        </span>
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center">
                    <img
                      src="/images/placeholders/car-silhouette.svg"
                      alt={`${vehicle.title} silhouette placeholder`}
                      className="w-64 h-auto opacity-85"
                    />
                    <p className="mt-3 text-sm font-semibold text-[#18232F]">{vehicle.title}</p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Actual vehicle photography pending dealership upload.
                    </p>
                  </div>
                )}
              </div>

              {/* Thumbnail Strip — ONLY shown when multiple real photos exist */}
              {hasRealPhotos && photos.length > 1 && (
                <div className="p-3 bg-[#F7F8FA] border-t border-slate-200/80 flex items-center gap-2.5 overflow-x-auto">
                  {photos.map((photo, idx) => (
                    <button
                      key={photo.url}
                      type="button"
                      onClick={() => setActivePhotoIdx(idx)}
                      aria-label={`View photo ${idx + 1} of ${photos.length}`}
                      className={`relative h-16 w-22 shrink-0 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                        idx === activePhotoIdx
                          ? 'border-[#B51224] ring-1 ring-[#B51224]'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={photo.url}
                        alt={photo.alt}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {currentPhoto?.provenance && (
                <div className="px-4 py-2.5 bg-white border-t border-slate-100 text-[11px] text-[#64748B]">
                  {currentPhoto.provenance}
                </div>
              )}
            </div>

            {/* Vehicle Overview & Disclaimers */}
            <section className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#18232F]">
                  Vehicle-Specific Details &amp; Source Provenance
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Recorded attributes from the original source listing. Any attribute not explicitly confirmed is marked “Not Confirmed”.
                </p>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-sm">
                {vehicleSpecificRows.map(([label, val]) => (
                  <div key={label} className="flex justify-between gap-4 py-2 border-b border-slate-100">
                    <dt className="text-[#64748B]">{label}</dt>
                    <dd className="font-medium text-[#18232F] text-right tabular-nums">{val}</dd>
                  </div>
                ))}
              </dl>

              {/* Provenance + Disclaimers */}
              <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-[#64748B]">
                <p>
                  <span className="font-semibold text-[#18232F]">Source Listing:</span>{' '}
                  {vehicle.sourcePlatform}
                  {vehicle.sourceListingId ? ` · Listing ID ${vehicle.sourceListingId}` : ''}
                  {vehicle.lastCheckedDate ? ` · Last Checked ${vehicle.lastCheckedDate}` : ''}
                </p>
                {vehicle.verificationNotes && (
                  <p className="text-[#18232F] leading-relaxed">{vehicle.verificationNotes}</p>
                )}
                <p className="text-[#8F1020] font-medium">
                  Availability &amp; Price Notice: All pre-owned vehicles are unique units. Advertised prices and availability remain subject to live confirmation and physical inspection at MT MOTORS &amp; MT CAR DEALS, Aarohi Complex, Aliganj, Lucknow.
                </p>
                {vehicle.sourceUrl && (
                  <a
                    href={vehicle.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#B51224] hover:underline pt-1"
                  >
                    <span>View Original {vehicle.sourcePlatform} Listing</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </section>

            {/* Clearly Separated Model-Level Specifications */}
            {vehicle.modelLevelSpecs && (
              <section className="bg-[#F7F8FA] border border-slate-200/90 rounded-2xl p-6 space-y-3">
                <div>
                  <p className="text-[11px] font-semibold text-[#B51224]">
                    General Manufacturer Model Reference (Not Actual Unit Condition)
                  </p>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-[#18232F]">
                    Model-Level Specifications — {vehicle.brand} {vehicle.model}
                  </h2>
                </div>
                <dl className="grid grid-cols-1 gap-2.5 text-sm">
                  {vehicle.modelLevelSpecs.engineReference && (
                    <div className="py-2 border-b border-slate-200/70">
                      <dt className="text-xs text-[#64748B]">Engine &amp; Powertrain Reference</dt>
                      <dd className="mt-0.5 font-medium text-[#18232F]">
                        {vehicle.modelLevelSpecs.engineReference}
                      </dd>
                    </div>
                  )}
                  {vehicle.modelLevelSpecs.seatingReference && (
                    <div className="py-2 border-b border-slate-200/70">
                      <dt className="text-xs text-[#64748B]">Seating &amp; Layout</dt>
                      <dd className="mt-0.5 font-medium text-[#18232F]">
                        {vehicle.modelLevelSpecs.seatingReference}
                      </dd>
                    </div>
                  )}
                  {vehicle.modelLevelSpecs.safetyReference && (
                    <div className="py-2 border-b border-slate-200/70">
                      <dt className="text-xs text-[#64748B]">Typical Trim Equipment</dt>
                      <dd className="mt-0.5 font-medium text-[#18232F]">
                        {vehicle.modelLevelSpecs.safetyReference}
                      </dd>
                    </div>
                  )}
                  {vehicle.modelLevelSpecs.fuelSystemReference && (
                    <div className="py-2 border-b border-slate-200/70">
                      <dt className="text-xs text-[#64748B]">Fuel / RC Verification Note</dt>
                      <dd className="mt-0.5 font-medium text-[#18232F]">
                        {vehicle.modelLevelSpecs.fuelSystemReference}
                      </dd>
                    </div>
                  )}
                  {vehicle.modelLevelSpecs.bodyStyleNote && (
                    <div className="py-2">
                      <dt className="text-xs text-[#64748B]">Overview</dt>
                      <dd className="mt-0.5 text-[#18232F]">
                        {vehicle.modelLevelSpecs.bodyStyleNote}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>
            )}
          </div>

          {/* Right Sticky Purchase & Action Module */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6">
              <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                <span>
                  {vehicle.brand} · {vehicle.bodyType} · {vehicle.stockId}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{vehicle.location || 'Aliganj, Lucknow'}</span>
                </span>
              </div>

              <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-[#18232F]">
                {vehicle.title}
              </h1>

              {/* Quick Key Specs Strip */}
              <div className="mt-4 grid grid-cols-3 gap-2 py-3 border-y border-slate-100 text-xs">
                <div className="flex items-center gap-1.5">
                  <Fuel className="h-4 w-4 text-[#B51224] shrink-0" />
                  <span className="font-semibold text-[#18232F] truncate">{vehicle.fuel}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Settings2 className="h-4 w-4 text-[#B51224] shrink-0" />
                  <span className="font-semibold text-[#18232F] truncate">
                    {vehicle.transmission}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Gauge className="h-4 w-4 text-[#B51224] shrink-0" />
                  <span className="font-semibold text-[#18232F] truncate tabular-nums">
                    {vehicle.kilometres !== null
                      ? formatKilometres(vehicle.kilometres)
                      : 'Not Confirmed'}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-baseline gap-3">
                <p className="font-mono text-3xl font-bold text-[#18232F] tabular-nums">
                  {formatINR(vehicle.askingPrice, vehicle.priceOnRequest)}
                </p>
                {vehicle.askingPrice !== null && !vehicle.priceOnRequest && (
                  <span className="text-xs text-[#64748B]">Advertised Reference Price</span>
                )}
              </div>

              <p className="mt-2 text-xs font-medium text-[#8F1020]">
                {vehicle.availabilityStatus === 'available'
                  ? 'Confirmed Available at Aliganj Showroom'
                  : 'Availability Subject to Dealership Confirmation'}
              </p>

              {/* Primary CTAs */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href="#test-drive"
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg transition-colors"
                >
                  <Calendar className="h-4 w-4" />
                  <span>Book Test Drive</span>
                </a>
                <a
                  href={siteSettings.phoneUrl}
                  onClick={() => trackEvent('ClickToCall', { vehicleId: vehicle.id })}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-[#18232F] bg-[#FFF9F0] hover:bg-[#F4B321]/20 border border-[#D49A25]/60 rounded-lg transition-colors font-mono tabular-nums"
                >
                  <Phone className="h-4 w-4 text-[#B51224]" />
                  <span>{siteSettings.phone}</span>
                </a>
              </div>

              {siteSettings.whatsappConfirmedByDealer && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackEvent('WhatsAppClick', { vehicleId: vehicle.id })}
                  className="mt-2.5 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#15803D] hover:bg-emerald-800 rounded-lg transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>WhatsApp Dealership</span>
                </a>
              )}

              {/* Secondary Utility Actions */}
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleSavedVehicle(vehicle.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                    isSaved
                      ? 'bg-[#FFF9F0] border-[#D49A25] text-[#B51224]'
                      : 'border-slate-200 text-[#18232F] hover:bg-slate-50'
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${isSaved ? 'fill-[#B51224]' : ''}`} />
                  <span>{isSaved ? 'Saved' : 'Save Car'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleCompareVehicle(vehicle.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                    isCompared
                      ? 'bg-[#18232F] border-[#18232F] text-white'
                      : 'border-slate-200 text-[#18232F] hover:bg-slate-50'
                  }`}
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 text-[#18232F] hover:bg-slate-50 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{shareCopied ? 'Link Copied' : 'Share'}</span>
                </button>
                <a
                  href="#emi"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 text-[#18232F] hover:bg-slate-50"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>Calculate EMI</span>
                </a>
                {vehicle.sourceUrl && (
                  <a
                    href={vehicle.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 text-[#B51224] hover:bg-[#FFF9F0]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Original Listing</span>
                  </a>
                )}
              </div>
            </div>

            {/* Direct Enquiry / Request Callback Form */}
            <form
              id="enquiry"
              onSubmit={handleEnquiry}
              className="bg-[#FFF9F0] border border-[#D49A25]/35 rounded-2xl p-6 space-y-3.5 scroll-mt-24"
            >
              <div>
                <h2 className="font-display text-base font-bold text-[#18232F]">
                  Enquire About This Car / Request Callback
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Demo preview form · Confirm current availability and final showroom price.
                </p>
              </div>
              <div>
                <label htmlFor="ve-name" className="block text-xs font-medium text-[#18232F]">
                  Your Name *
                </label>
                <input
                  id="ve-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ve-phone" className="block text-xs font-medium text-[#18232F]">
                  Mobile Number *
                </label>
                <input
                  id="ve-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit number"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="ve-msg" className="block text-xs font-medium text-[#18232F]">
                  Question (Optional)
                </label>
                <input
                  id="ve-msg"
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Please confirm current availability and final price"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                <span>I consent to MT MOTORS contacting me regarding this vehicle.</span>
              </label>
              {enqError && <p className="text-xs text-[#B51224] font-medium">{enqError}</p>}
              {enqSuccess && (
                <div className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-[#15803D]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{enqSuccess}</span>
                </div>
              )}
              <button
                type="submit"
                disabled={enqSubmitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#18232F] hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                {enqSubmitting ? 'Sending...' : 'Request Availability Callback'}
              </button>
            </form>
          </div>
        </div>

        {/* Test Drive & EMI Calculator Section */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div id="test-drive" className="lg:col-span-6 scroll-mt-24">
            <TestDriveForm vehicle={vehicle} />
          </div>
          <div id="emi" className="lg:col-span-6 scroll-mt-24">
            <EmiCalculatorWidget
              defaultPrice={vehicle.askingPrice ?? 500000}
              vehicleId={vehicle.id}
              vehicleTitle={vehicle.title}
              compact
            />
          </div>
        </div>

        {/* Similar Vehicles Section */}
        {similarVehicles.length > 0 && (
          <section className="mt-14 pt-10 border-t border-slate-200">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#18232F]">
                  Similar Vehicles in Lucknow
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Related pre-owned cars from our current catalogue by body type, fuel, brand, or budget.
                </p>
              </div>
              <Link
                to="/inventory"
                className="text-sm font-semibold text-[#B51224] hover:underline whitespace-nowrap"
              >
                View All Cars
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {similarVehicles.map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Fullscreen Lightbox with Zoom & Keyboard Controls */}
      {lightboxOpen && hasRealPhotos && currentPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/92 flex flex-col justify-between p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen vehicle photo viewer"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setLightboxOpen(false);
              setZoomed(false);
            }
          }}
        >
          <div className="flex items-center justify-between gap-4 text-white">
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-bold truncate">
                {vehicle.title}
              </p>
              <p className="text-xs text-slate-300">
                Photo {activePhotoIdx + 1} of {photos.length}
                {accuracyLabel ? ` · ${accuracyLabel}` : ' · Original Source Listing Photo'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium cursor-pointer"
              >
                {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
                <span>{zoomed ? 'Reset Zoom' : 'Zoom'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxOpen(false);
                  setZoomed(false);
                }}
                aria-label="Close fullscreen gallery"
                className="h-9 w-9 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 flex items-center justify-center overflow-auto my-4">
            <img
              src={currentPhoto.url}
              alt={currentPhoto.alt}
              referrerPolicy="no-referrer"
              onClick={() => setZoomed((z) => !z)}
              className={`rounded-lg transition-transform duration-200 ${
                zoomed
                  ? 'scale-150 cursor-zoom-out max-h-[85vh] object-contain'
                  : 'max-h-[75vh] max-w-full object-contain cursor-zoom-in'
              }`}
            />
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo in fullscreen"
                  onClick={() => {
                    setActivePhotoIdx((i) => (i - 1 + photos.length) % photos.length);
                    setZoomed(false);
                  }}
                  className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  aria-label="Next photo in fullscreen"
                  onClick={() => {
                    setActivePhotoIdx((i) => (i + 1) % photos.length);
                    setZoomed(false);
                  }}
                  className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>

          {photos.length > 1 && (
            <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
              {photos.map((p, idx) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => {
                    setActivePhotoIdx(idx);
                    setZoomed(false);
                  }}
                  className={`h-14 w-20 shrink-0 rounded overflow-hidden border-2 cursor-pointer ${
                    idx === activePhotoIdx ? 'border-[#F4B321]' : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={p.url} alt={p.alt} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
