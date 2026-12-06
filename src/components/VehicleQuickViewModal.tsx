import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Fuel,
  Gauge,
  GitCompareArrows,
  Heart,
  MapPin,
  Settings2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Vehicle } from '../types/domain';
import { formatINR, formatKilometres } from '../utils/domainLogic';
import { getImageTypeLabel } from './VehiclePhotoFrame';

interface VehicleQuickViewModalProps {
  vehicle: Vehicle | null;
  onClose: () => void;
}

export function VehicleQuickViewModal({ vehicle, onClose }: VehicleQuickViewModalProps) {
  const { savedVehicleIds, toggleSavedVehicle, compareVehicleIds, toggleCompareVehicle } = useApp();
  const [photoIdx, setPhotoIdx] = useState(0);

  useEffect(() => {
    setPhotoIdx(0);
  }, [vehicle?.id]);

  useEffect(() => {
    if (!vehicle) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [vehicle, onClose]);

  if (!vehicle) return null;

  const photos =
    vehicle.media.length > 0
      ? vehicle.media.map((m) => m.url)
      : vehicle.coverImageUrl
      ? [vehicle.coverImageUrl]
      : [];
  const activePhoto = photos[photoIdx] || '/images/placeholders/car-silhouette.svg';
  const accuracyLabel = getImageTypeLabel(vehicle.imageType);
  const isSaved = savedVehicleIds.includes(vehicle.id);
  const isCompared = compareVehicleIds.includes(vehicle.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-100">
          <div className="min-w-0">
            <p className="text-xs text-[#64748B]">
              {vehicle.brand} · {vehicle.bodyType} · Stock {vehicle.stockId}
            </p>
            <h2
              id="quick-view-title"
              className="font-display text-lg sm:text-xl font-bold text-[#18232F] truncate"
            >
              {vehicle.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick View"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 text-[#64748B] hover:text-[#18232F] hover:bg-slate-50 shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-5 sm:p-6">
          {/* Left Photo */}
          <div className="md:col-span-6 space-y-2.5">
            <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#F7F8FA] border border-slate-200/80">
              <img
                src={activePhoto}
                alt={vehicle.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src =
                    '/images/placeholders/car-silhouette.svg';
                }}
                className="h-full w-full object-cover"
              />
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-white/90 text-[#18232F] flex items-center justify-center shadow hover:bg-white cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-white/90 text-[#18232F] flex items-center justify-center shadow hover:bg-white cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="absolute right-2.5 bottom-2.5 bg-black/70 text-white font-mono text-[11px] px-2 py-0.5 rounded tabular-nums">
                    {photoIdx + 1} / {photos.length}
                  </span>
                </>
              )}
            </div>
            {accuracyLabel && (
              <p className="text-[11px] font-medium text-[#8F1020]">{accuracyLabel}</p>
            )}
          </div>

          {/* Right Summary */}
          <div className="md:col-span-6 flex flex-col">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl font-bold text-[#18232F] tabular-nums">
                {formatINR(vehicle.askingPrice, vehicle.priceOnRequest)}
              </p>
              <span className="text-xs text-[#64748B]">
                {vehicle.manufacturingYear ?? 'Year Not Confirmed'}
              </span>
            </div>

            <p className="mt-1.5 text-xs font-medium text-[#8F1020]">
              {vehicle.availabilityStatus === 'available'
                ? 'Confirmed Available at Aliganj Showroom'
                : 'Availability Subject to Dealership Confirmation'}
            </p>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs border-y border-slate-100 py-4">
              <div className="flex items-center gap-2 text-[#18232F]">
                <Fuel className="h-4 w-4 text-[#B51224] shrink-0" />
                <div>
                  <dt className="text-[#64748B]">Fuel</dt>
                  <dd className="font-semibold">{vehicle.fuel}</dd>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[#18232F]">
                <Settings2 className="h-4 w-4 text-[#B51224] shrink-0" />
                <div>
                  <dt className="text-[#64748B]">Transmission</dt>
                  <dd className="font-semibold">{vehicle.transmission}</dd>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[#18232F]">
                <Gauge className="h-4 w-4 text-[#B51224] shrink-0" />
                <div>
                  <dt className="text-[#64748B]">Kilometres</dt>
                  <dd className="font-semibold tabular-nums">
                    {vehicle.kilometres !== null
                      ? formatKilometres(vehicle.kilometres)
                      : 'Not Confirmed'}
                  </dd>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[#18232F]">
                <MapPin className="h-4 w-4 text-[#B51224] shrink-0" />
                <div>
                  <dt className="text-[#64748B]">Location</dt>
                  <dd className="font-semibold truncate">
                    {vehicle.location || 'Aliganj, Lucknow'}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-3 text-xs text-[#64748B] space-y-1">
              <p>
                Colour:{' '}
                <span className="font-medium text-[#18232F]">
                  {vehicle.colour || 'Not Confirmed'}
                </span>{' '}
                · Ownership:{' '}
                <span className="font-medium text-[#18232F]">
                  {vehicle.ownershipCount || 'Not Confirmed'}
                </span>
              </p>
              <p>
                Source: <span className="font-medium text-[#18232F]">{vehicle.sourcePlatform}</span>
              </p>
            </div>

            <div className="mt-auto pt-5 space-y-2.5">
              <Link
                to={`/cars/${vehicle.slug}`}
                onClick={onClose}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg transition-colors"
              >
                <span>View Full Details</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => toggleSavedVehicle(vehicle.id)}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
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
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                    isCompared
                      ? 'bg-[#18232F] border-[#18232F] text-white'
                      : 'border-slate-200 text-[#18232F] hover:bg-slate-50'
                  }`}
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
