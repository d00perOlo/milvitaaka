import { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';

interface TopographicBackgroundProps {
  className?: string;
  variant?: 'light' | 'dark';
}

export function TopographicBackground({
  className = '',
  variant = 'light',
}: TopographicBackgroundProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });
  const prefersReducedMotion = useReducedMotion();

  const baseTextColor =
    variant === 'dark'
      ? 'text-[#F1EEE5]'
      : 'text-[#242522] dark:text-[#F1EEE5]';
  const strokeOpacity = variant === 'dark' ? 0.085 : 0.08;
  const gridOpacity = variant === 'dark' ? 0.14 : 0.12;
  const coordOpacity = variant === 'dark' ? 0.24 : 0.22;

  const paths = [
    'M-60,120 C140,60 280,190 480,130 C680,70 840,180 1080,110 C1280,50 1400,130 1560,90',
    'M-40,210 C180,150 310,270 520,215 C740,160 890,260 1120,195 C1320,140 1440,210 1580,175',
    'M-80,320 C120,260 290,370 500,310 C710,250 920,350 1140,290 C1340,235 1470,305 1600,270',
    'M120,40 C260,-10 380,95 540,45 C700,-5 860,85 1020,30',
    'M240,410 C420,360 560,445 760,390 C960,335 1120,430 1340,375',
  ];

  const crosshairs = [
    { x: 160, y: 72 },
    { x: 720, y: 230 },
    { x: 1280, y: 72 },
    { x: 1280, y: 388 },
  ];

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden select-none ${baseTextColor} ${className}`}
    >
      <svg
        viewBox="0 0 1440 460"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        fill="none"
      >
        {/* Thin Horizontal & Vertical Dimension Lines */}
        <g stroke="currentColor" strokeOpacity={gridOpacity} strokeWidth="0.75">
          {/* Horizontal datum lines */}
          <line x1="48" y1="36" x2="1392" y2="36" strokeDasharray="4 6" />
          <line x1="48" y1="424" x2="1392" y2="424" strokeDasharray="4 6" />
          {/* Vertical datum axes */}
          <line x1="160" y1="18" x2="160" y2="442" strokeDasharray="2 8" />
          <line x1="1280" y1="18" x2="1280" y2="442" strokeDasharray="2 8" />
          {/* Endpoint measurement ticks */}
          <line x1="48" y1="31" x2="48" y2="41" />
          <line x1="1392" y1="31" x2="1392" y2="41" />
          <line x1="48" y1="419" x2="48" y2="429" />
          <line x1="1392" y1="419" x2="1392" y2="429" />
        </g>

        {/* Precision Crosshairs */}
        <g stroke="currentColor" strokeOpacity={coordOpacity} strokeWidth="0.9">
          {crosshairs.map((pt, idx) => (
            <g key={idx}>
              <line x1={pt.x - 7} y1={pt.y} x2={pt.x + 7} y2={pt.y} />
              <line x1={pt.x} y1={pt.y - 7} x2={pt.x} y2={pt.y + 7} />
            </g>
          ))}
        </g>

        {/* Coordinate & Scale Labels (IBM Plex Mono / monospace) */}
        <g
          fill="currentColor"
          fillOpacity={coordOpacity}
          className="font-mono text-[9.5px] tracking-[0.14em]"
        >
          <text x="58" y="28">
            50°39&apos;14&quot;N · 19°02&apos;48&quot;E
          </text>
          <text x="1382" y="28" textAnchor="end">
            GRID 34U // SCALE 1:25 000
          </text>
          <text x="58" y="440">
            ELEV +1180M · DATUM WGS84
          </text>
          <text x="1382" y="440" textAnchor="end">
            REF // FM-MILVITA-001
          </text>
        </g>

        {/* Animated Topographic Contour Lines */}
        {paths.map((d, idx) => (
          <motion.path
            key={d}
            d={d}
            stroke={idx === 2 ? '#14B8A6' : 'currentColor'}
            strokeOpacity={idx === 2 ? 0.18 : strokeOpacity}
            strokeWidth={idx === 2 ? 1.25 : 1}
            initial={
              prefersReducedMotion
                ? { pathLength: 1, opacity: 1 }
                : { pathLength: 0, opacity: 0 }
            }
            animate={
              isInView || prefersReducedMotion
                ? { pathLength: 1, opacity: 1 }
                : { pathLength: 0, opacity: 0 }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 1.4,
              delay: prefersReducedMotion ? 0 : idx * 0.12,
              ease: [0.16, 1, 0.3, 1],
            }}
          />
        ))}
      </svg>
    </div>
  );
}
