import React, { useEffect, useRef, useState } from 'react';

interface RevealSectionProps {
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article';
}

/**
 * Lightweight, compositor-only scroll reveal that guarantees immediate DOM access
 * and respects prefers-reduced-motion as well as rapid mobile scrolling.
 */
export const RevealSection: React.FC<RevealSectionProps> = ({
  children,
  className = '',
  as: Tag = 'div',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
    if (!window.IntersectionObserver) return true;
    return false;
  });

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el || typeof window === 'undefined' || !window.IntersectionObserver) {
      setVisible(true);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.95) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.04, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(el);
    // Safety fallback so content is never hidden on slow/throttled devices
    const safetyTimer = window.setTimeout(() => setVisible(true), 900);

    return () => {
      observer.disconnect();
      window.clearTimeout(safetyTimer);
    };
  }, [visible]);

  return (
    <Tag ref={ref} data-visible={visible ? 'true' : 'false'} className={`reveal-block ${className}`}>
      {children}
    </Tag>
  );
};
