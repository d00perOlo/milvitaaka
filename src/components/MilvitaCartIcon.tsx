import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface MilvitaCartIconProps {
  count?: number;
  className?: string;
  /** True when rendered inside the primary inverted button (dark bg in Day, light bg in Blackout) */
  inverted?: boolean;
  /** Trigger micro-bounce animation when count increases */
  animateOnChange?: boolean;
}

export function MilvitaCartIcon({
  count = 0,
  className = 'h-[18px] w-[18px]',
  inverted = false,
  animateOnChange = true,
}: MilvitaCartIconProps) {
  const prefersReducedMotion = useReducedMotion();
  const prevCountRef = useRef(count);
  const [pulseKey, setPulseKey] = useState(0);

  useEffect(() => {
    if (animateOnChange && count > prevCountRef.current) {
      setPulseKey((k) => k + 1);
    }
    prevCountRef.current = count;
  }, [count, animateOnChange]);

  const activeSlots = Math.min(3, Math.max(0, count));
  const accentFillClass = inverted
    ? 'fill-[#14B8A6] dark:fill-[#0F766E]'
    : 'fill-[#0F766E] dark:fill-[#14B8A6]';

  return (
    <motion.svg
      key={pulseKey}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      initial={
        !prefersReducedMotion && pulseKey > 0 ? { scale: 0.85, y: 1.5 } : false
      }
      animate={{ scale: 1, y: 0 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.24, ease: [0.16, 1, 0.3, 1] }
      }
      className={`shrink-0 overflow-visible ${className}`}
    >
      {/* Angular Webbing Carry Handle — lifts subtly on parent button hover */}
      <path
        d="M8.5 7.25V4.75L9.75 3.25H14.25L15.5 4.75V7.25"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="miter"
        strokeMiterlimit="4"
        className="transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-[1.25px]"
      />

      {/* Chamfered MILVITA Modular Field Zasobnik Contour (45-deg tactical corners) */}
      <path
        d="M4.25 7.25H19.75L20.75 8.75V18.75L18.75 20.75H5.25L3.25 18.75V8.75L4.25 7.25Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="miter"
        strokeMiterlimit="4"
      />

      {/* Top Closure Flap Seam & Central Tactical Buckle Latch */}
      <path
        d="M3.5 10.5H9.5M14.5 10.5H20.5"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.45"
      />
      <rect
        x="9.5"
        y="9.25"
        width="5"
        height="2.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="miter"
      />

      {/* 3 Modular Ration Bays (fill progressively from 0 to 3+ items) */}
      {[6.25, 10.5, 14.75].map((slotX, idx) => {
        const isFilled = idx < activeSlots;
        return (
          <g key={slotX}>
            <rect
              x={slotX}
              y="13.75"
              width="3"
              height="4"
              stroke="currentColor"
              strokeWidth="1.15"
              strokeOpacity={isFilled ? 0.15 : 0.3}
            />
            <AnimatePresence initial={false}>
              {isFilled && (
                <motion.rect
                  key={`slot-fill-${idx}`}
                  initial={
                    prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scaleY: 0.2 }
                  }
                  animate={{ opacity: 1, scaleY: 1 }}
                  exit={
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scaleY: 0.2 }
                  }
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: 'bottom' }}
                  x={slotX}
                  y="13.75"
                  width="3"
                  height="4"
                  className={accentFillClass}
                />
              )}
            </AnimatePresence>
          </g>
        );
      })}
    </motion.svg>
  );
}

interface CartHeaderButtonProps {
  count: number;
  onClick: () => void;
  fullWidth?: boolean;
  cartTarget?: 'primary' | 'mobile';
}

export function CartHeaderButton({
  count,
  onClick,
  fullWidth = false,
  cartTarget,
}: CartHeaderButtonProps) {
  const prefersReducedMotion = useReducedMotion();
  const prevCountRef = useRef(count);
  const [justAdded, setJustAdded] = useState(false);
  const [landingPulseKey, setLandingPulseKey] = useState(0);

  useEffect(() => {
    if (count > prevCountRef.current) {
      setJustAdded(true);
      const timer = window.setTimeout(() => setJustAdded(false), 620);
      prevCountRef.current = count;
      return () => window.clearTimeout(timer);
    }
    prevCountRef.current = count;
  }, [count]);

  useEffect(() => {
    let highlightTimer: number | undefined;
    const handleLanding = () => {
      setJustAdded(true);
      setLandingPulseKey((prev) => prev + 1);
      if (highlightTimer) window.clearTimeout(highlightTimer);
      highlightTimer = window.setTimeout(() => setJustAdded(false), 450);
    };
    window.addEventListener('milvita:cart-land', handleLanding);
    return () => {
      window.removeEventListener('milvita:cart-land', handleLanding);
      if (highlightTimer) window.clearTimeout(highlightTimer);
    };
  }, []);

  const hasItems = count > 0;

  return (
    <motion.button
      key={landingPulseKey > 0 ? `cart-btn-${landingPulseKey}` : 'cart-btn-init'}
      type="button"
      data-cart-target={cartTarget}
      onClick={onClick}
      initial={
        !prefersReducedMotion && landingPulseKey > 0
          ? { scale: 1 }
          : false
      }
      animate={
        !prefersReducedMotion && landingPulseKey > 0
          ? { scale: [1, 1.1, 0.96, 1] }
          : { scale: 1 }
      }
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.34, ease: [0.16, 1, 0.3, 1] }
      }
      aria-label={
        hasItems
          ? `Otwórz koszyk — ${count} ${count === 1 ? 'produkt' : 'produkty'} w koszyku`
          : 'Otwórz koszyk (koszyk jest pusty)'
      }
      className={`group relative inline-flex items-center justify-center bg-[#242522] dark:bg-[#F1EEE5] font-semibold uppercase tracking-[0.08em] text-[#F1EEE5] dark:text-[#171816] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242522] dark:focus-visible:ring-[#F1EEE5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F1EEE5] dark:focus-visible:ring-offset-[#171816] ${
        fullWidth
          ? 'min-h-[42px] w-full gap-2 px-4 py-2 text-xs'
          : 'min-h-[34px] sm:min-h-[36px] gap-1.5 px-2.5 py-1.5 text-[11px]'
      }`}
    >
      <MilvitaCartIcon
        count={count}
        inverted
        className={fullWidth ? 'h-[17px] w-[17px]' : 'h-[15px] w-[15px]'}
      />

      <span>Koszyk</span>

      {/* Architectural Crisp Counter Block (zero pill, sharp tabular numerals) */}
      <span
        className={`relative inline-flex items-center justify-center font-bold tabular-nums transition-colors duration-200 ${
          fullWidth
            ? 'min-w-[22px] h-[20px] px-1.5 text-[11px]'
            : 'min-w-[18px] h-[18px] px-1 text-[10px]'
        } ${
          justAdded
            ? 'bg-[#14B8A6] text-[#171816]'
            : hasItems
              ? 'bg-[#F1EEE5]/18 dark:bg-[#171816]/14 text-[#F1EEE5] dark:text-[#171816] border border-[#F1EEE5]/25 dark:border-[#171816]/25'
              : 'border border-[#F1EEE5]/20 dark:border-[#171816]/20 text-[#F1EEE5]/75 dark:text-[#171816]/70'
        }`}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={count}
            initial={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -5 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="leading-none"
          >
            {count}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.button>
  );
}
