import React from 'react';
import { COUNTER_LOGO_URL } from '../utils/storeConfig';

interface BrandLogoProps {
  alt: string;
  sizeClass?: string;
  radiusClass?: string;
  borderClass?: string;
  className?: string;
}

/**
 * Tightly framed Counter brand mark: crops the wide dark outer padding of the
 * source logo image so the "C" emblem and "COUNTER" wordmark render larger and
 * sharper with minimal border margin.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  alt,
  sizeClass = 'w-10 h-10',
  radiusClass = 'rounded-lg',
  borderClass = 'border border-neutral-200/80',
  className = ''
}) => {
  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden bg-neutral-950 shrink-0 ${sizeClass} ${radiusClass} ${borderClass} ${className}`}
    >
      <img
        src={COUNTER_LOGO_URL}
        alt={alt}
        className="w-full h-full object-cover object-center scale-[1.42] select-none pointer-events-none"
      />
    </span>
  );
};
