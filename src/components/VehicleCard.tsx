import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  Fuel,
  Gauge,
  GitCompareArrows,
  Heart,
  MapPin,
  Settings2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Vehicle } from '../types/domain';
import { formatINR, formatKilometres } from '../utils/domainLogic';
import { VehiclePhotoFrame } from './VehiclePhotoFrame';
import { VehicleQuickViewModal } from './VehicleQuickViewModal';

interface VehicleCardProps {
  vehicle: Vehicle;
}

function getAvailabilityCopy(status: Vehicle['availabilityStatus'], hi: boolean): {
  label: string;
  tone: string;
} {
  switch (status) {
    case 'available':
      return { label: hi ? 'शोरूम में उपलब्ध' : 'Confirmed Available', tone: 'text-[#15803D]' };
    case 'reserved':
      return { label: hi ? 'आरक्षित' : 'Reserved', tone: 'text-[#B45309]' };
    case 'sold':
      return { label: hi ? 'बिक चुका' : 'Sold Archive', tone: 'text-[#64748B]' };
    default:
      return {
        label: hi ? 'उपलब्धता शोरूम पुष्टि के अधीन' : 'Subject to Dealership Confirmation',
        tone: 'text-[#8F1020]',
      };
  }
}

export function VehicleCard({ vehicle }: VehicleCardProps) {
  const { language, savedVehicleIds, toggleSavedVehicle, compareVehicleIds, toggleCompareVehicle } =
    useApp();
  const navigate = useNavigate();
  const [quickViewOpen, setQuickViewOpen] = useState(false);

  const hi = language === 'hi';
  const isSaved = savedVehicleIds.includes(vehicle.id);
  const isCompared = compareVehicleIds.includes(vehicle.id);
  const avail = getAvailabilityCopy(vehicle.availabilityStatus, hi);
  const detailPath = `/cars/${vehicle.slug}`;

  const handleCardNavigation = () => {
    navigate(detailPath);
  };

  return (
    <>
      <article className="group flex flex-col bg-white border border-slate-200/90 rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:border-slate-300">
        {/* Top Photo Area (4:3) + Floating Interactive Controls */}
        <div className="relative">
          <Link to={detailPath} className="block focus:outline-none">
            <VehiclePhotoFrame vehicle={vehicle} aspectClass="aspect-[4/3]" />
          </Link>

          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleSavedVehicle(vehicle.id);
              }}
              aria-label={`${isSaved ? 'Remove saved' : 'Save'} ${vehicle.title}`}
              aria-pressed={isSaved}
              className={`h-8 w-8 rounded-full flex items-center justify-center shadow-sm backdrop-blur-sm transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-[#B51224] text-white'
                  : 'bg-white/90 text-[#18232F] hover:bg-white hover:text-[#B51224]'
              }`}
            >
              <Heart className={`h-4 w-4 ${isSaved ? 'fill-white' : ''}`} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleCompareVehicle(vehicle.id);
              }}
              aria-label={`${isCompared ? 'Remove from compare' : 'Compare'} ${vehicle.title}`}
              aria-pressed={isCompared}
              className={`h-8 w-8 rounded-full flex items-center justify-center shadow-sm backdrop-blur-sm transition-colors cursor-pointer ${
                isCompared
                  ? 'bg-[#18232F] text-white'
                  : 'bg-white/90 text-[#18232F] hover:bg-white'
              }`}
            >
              <GitCompareArrows className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setQuickViewOpen(true);
              }}
              aria-label={`Quick view ${vehicle.title}`}
              className="h-8 w-8 rounded-full bg-white/90 text-[#18232F] hover:bg-white hover:text-[#B51224] flex items-center justify-center shadow-sm backdrop-blur-sm transition-colors cursor-pointer"
            >
              <Eye className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Clickable Card Body */}
        <div
          onClick={handleCardNavigation}
          className="flex flex-1 flex-col p-4 sm:p-5 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
            <span className="truncate">
              {vehicle.manufacturingYear ?? 'Year N/A'} · {vehicle.brand} · {vehicle.bodyType}
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 truncate max-w-[130px]">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{vehicle.location || 'Aliganj, Lucknow'}</span>
            </span>
          </div>

          <Link
            to={detailPath}
            onClick={(e) => e.stopPropagation()}
            className="mt-1.5 font-display text-base sm:text-lg font-bold text-[#18232F] group-hover:text-[#B51224] transition-colors line-clamp-1"
          >
            {vehicle.brand} {vehicle.model}
            {vehicle.variant ? ` ${vehicle.variant}` : ''}
          </Link>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <p className="font-mono text-xl font-bold text-[#18232F] tabular-nums">
              {formatINR(vehicle.askingPrice, vehicle.priceOnRequest)}
            </p>
            {vehicle.askingPrice !== null && !vehicle.priceOnRequest && (
              <span className="text-[11px] text-[#64748B] shrink-0">
                {hi ? 'विज्ञापित मूल्य' : 'Advertised Price'}
              </span>
            )}
          </div>

          {/* Clean Icon Spec Row */}
          <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs text-[#64748B]">
            <div className="flex items-center gap-1.5 min-w-0">
              <Fuel className="h-3.5 w-3.5 text-[#B51224] shrink-0" />
              <span className="truncate text-[#18232F] font-medium">{vehicle.fuel}</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <Settings2 className="h-3.5 w-3.5 text-[#B51224] shrink-0" />
              <span className="truncate text-[#18232F] font-medium">{vehicle.transmission}</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <Gauge className="h-3.5 w-3.5 text-[#B51224] shrink-0" />
              <span className="truncate text-[#18232F] font-medium tabular-nums">
                {vehicle.kilometres !== null
                  ? formatKilometres(vehicle.kilometres)
                  : 'Not Confirmed'}
              </span>
            </div>
          </div>

          {/* Subtle Metadata & Honest Availability */}
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
            <span className={`font-medium truncate ${avail.tone}`}>{avail.label}</span>
            {vehicle.colour && (
              <span className="text-[#64748B] shrink-0">{vehicle.colour}</span>
            )}
          </div>

          {/* Action Footer */}
          <div
            className="mt-auto pt-4 flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <Link
              to={detailPath}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-[#18232F] hover:bg-[#B51224] rounded-lg transition-colors whitespace-nowrap"
            >
              <span>{hi ? 'विवरण देखें' : 'View Details'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to={`${detailPath}#enquiry`}
              className="inline-flex items-center justify-center py-2 px-3.5 text-xs font-semibold text-[#B51224] bg-[#FFF9F0] hover:bg-[#F4B321]/20 border border-[#D49A25]/40 rounded-lg transition-colors whitespace-nowrap"
            >
              {hi ? 'पूछताछ' : 'Enquire'}
            </Link>
          </div>
        </div>
      </article>

      <VehicleQuickViewModal
        vehicle={quickViewOpen ? vehicle : null}
        onClose={() => setQuickViewOpen(false)}
      />
    </>
  );
}
