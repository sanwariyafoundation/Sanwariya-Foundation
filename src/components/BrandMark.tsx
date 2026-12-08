import React from 'react';
import { BRAND_ASSETS } from '../config/branding';
import { isSafeMediaUrl } from '../utils/format';

interface BrandMarkProps {
  logoUrl?: string;
  orgName?: string;
  variant?: 'emblem' | 'full';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const EMBLEM_SIZES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-11 w-11',
  xl: 'h-14 w-14',
};

const FULL_SIZES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'h-10 w-auto max-w-[130px]',
  md: 'h-14 w-auto max-w-[175px]',
  lg: 'h-20 w-auto max-w-[230px]',
  xl: 'h-24 sm:h-28 w-auto max-w-[260px]',
};

export const BrandMark: React.FC<BrandMarkProps> = ({
  logoUrl,
  orgName = 'Sanwariya Foundation',
  variant = 'emblem',
  size = 'md',
  className = '',
}) => {
  const hasCustomOverride = Boolean(logoUrl && isSafeMediaUrl(logoUrl));
  const resolvedSrc = hasCustomOverride
    ? logoUrl!
    : variant === 'full'
    ? BRAND_ASSETS.fullLogo
    : BRAND_ASSETS.emblem;

  const sizeClass = variant === 'full' ? FULL_SIZES[size] : EMBLEM_SIZES[size];
  const webpSrc = !hasCustomOverride
    ? variant === 'full'
      ? BRAND_ASSETS.fullLogoWebp
      : BRAND_ASSETS.emblemWebp
    : null;

  if (webpSrc) {
    return (
      <picture className="inline-flex shrink-0">
        <source type="image/webp" srcSet={webpSrc} />
        <img
          src={resolvedSrc}
          alt={`${orgName} official logo`}
          width={variant === 'full' ? 230 : 44}
          height={variant === 'full' ? 80 : 44}
          referrerPolicy="no-referrer"
          draggable={false}
          decoding="async"
          className={`${sizeClass} object-contain shrink-0 select-none ${className}`}
        />
      </picture>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={`${orgName} official logo`}
      referrerPolicy="no-referrer"
      draggable={false}
      decoding="async"
      className={`${sizeClass} object-contain shrink-0 select-none ${className}`}
    />
  );
};
