import React, { useEffect, useState } from 'react';
import { HeartHandshake } from 'lucide-react';
import { isSafeMediaUrl } from '../utils/format';

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'eager' | 'lazy';
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  loading = 'lazy',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || !isSafeMediaUrl(src) || failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-[#EBE6DF] text-[#57534E] px-4 text-center"
        role="img"
        aria-label={alt}
      >
        <HeartHandshake className="w-7 h-7 text-[#063582]/70 mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium text-[#57534E] line-clamp-2 max-w-[20ch]">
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
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      {...fetchPriorityAttr}
    />
  );
};
