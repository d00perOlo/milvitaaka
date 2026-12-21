import { useEffect, useState } from 'react';

interface UseActiveSectionOptions {
  /** Ordered top-to-bottom list of DOM element IDs to track on the active view. */
  sectionIds: readonly string[];
  /** Disable tracking when not on the home view. */
  enabled: boolean;
  /** Sticky header height + reading buffer in px (default 140px). */
  activationOffsetPx?: number;
}

/**
 * Computes which tracked section owns the current viewport reading line.
 * Pure helper exported for deterministic verification alongside the React hook.
 */
export function resolveActiveSectionFromPositions(
  sections: ReadonlyArray<{ id: string; top: number; bottom: number }>,
  viewportHeight: number,
  scrollY: number,
  scrollHeight: number,
  activationOffsetPx = 140
): string | null {
  if (sections.length === 0) return null;

  const probeY = Math.max(
    activationOffsetPx,
    Math.min(220, Math.round(viewportHeight * 0.28))
  );

  // If the user is still in the top Hero region above the first tracked section, keep none active.
  if (sections[0].top > probeY + 24 && scrollY < 160) {
    return null;
  }

  // If scrolled to the very bottom of the page, highlight the final reachable section.
  const isAtPageBottom =
    scrollHeight > viewportHeight && scrollY + viewportHeight >= scrollHeight - 36;
  if (isAtPageBottom) {
    return sections[sections.length - 1].id;
  }

  let currentId: string | null = null;
  for (const section of sections) {
    if (section.top <= probeY) {
      currentId = section.id;
    } else {
      break;
    }
  }

  // Fallback: if the first section hasn't crossed probeY yet, check if at least 40% is visible.
  if (!currentId && sections[0].top < viewportHeight * 0.62 && sections[0].bottom > probeY) {
    currentId = sections[0].id;
  }

  return currentId;
}

export function useActiveSection({
  sectionIds,
  enabled,
  activationOffsetPx = 140,
}: UseActiveSectionOptions): string | null {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || sectionIds.length === 0 || typeof window === 'undefined') {
      setActiveId(null);
      return;
    }

    let rafId: number | null = null;

    const measure = () => {
      rafId = null;
      const positions: { id: string; top: number; bottom: number }[] = [];

      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        positions.push({ id, top: rect.top, bottom: rect.bottom });
      }

      const nextActive = resolveActiveSectionFromPositions(
        positions,
        window.innerHeight,
        window.scrollY,
        document.documentElement.scrollHeight,
        activationOffsetPx
      );

      setActiveId((prev) => (prev === nextActive ? prev : nextActive));
    };

    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(measure);
    };

    // Initial measurement after home view mounts
    measure();
    const mountTimer = window.setTimeout(measure, 120);

    window.addEventListener('scroll', scheduleMeasure, { passive: true });
    window.addEventListener('resize', scheduleMeasure, { passive: true });

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(scheduleMeasure, {
            threshold: [0, 0.15, 0.5],
          })
        : null;

    if (observer) {
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      }
    }

    return () => {
      window.clearTimeout(mountTimer);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', scheduleMeasure);
      window.removeEventListener('resize', scheduleMeasure);
      observer?.disconnect();
    };
  }, [enabled, sectionIds, activationOffsetPx]);

  return activeId;
}
