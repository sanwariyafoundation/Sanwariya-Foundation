import React, { useEffect, useState } from 'react';
import { HeartHandshake } from 'lucide-react';
import { isSafeMediaUrl } from '../utils/format';

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'eager' | 'lazy';
  width?: number;
  height?: number;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  loading = 'lazy',
  width = 1200,
  height = 750,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || !isSafeMediaUrl(src) || failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-[#EAF3EC] text-[#485951] px-4 text-center"
        role="img"
        aria-label={alt}
      >
        <HeartHandshake className="w-7 h-7 text-[#145C43]/70 mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium text-[#485951] line-clamp-2 max-w-[20ch]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  const localImageMatch = src.match(/^(\/src\/assets\/images\/.+)\.(jpe?g)$/i);
  const fetchPriorityAttr =
    loading === 'eager' ? ({ fetchPriority: 'high' } as Record<string, string>) : {};

  if (localImageMatch) {
    const webpSrc = `${localImageMatch[1]}.webp`;
    return (
      <picture className="block w-full h-full">
        <source type="image/webp" srcSet={webpSrc} />
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={className}
          {...fetchPriorityAttr}
        />
      </picture>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      {...fetchPriorityAttr}
    />
  );
};
