import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  HeartHandshake,
  Pause,
  Play,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import type { HeroSlide } from '../types';
import {
  AUTO_ROTATE_MS,
  detectSwipeDirection,
  FALLBACK_SLIDES,
  getWrappedSlideIndex,
  shouldAutoPlay,
} from '../utils/carousel';
import { isSafeMediaUrl } from '../utils/format';
import { goToDonate } from '../utils/donateNav';

interface HeroCarouselProps {
  slides: HeroSlide[];
}

interface SlideMediaProps {
  src: string;
  alt: string;
  isFirst: boolean;
  isActive: boolean;
  position?: string;
}

const SlideMedia: React.FC<SlideMediaProps> = ({
  src,
  alt,
  isFirst,
  isActive,
  position = 'center',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || !isSafeMediaUrl(src) || failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-[#E8F0E9] text-[#525B56] px-6 text-center"
        role="img"
        aria-label={alt}
      >
        <HeartHandshake className="w-9 h-9 text-[#145C43]/70 mb-2" strokeWidth={1.5} />
        <span className="text-sm font-medium text-[#525B56] max-w-[32ch]">{alt}</span>
      </div>
    );
  }

  const posClass =
    position === 'top'
      ? 'object-top'
      : position === 'bottom'
      ? 'object-bottom'
      : 'object-center';

  const heroAssetMatch = src.match(/^\/assets\/hero\/(slide-\d+)-1280\.webp$/);
  const fetchPriorityAttr = isFirst ? ({ fetchPriority: 'high' } as Record<string, string>) : {};

  if (heroAssetMatch) {
    const baseName = heroAssetMatch[1];
    return (
      <picture className="block w-full h-full">
        <source
          type="image/webp"
          srcSet={`/assets/hero/${baseName}-768.webp 768w, /assets/hero/${baseName}-1280.webp 1280w`}
          sizes="(max-width: 1024px) 100vw, 58vw"
        />
        <img
          src={`/assets/hero/${baseName}.jpg`}
          alt={alt}
          width={1280}
          height={720}
          loading={isFirst || isActive ? 'eager' : 'lazy'}
          decoding={isFirst ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${posClass}`}
          {...fetchPriorityAttr}
        />
      </picture>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={1280}
      height={720}
      loading={isFirst || isActive ? 'eager' : 'lazy'}
      decoding={isFirst ? 'sync' : 'async'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${posClass}`}
      {...fetchPriorityAttr}
    />
  );
};

export const HeroCarousel: React.FC<HeroCarouselProps> = ({ slides }) => {
  const { navigate } = useRouter();
  const { lang, t } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [interactionTick, setInteractionTick] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [mountedIndices, setMountedIndices] = useState<Set<number>>(() => new Set([0, 1]));
  const [announcePolite, setAnnouncePolite] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const rawSlides = slides.length > 0 ? slides : FALLBACK_SLIDES;
  const displaySlides = rawSlides.map((slide) => {
    if (lang === 'hi') {
      const hiCopy = t.hero.localizedDefaults[slide.heading];
      if (hiCopy) {
        return {
          ...slide,
          heading: hiCopy.heading,
          description: hiCopy.description,
          primary_cta_label: hiCopy.primaryCta,
          secondary_cta_label: hiCopy.secondaryCta,
        };
      }
    }
    return slide;
  });

  const slideCount = displaySlides.length;
  const safeIndex = activeIndex < slideCount ? activeIndex : 0;
  const current = displaySlides[safeIndex];

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Preload active and adjacent (prev + next) slides so looping wraps instantaneously
  useEffect(() => {
    if (slideCount <= 1) return;
    const timer = window.setTimeout(() => {
      const nextIdx = getWrappedSlideIndex(safeIndex + 1, slideCount);
      const prevIdx = getWrappedSlideIndex(safeIndex - 1, slideCount);
      setMountedIndices((prev) => {
        if (prev.has(safeIndex) && prev.has(nextIdx) && prev.has(prevIdx)) return prev;
        const next = new Set(prev);
        next.add(safeIndex);
        next.add(nextIdx);
        next.add(prevIdx);
        return next;
      });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [safeIndex, slideCount]);

  // Single-timer automatic advance (4.5s) with clean reset after manual navigation & resume on unhover
  const autoPlayActive = shouldAutoPlay({
    slideCount,
    userPaused,
    isHovered,
    isFocusWithin,
    isTabHidden,
    prefersReducedMotion,
  });

  useEffect(() => {
    if (!autoPlayActive) return;
    const timer = window.setTimeout(() => {
      setAnnouncePolite(false);
      setActiveIndex((prev) => getWrappedSlideIndex(prev + 1, slideCount));
    }, AUTO_ROTATE_MS);
    return () => window.clearTimeout(timer);
  }, [autoPlayActive, safeIndex, slideCount, interactionTick]);

  const selectSlide = useCallback(
    (nextIndex: number) => {
      const normalized = getWrappedSlideIndex(nextIndex, slideCount);
      setMountedIndices((prev) => {
        if (prev.has(normalized)) return prev;
        const next = new Set(prev);
        next.add(normalized);
        return next;
      });
      setActiveIndex(normalized);
      setInteractionTick((tick) => tick + 1);
      setAnnouncePolite(true);
    },
    [slideCount]
  );

  const goPrev = useCallback(() => selectSlide(safeIndex - 1), [safeIndex, selectSlide]);
  const goNext = useCallback(() => selectSlide(safeIndex + 1), [safeIndex, selectSlide]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (slideCount <= 1) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (slideCount <= 1 || e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || slideCount <= 1 || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    const direction = detectSwipeDirection(dx, dy);
    if (direction === 'next') {
      goNext();
    } else if (direction === 'prev') {
      goPrev();
    }
  };

  const handleCtaNavigate = (url: string) => {
    const dest = (url || '/donate').trim();
    if (dest.startsWith('#')) {
      const el = document.getElementById(dest.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        return;
      }
    }
    if (dest.startsWith('/donate')) {
      goToDonate(navigate);
      return;
    }
    navigate(dest);
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t.hero.carouselLabel}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={(e) => {
        if (e.target instanceof Element && e.target.matches(':focus-visible')) {
          setIsFocusWithin(true);
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocusWithin(false);
        }
      }}
      className="bg-gradient-to-b from-white to-[#F4F8F5] border-b border-[#DCE6DF]"
    >
      <div className="container-site py-4 sm:py-9 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-7 lg:gap-10 items-center">
          {/* LEFT: Editorial Copy & Primary / Secondary Actions */}
          <div
            className="lg:col-span-5 order-2 lg:order-1 space-y-3 sm:space-y-4 lg:space-y-5"
            aria-live={announcePolite ? 'polite' : 'off'}
          >
            <p className="section-kicker">{t.sections.heroTagline}</p>
            <h1 className="font-display text-[1.55rem] sm:text-[2.1rem] lg:text-[2.65rem] font-semibold text-[#17241E] leading-[1.16] tracking-[-0.015em] headline-balance max-w-[20ch] lg:min-h-[2.35em]">
              {current.heading}
            </h1>
            <p className="text-[15px] sm:text-[1.0625rem] text-[#485951] leading-relaxed max-w-[46ch] lg:min-h-[3.3em]">
              {current.description}
            </p>
            <div className="grid grid-cols-1 sm:flex sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
              <a
                href="/donate"
                onClick={(e) => {
                  e.preventDefault();
                  handleCtaNavigate(current.primary_cta_url || '/donate');
                }}
                className="btn-primary !min-h-[48px] !px-6 text-base sm:text-sm"
              >
                <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{current.primary_cta_label || t.hero.primaryCta}</span>
              </a>
              <button
                type="button"
                onClick={() => handleCtaNavigate(current.secondary_cta_url || '/programs')}
                className="btn-secondary !min-h-[46px] !px-5 text-[15px] sm:text-sm"
              >
                <span>{current.secondary_cta_label || t.hero.secondaryCta}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-[#485951] pt-0.5">
              {t.sections.heroHeadline}
            </p>
          </div>

          {/* RIGHT: 16:9 Multi-Image Documentary Stage + Clean Non-Overlapping Controls */}
          <div className="lg:col-span-7 order-1 lg:order-2 space-y-2.5 sm:space-y-3">
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden border border-[#DCE6DF] bg-[#EAF3EC] shadow-sm touch-pan-y select-none"
            >
              {displaySlides.map((slide, idx) => {
                const isActive = idx === safeIndex;
                const shouldMount = idx === 0 || isActive || mountedIndices.has(idx);
                if (!shouldMount) return null;

                return (
                  <div
                    key={slide.id || idx}
                    aria-hidden={!isActive}
                    className={`absolute inset-0 w-full h-full transition-opacity duration-500 ease-in-out motion-reduce:transition-none ${
                      isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                    }`}
                  >
                    <SlideMedia
                      src={slide.image_url}
                      alt={slide.heading}
                      isFirst={idx === 0}
                      isActive={isActive}
                      position={slide.image_position}
                    />
                  </div>
                );
              })}

              {/* Subtle bottom gradient solely for slide index contrast */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/50 via-black/15 to-transparent z-20"
              />

              {/* Subtle Slide Counter inside lower-left edge */}
              {slideCount > 1 && (
                <div className="pointer-events-none absolute bottom-2.5 left-3 z-30 flex items-center gap-2 text-xs font-medium text-white/95">
                  <span className="font-mono tabular-nums tracking-wide">
                    {safeIndex + 1} / {slideCount}
                  </span>
                </div>
              )}

              {/* Desktop / Tablet Edge Arrows */}
              {slideCount > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label={t.hero.prevSlide}
                    className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/95 text-[#145C43] border border-[#DCE6DF] items-center justify-center shadow-sm hover:bg-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#145C43] cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label={t.hero.nextSlide}
                    className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/95 text-[#145C43] border border-[#DCE6DF] items-center justify-center shadow-sm hover:bg-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#145C43] cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {/* Control Strip: Indicators + Mobile Arrows + Pause/Resume */}
            {slideCount > 1 && (
              <div className="flex items-center justify-between gap-2">
                <div
                  className="flex items-center gap-1"
                  role="tablist"
                  aria-label={t.hero.carouselLabel}
                >
                  {displaySlides.map((slide, idx) => {
                    const isActive = idx === safeIndex;
                    return (
                      <button
                        key={slide.id || idx}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`${t.hero.goToSlide} ${idx + 1}: ${slide.heading}`}
                        onClick={() => selectSlide(idx)}
                        className="group min-w-[26px] min-h-[38px] sm:min-h-[44px] flex items-center justify-center px-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#145C43] rounded"
                      >
                        <span
                          className={`block h-2 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                            isActive
                              ? 'w-7 bg-[#145C43]'
                              : 'w-2.5 bg-[#C5D5CA] group-hover:bg-[#485951]'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label={t.hero.prevSlide}
                    className="sm:hidden w-10 h-10 rounded-xl bg-white border border-[#DCE6DF] text-[#145C43] flex items-center justify-center hover:bg-[#EAF3EC] transition-colors focus-visible:outline-2 focus-visible:outline-[#145C43] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label={t.hero.nextSlide}
                    className="sm:hidden w-10 h-10 rounded-xl bg-white border border-[#DCE6DF] text-[#145C43] flex items-center justify-center hover:bg-[#EAF3EC] transition-colors focus-visible:outline-2 focus-visible:outline-[#145C43] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {!prefersReducedMotion && (
                    <button
                      type="button"
                      onClick={() => setUserPaused((p) => !p)}
                      aria-pressed={userPaused}
                      aria-label={userPaused ? t.hero.resumeSlides : t.hero.pauseSlides}
                      title={userPaused ? t.hero.resumeSlides : t.hero.pauseSlides}
                      className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-white border border-[#DCE6DF] text-[#485951] hover:text-[#145C43] hover:bg-[#EAF3EC] flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-[#145C43] cursor-pointer"
                    >
                      {userPaused ? (
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
