import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { HERO_SLIDES } from '../data/rations';

interface HeroSlideshowProps {
  onSelectProduct: (slug: string) => void;
  onScrollToSection: (sectionId: string) => void;
}

export function HeroSlideshow({
  onSelectProduct,
  onScrollToSection,
}: HeroSlideshowProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [leavingIndex, setLeavingIndex] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [mountedIndices, setMountedIndices] = useState<Set<number>>(() => new Set([0]));
  const [decodedSlides, setDecodedSlides] = useState<Record<string, boolean>>({});
  const prefersReducedMotion = useReducedMotion();
  const activeIndexRef = useRef(0);
  const leaveTimeoutRef = useRef<number | null>(null);

  const transitionToSlide = useCallback((nextIndexOrUpdater: number | ((prev: number) => number)) => {
    const prevIdx = activeIndexRef.current;
    const resolvedNext =
      typeof nextIndexOrUpdater === 'function'
        ? nextIndexOrUpdater(prevIdx)
        : nextIndexOrUpdater;
    const normalizedNext =
      ((resolvedNext % HERO_SLIDES.length) + HERO_SLIDES.length) % HERO_SLIDES.length;

    if (normalizedNext === prevIdx) return;

    activeIndexRef.current = normalizedNext;
    setLeavingIndex(prevIdx);
    setActiveIndex(normalizedNext);
    setMountedIndices((prev) => {
      if (prev.has(normalizedNext)) return prev;
      const next = new Set(prev);
      next.add(normalizedNext);
      return next;
    });

    if (leaveTimeoutRef.current !== null) {
      window.clearTimeout(leaveTimeoutRef.current);
    }
    leaveTimeoutRef.current = window.setTimeout(() => {
      setLeavingIndex(null);
      leaveTimeoutRef.current = null;
    }, 760);
  }, []);

  useEffect(() => {
    return () => {
      if (leaveTimeoutRef.current !== null) {
        window.clearTimeout(leaveTimeoutRef.current);
      }
    };
  }, []);

  // Mount & decode adjacent slides during idle time so slide 0 LCP is unblocked
  // while the rendered <picture> picks the exact WebP/srcSet candidate without duplicate fetches.
  useEffect(() => {
    const nextIdx = (activeIndex + 1) % HERO_SLIDES.length;
    const prevIdx = (activeIndex - 1 + HERO_SLIDES.length) % HERO_SLIDES.length;
    const candidates = [nextIdx, prevIdx];

    const mountAdjacentSlides = () => {
      setMountedIndices((prev) => {
        if (candidates.every((idx) => prev.has(idx))) return prev;
        const next = new Set(prev);
        for (const idx of candidates) next.add(idx);
        return next;
      });
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(mountAdjacentSlides, { timeout: 1200 });
      return () => win.cancelIdleCallback?.(idleId);
    }

    const timerId = window.setTimeout(mountAdjacentSlides, 350);
    return () => window.clearTimeout(timerId);
  }, [activeIndex]);

  const warmAllSlides = useCallback(() => {
    setMountedIndices((prev) => {
      if (prev.size === HERO_SLIDES.length) return prev;
      return new Set(HERO_SLIDES.map((_, idx) => idx));
    });
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      transitionToSlide((prev) => prev + 1);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, transitionToSlide]);

  const activeSlide = HERO_SLIDES[activeIndex];

  const handlePrev = () => {
    warmAllSlides();
    transitionToSlide((prev) => prev - 1);
  };

  const handleNext = () => {
    warmAllSlides();
    transitionToSlide((prev) => prev + 1);
  };

  const handleCta = () => {
    if (activeSlide.ctaTarget.type === 'product') {
      onSelectProduct(activeSlide.ctaTarget.slug);
    } else {
      onScrollToSection(activeSlide.ctaTarget.id);
    }
  };

  const handleImageDecoded = (slideId: string, imgEl: HTMLImageElement) => {
    const markDecoded = () => {
      setDecodedSlides((prev) => (prev[slideId] ? prev : { ...prev, [slideId]: true }));
    };

    if (typeof imgEl.decode === 'function') {
      imgEl.decode().then(markDecoded).catch(markDecoded);
    } else {
      markDecoded();
    }
  };

  return (
    <section
      aria-label="MILVITA — Kampania produktowa"
      aria-roledescription="carousel"
      className="relative w-full min-h-[650px] sm:min-h-0 sm:h-[660px] lg:h-[clamp(560px,82svh,860px)] overflow-hidden bg-[#171816] [contain:layout_paint]"
    >
      {/* Background slides — single photographic composition adapted between portrait (mobile) and landscape (desktop) */}
      {HERO_SLIDES.map((slide, idx) => {
        const isCurrent = idx === activeIndex;
        const isLeaving = idx === leavingIndex;
        const shouldRenderImg = mountedIndices.has(idx) || isCurrent || isLeaving;
        const isLoaded = idx === 0 || Boolean(decodedSlides[slide.id]);
        const shouldAnimateZoom = (isCurrent || isLeaving) && !prefersReducedMotion;

        return (
          <div
            key={slide.id}
            aria-hidden={!isCurrent}
            className={`absolute inset-x-0 top-0 h-[58%] sm:inset-0 sm:h-full transition-opacity duration-700 ease-out pointer-events-none ${
              isCurrent ? 'opacity-100 z-[1]' : isLeaving ? 'opacity-0 z-0' : 'opacity-0 -z-10'
            }`}
          >
            {shouldRenderImg && (
              <picture className="block h-full w-full">
                <source
                  type="image/webp"
                  srcSet={slide.webpSrcSet}
                  sizes={slide.sizes}
                />
                <img
                  src={slide.image}
                  srcSet={slide.srcSet}
                  sizes={slide.sizes}
                  alt={slide.alt}
                  width={slide.width}
                  height={slide.height}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  fetchPriority={idx === 0 ? 'high' : 'low'}
                  referrerPolicy="no-referrer"
                  onLoad={(e) => handleImageDecoded(slide.id, e.currentTarget)}
                  className={`h-full w-full object-cover origin-[78%_45%] transition-opacity duration-500 ${
                    slide.mobileObjectPosition
                  } ${isLoaded ? 'opacity-100' : 'opacity-0'} ${
                    shouldAnimateZoom ? `animate-hero-zoom ${isPaused ? 'paused' : ''}` : ''
                  }`}
                />
              </picture>
            )}
          </div>
        );
      })}

      {/* Unified contrast & transition scrim: seamless bottom melt on mobile, left-to-right readability on desktop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#171816] from-[42%] via-[#171816]/38 via-[54%] to-[#171816]/20 sm:hidden"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute inset-0 z-10 bg-gradient-to-r from-[#171816]/88 via-[#171816]/52 to-[#171816]/18"
      />

      {/* Slide 2 (CORE 24H): gentle extra scrim behind misty forest text zone without dimming the right-side pouch */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-700 ease-out bg-gradient-to-t from-[#171816]/35 via-[#171816]/20 to-transparent sm:bg-gradient-to-r sm:from-[#171816]/42 sm:via-[#171816]/26 sm:to-transparent ${
          activeIndex === 1 ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Top 3 full-width progress indicators */}
      <div
        onPointerEnter={warmAllSlides}
        onFocus={warmAllSlides}
        className="absolute top-4 left-4 right-4 sm:left-6 sm:right-6 z-20 mx-auto max-w-6xl"
      >
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {HERO_SLIDES.map((slide, idx) => {
            const isPast = idx < activeIndex;
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => transitionToSlide(idx)}
                aria-label={`Slajd ${idx + 1}: ${slide.lineLabel}`}
                className="py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F1EEE5]"
              >
                <div className="h-[2px] w-full overflow-hidden bg-[#F1EEE5]/30">
                  {isPast && <div className="h-full w-full bg-[#F1EEE5]" />}
                  {isActive && (
                    <div
                      key={`prog-${activeIndex}`}
                      className={`h-full w-full animate-story-progress ${isPaused ? 'paused' : ''}`}
                      style={{ backgroundColor: slide.accentColor }}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Foreground Editorial Content Lockup — bottom-anchored on mobile below product, left-anchored on desktop */}
      <div className="relative z-20 mx-auto flex h-full min-h-[650px] sm:min-h-0 max-w-6xl flex-col justify-end px-5 pt-16 pb-20 sm:justify-center sm:px-6 sm:pt-0 sm:pb-0">
        <div className="max-w-lg lg:max-w-xl min-h-[224px] sm:min-h-[256px] flex flex-col justify-end sm:justify-center">
          <div className="flex items-center gap-3">
            <span
              className="inline-block h-[3px] w-8 shrink-0"
              style={{ backgroundColor: activeSlide.accentColor }}
              aria-hidden="true"
            />
            <span className="type-kicker text-[#F1EEE5]/90">
              {activeSlide.lineLabel}
            </span>
          </div>

          <h1 className="type-display-hero mt-3 sm:mt-4 min-h-[2.08em] text-[#FFFFFF]">
            {activeSlide.title}
          </h1>

          <p className="type-prose-dark mt-3 sm:mt-4 min-h-[3.2em] sm:min-h-[3.35em] text-sm sm:text-base text-[#F1EEE5]/88">
            {activeSlide.subtitle}
          </p>

          <div className="mt-5 sm:mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCta}
              className="min-h-[46px] px-5 sm:px-7 py-3 bg-[#F1EEE5] text-[#171816] text-xs font-semibold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-center transition-colors hover:bg-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F1EEE5] whitespace-normal sm:whitespace-nowrap shrink-0"
            >
              {activeSlide.ctaLabel}
            </button>

            <div
              onPointerEnter={warmAllSlides}
              onFocus={warmAllSlides}
              className="flex items-center gap-1.5"
            >
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Poprzedni slajd"
                className="flex h-[46px] w-[46px] items-center justify-center border border-[#F1EEE5]/35 bg-[#171816]/40 text-[#F1EEE5] backdrop-blur-sm transition-colors hover:border-[#F1EEE5] hover:bg-[#171816]/70"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Następny slajd"
                className="flex h-[46px] w-[46px] items-center justify-center border border-[#F1EEE5]/35 bg-[#171816]/40 text-[#F1EEE5] backdrop-blur-sm transition-colors hover:border-[#F1EEE5] hover:bg-[#171816]/70"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Balanced Status Bar: Line label + Pause toggle + Slide Counter */}
      <div className="absolute bottom-4 left-5 right-5 sm:left-6 sm:right-6 z-20 mx-auto flex max-w-6xl items-center justify-between gap-4 border-t border-[#F1EEE5]/15 pt-2.5 text-[11px] text-[#F1EEE5]/80">
        <span className="type-mono-spec uppercase tracking-[0.12em] truncate">
          DROP 001 · {activeSlide.lineLabel}
        </span>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            aria-label={
              isPaused
                ? 'Wznów automatyczną zmianę slajdów'
                : 'Zatrzymaj automatyczną zmianę slajdów'
            }
            className="inline-flex min-h-[28px] items-center gap-1.5 border border-[#F1EEE5]/30 bg-[#171816]/55 px-2.5 py-0.5 text-[10px] font-medium tracking-[0.08em] uppercase text-[#F1EEE5] backdrop-blur-sm transition-colors hover:border-[#F1EEE5] whitespace-nowrap shrink-0"
          >
            {isPaused ? <Play className="h-2.5 w-2.5" /> : <Pause className="h-2.5 w-2.5" />}
            <span>{isPaused ? 'Wznów' : 'Zatrzymaj'}</span>
          </button>

          <span className="tabular-nums font-medium text-[#F1EEE5] whitespace-nowrap shrink-0">
            0{activeIndex + 1} / 0{HERO_SLIDES.length}
          </span>
        </div>
      </div>
    </section>
  );
}
