import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';

export interface FlyToCartOptions {
  sourceElement?: HTMLElement | null;
  accentColor?: string;
  quantity?: number;
}

interface FlyToCartContextValue {
  triggerFlyToCart: (options?: FlyToCartOptions) => void;
}

const FlyToCartContext = createContext<FlyToCartContextValue>({
  triggerFlyToCart: () => {},
});

export function useFlyToCart() {
  return useContext(FlyToCartContext);
}

interface FlightInstance {
  id: number;
  xs: number[];
  ys: number[];
  scales: number[];
  rotates: number[];
  opacities: number[];
  endX: number;
  endY: number;
  accentColor: string;
  quantity: number;
  durationSec: number;
}

interface RippleInstance {
  id: number;
  x: number;
  y: number;
  accentColor: string;
}

function findVisibleCartTarget(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>('[data-cart-target]')
  );
  // Prefer desktop header primary target when visible
  const primary = candidates.find((el) => {
    if (el.dataset.cartTarget !== 'primary') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
  if (primary) return primary;

  return (
    candidates.find((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }) ?? null
  );
}

function buildQuadraticBezierSamples(
  startX: number,
  startY: number,
  ctrlX: number,
  ctrlY: number,
  endX: number,
  endY: number,
  steps = 8
): { xs: number[]; ys: number[] } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const inv = 1 - t;
    xs.push(inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX);
    ys.push(inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY);
  }
  return { xs, ys };
}

export function dispatchCartLandingPulse() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('milvita:cart-land'));
}

export function FlyToCartProvider({ children }: { children: ReactNode }) {
  const [flights, setFlights] = useState<FlightInstance[]>([]);
  const [ripples, setRipples] = useState<RippleInstance[]>([]);
  const nextIdRef = useRef(1);
  const cleanupTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of cleanupTimersRef.current) {
        window.clearTimeout(timer);
      }
      cleanupTimersRef.current = [];
    };
  }, []);

  const triggerFlyToCart = useCallback((options: FlyToCartOptions = {}) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (prefersReducedMotion) {
      dispatchCartLandingPulse();
      return;
    }

    const sourceRect = options.sourceElement?.getBoundingClientRect();
    const targetEl = findVisibleCartTarget();
    const targetRect = targetEl?.getBoundingClientRect();

    const startX = sourceRect
      ? sourceRect.left + sourceRect.width / 2
      : window.innerWidth * 0.5;
    const startY = sourceRect
      ? sourceRect.top + sourceRect.height / 2
      : window.innerHeight * 0.65;

    const endX = targetRect
      ? targetRect.left + targetRect.width / 2
      : window.innerWidth - 56;
    const endY = targetRect
      ? targetRect.top + targetRect.height / 2
      : 28;

    const dx = endX - startX;
    const dy = endY - startY;
    const distance = Math.hypot(dx, dy);

    // Subtle upward parabolic arc proportional to travel distance
    const arcLift = Math.max(70, Math.min(180, distance * 0.28));
    const ctrlX = startX + dx * 0.42;
    const ctrlY = Math.min(startY, endY) - arcLift;

    const { xs, ys } = buildQuadraticBezierSamples(
      startX,
      startY,
      ctrlX,
      ctrlY,
      endX,
      endY,
      10
    );

    const id = nextIdRef.current;
    nextIdRef.current += 1;
    const durationSec = Math.max(0.5, Math.min(0.72, 0.44 + distance / 3600));
    const accentColor = options.accentColor ?? '#14B8A6';
    const quantity = Math.max(1, options.quantity ?? 1);

    const flight: FlightInstance = {
      id,
      xs,
      ys,
      scales: [0.75, 1.12, 1.08, 1.02, 0.94, 0.86, 0.78, 0.68, 0.58, 0.48, 0.36],
      rotates: [0, -8, -10, -8, -4, 0, 4, 6, 4, 2, 0],
      opacities: [0.95, 1, 1, 1, 1, 1, 1, 0.96, 0.9, 0.75, 0.1],
      endX,
      endY,
      accentColor,
      quantity,
      durationSec,
    };

    setFlights((prev) => [...prev, flight]);

    const arrivalTimer = window.setTimeout(() => {
      dispatchCartLandingPulse();
      setRipples((prev) => [
        ...prev,
        { id, x: endX, y: endY, accentColor },
      ]);
      const rippleCleanup = window.setTimeout(() => {
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, 420);
      cleanupTimersRef.current.push(rippleCleanup);
    }, Math.round(durationSec * 1000 * 0.9));

    const finishTimer = window.setTimeout(() => {
      setFlights((prev) => prev.filter((item) => item.id !== id));
    }, Math.round(durationSec * 1000) + 60);

    cleanupTimersRef.current.push(arrivalTimer, finishTimer);
  }, []);

  return (
    <FlyToCartContext.Provider value={{ triggerFlyToCart }}>
      {children}
      {typeof document !== 'undefined' &&
        (flights.length > 0 || ripples.length > 0) &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[120] overflow-hidden"
          >
            {flights.map((flight) => (
              <motion.div
                key={flight.id}
                initial={{
                  x: flight.xs[0],
                  y: flight.ys[0],
                  scale: flight.scales[0],
                  rotate: flight.rotates[0],
                  opacity: flight.opacities[0],
                }}
                animate={{
                  x: flight.xs,
                  y: flight.ys,
                  scale: flight.scales,
                  rotate: flight.rotates,
                  opacity: flight.opacities,
                }}
                transition={{
                  duration: flight.durationSec,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="fixed left-0 top-0 -ml-[20px] -mt-[20px] flex h-[40px] w-[40px] flex-col items-center justify-center border border-[#242522] dark:border-[#F1EEE5] bg-[#242522] dark:bg-[#F1EEE5] text-[#F1EEE5] dark:text-[#171816] shadow-lg will-change-transform"
              >
                <span
                  className="absolute inset-x-0 top-0 h-[3px]"
                  style={{ backgroundColor: flight.accentColor }}
                />
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-[18px] w-[18px]"
                >
                  <path
                    d="M8.5 7.25V4.75L9.75 3.25H14.25L15.5 4.75V7.25"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinejoin="miter"
                  />
                  <path
                    d="M4.25 7.25H19.75L20.75 8.75V18.75L18.75 20.75H5.25L3.25 18.75V8.75L4.25 7.25Z"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinejoin="miter"
                  />
                  <rect
                    x="7"
                    y="13.25"
                    width="10"
                    height="4.25"
                    fill={flight.accentColor}
                  />
                </svg>
                {flight.quantity > 1 && (
                  <span className="absolute -bottom-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center border border-[#242522] dark:border-[#F1EEE5] bg-[#FAF8F3] dark:bg-[#171816] px-1 text-[9px] font-bold leading-none tabular-nums text-[#242522] dark:text-[#F1EEE5]">
                    +{flight.quantity}
                  </span>
                )}
              </motion.div>
            ))}

            {ripples.map((ripple) => (
              <motion.span
                key={`ripple-${ripple.id}`}
                initial={{
                  x: ripple.x,
                  y: ripple.y,
                  scale: 0.7,
                  opacity: 0.9,
                }}
                animate={{
                  x: ripple.x,
                  y: ripple.y,
                  scale: 1.9,
                  opacity: 0,
                }}
                transition={{
                  duration: 0.38,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{ borderColor: ripple.accentColor }}
                className="fixed left-0 top-0 -ml-[18px] -mt-[18px] h-[36px] w-[36px] border-2 will-change-transform"
              />
            ))}
          </div>,
          document.body
        )}
    </FlyToCartContext.Provider>
  );
}
