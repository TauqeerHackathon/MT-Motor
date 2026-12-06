import { useState } from 'react';
import { Camera } from 'lucide-react';
import type { Vehicle, VehicleImageType } from '../types/domain';

interface VehiclePhotoFrameProps {
  vehicle: Pick<
    Vehicle,
    | 'title'
    | 'brand'
    | 'model'
    | 'manufacturingYear'
    | 'bodyType'
    | 'coverImageUrl'
    | 'mediaPermission'
    | 'imageType'
    | 'media'
    | 'stockId'
  >;
  imageUrlOverride?: string | null;
  aspectClass?: string;
  showCount?: boolean;
  showAccuracyLabel?: boolean;
}

export function getImageTypeLabel(imageType: VehicleImageType | undefined): string | null {
  switch (imageType) {
    case 'licensedRepresentative':
      return 'Representative Image';
    case 'generatedRepresentative':
      return 'AI-generated representative image · Actual vehicle photography pending';
    default:
      return null;
  }
}

/**
 * 4-Tier Vehicle Image Priority Frame:
 * 1. Original listing photo (local verified OLX / CarWale asset)
 * 2. Licensed representative photo (clearly labelled)
 * 3. AI-generated representative image (clearly labelled, never disguised as actual unit photo)
 * 4. Clean automotive silhouette placeholder (NEVER displays the MT Motors logo as the vehicle photo)
 */
export function VehiclePhotoFrame({
  vehicle,
  imageUrlOverride,
  aspectClass = 'aspect-[4/3]',
  showCount = true,
  showAccuracyLabel = true,
}: VehiclePhotoFrameProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const src = imageUrlOverride ?? vehicle.coverImageUrl ?? vehicle.media?.[0]?.url ?? null;
  const effectiveType: VehicleImageType =
    !src || imgFailed ? 'placeholder' : vehicle.imageType || 'placeholder';
  const accuracyLabel = showAccuracyLabel ? getImageTypeLabel(effectiveType) : null;
  const photoCount = vehicle.media?.length || (src ? 1 : 0);

  if (src && !imgFailed && effectiveType !== 'placeholder') {
    return (
      <div className={`relative w-full ${aspectClass} overflow-hidden bg-[#F1F3F6]`}>
        {!loaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-slate-100 via-slate-200/70 to-slate-100 animate-pulse"
          />
        )}
        <img
          src={src}
          alt={vehicle.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Measured bottom scrim when an accuracy label or photo count sits over imagery */}
        {(accuracyLabel || (showCount && photoCount > 0)) && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3 pt-7 pb-2.5 flex items-end justify-between gap-2">
            <div className="min-w-0">
              {accuracyLabel && (
                <p className="text-[11px] font-medium text-white/95 leading-snug line-clamp-2">
                  {accuracyLabel}
                </p>
              )}
            </div>
            {showCount && photoCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono font-medium text-white/95 tabular-nums shrink-0">
                <Camera className="h-3.5 w-3.5" />
                <span>{photoCount}</span>
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  // Priority 4: Clean automotive silhouette placeholder (never company logo)
  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden bg-[#F7F8FA] flex flex-col items-center justify-center p-5 text-center border-b border-slate-200/80`}
    >
      <img
        src="/images/placeholders/car-silhouette.svg"
        alt={`${vehicle.brand} ${vehicle.model} automotive silhouette placeholder`}
        referrerPolicy="no-referrer"
        className="w-4/5 max-w-[240px] h-auto object-contain opacity-90"
      />
      <p className="mt-2 font-display text-sm font-semibold text-[#18232F] truncate max-w-full">
        {vehicle.brand} {vehicle.model}
      </p>
      <p className="mt-0.5 text-[11px] text-[#64748B]">
        Vehicle photograph pending dealership upload
      </p>
    </div>
  );
}
