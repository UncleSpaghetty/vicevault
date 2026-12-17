import { useEffect, useMemo, useState } from 'react';
import type { CustomImage, Vehicle } from '../../types/models';
import { Icon } from '../ui/Icon';

function categoryIcon(category: string): string {
  const value = category.toLowerCase();
  if (value.includes('motor') || value.includes('bike')) return 'motorcycle';
  if (value.includes('bicycle')) return 'bicycle';
  if (value.includes('boat') || value.includes('water')) return 'boat';
  if (value.includes('air') || value.includes('plane') || value.includes('helicopter'))
    return 'airplane-tilt';
  if (value.includes('truck') || value.includes('industrial')) return 'truck';
  if (value.includes('train')) return 'train';
  return 'car-profile';
}

export function VehicleImage({
  vehicle,
  fallbackName,
  fallbackCategory,
  customImage,
  unavailableText = 'image unavailable',
  previewUnavailableText = 'Preview unavailable',
  eager = false,
  className = '',
}: {
  vehicle?: Vehicle;
  fallbackName?: string;
  fallbackCategory?: string;
  customImage?: CustomImage;
  unavailableText?: string;
  previewUnavailableText?: string;
  eager?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const customUrl = useMemo(() => {
    if (!customImage) return undefined;
    const blob =
      customImage.blob instanceof Blob
        ? customImage.blob
        : new Blob([customImage.blob], { type: customImage.mimeType });
    return URL.createObjectURL(blob);
  }, [customImage]);
  useEffect(() => {
    if (!customUrl) return;
    return () => URL.revokeObjectURL(customUrl);
  }, [customUrl]);
  const source = customUrl ?? vehicle?.image;
  const name = vehicle?.name ?? fallbackName ?? 'Vehicle';
  const category = vehicle?.category ?? fallbackCategory ?? 'Vehicle';
  return (
    <div className={`vehicle-image ${className}`.trim()}>
      {source && !failed ? (
        <img
          src={source}
          alt={name}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <div
          className="vehicle-image__fallback"
          role="img"
          aria-label={`${name} ${unavailableText}`}
        >
          <Icon name={categoryIcon(category)} />
          <span>{previewUnavailableText}</span>
        </div>
      )}
    </div>
  );
}
