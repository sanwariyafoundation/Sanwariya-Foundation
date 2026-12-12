import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import type { ImpactMetric } from '../types';

function AnimatedCounter({ valueText }: { valueText: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const match = valueText.match(/^([^\d]*)([\d,]+)(.*)$/);
  const [display, setDisplay] = useState(valueText);
  const animatedOnce = useRef(false);

  useEffect(() => {
    if (!match || animatedOnce.current) return;
    if (typeof window === 'undefined' || !window.IntersectionObserver) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(valueText);
      return;
    }

    const prefix = match[1] || '';
    const targetNum = Number((match[2] || '0').replace(/,/g, ''));
    const suffix = match[3] || '';
    if (!Number.isFinite(targetNum) || targetNum <= 0) return;

    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || animatedOnce.current) return;
        animatedOnce.current = true;
        const duration = 900;
        const start = performance.now();

        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          const current = Math.round(targetNum * eased);
          setDisplay(`${prefix}${current.toLocaleString('en-IN')}${suffix}`);
          if (t < 1) requestAnimationFrame(tick);
          else setDisplay(valueText);
        };
        requestAnimationFrame(tick);
        observer.disconnect();
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [valueText, match]);

  return <span ref={ref}>{display}</span>;
}

export const ImpactStatsBand: React.FC<{ metrics: ImpactMetric[] }> = ({ metrics }) => {
  const { t } = useLanguage();
  if (!metrics || metrics.length === 0) return null;

  return (
    <section
      aria-label={t.sections.impactHeading}
      className="section-pad bg-[#145C43] text-white border-b border-[#0F4733]"
    >
      <div className="container-site space-y-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D6A84F]">
              {t.sections.impactKicker}
            </p>
            <h2 className="font-display text-2xl sm:text-[1.95rem] font-semibold text-white leading-[1.2] headline-balance">
              {t.sections.impactHeading}
            </h2>
            <p className="text-sm sm:text-base text-[#E8F0E9]/90 leading-relaxed">
              {t.sections.impactSubtext}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {metrics.slice(0, 4).map((metric) => {
            const isVerified = metric.is_verified === 1 && metric.value_text.trim() !== '';
            return (
              <div
                key={metric.id}
                className="bg-white/10 border border-white/18 rounded-2xl p-4 sm:p-5 flex flex-col justify-between"
              >
                <p className="font-mono text-2xl sm:text-[2rem] font-semibold text-[#F0C869] tabular-nums leading-none">
                  {isVerified ? <AnimatedCounter valueText={metric.value_text} /> : '—'}
                </p>
                <div className="mt-2.5 sm:mt-3 space-y-1">
                  <p className="text-xs sm:text-base font-semibold text-white leading-snug">
                    {metric.label}
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#EBF5EE]/85 leading-relaxed">
                    {isVerified
                      ? metric.unit_note || 'Verified foundation record'
                      : metric.unit_note || t.sections.pendingBadge}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
