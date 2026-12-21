import { useId } from 'react';

interface FieldManualGrainProps {
  className?: string;
}

export function FieldManualGrain({ className = '' }: FieldManualGrainProps) {
  const filterId = useId().replace(/:/g, '');

  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 h-full w-full opacity-[0.042] dark:opacity-[0.04] select-none ${className}`}
    >
      <filter id={filterId} x="0%" y="0%" width="100%" height="100%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.82"
          numOctaves="3"
          stitchTiles="stitch"
        />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#${filterId})`} />
    </svg>
  );
}

interface FieldStampProps {
  label: string;
  variant?: 'auto' | 'dark';
  className?: string;
}

export function FieldStamp({
  label,
  variant = 'auto',
  className = '',
}: FieldStampProps) {
  const colorClasses =
    variant === 'dark'
      ? 'border-[#F1EEE5]/45 text-[#F1EEE5]/85 bg-[#171816]/55'
      : 'border-[#242522]/40 dark:border-[#F1EEE5]/45 text-[#242522]/85 dark:text-[#F1EEE5]/85 bg-[#F1EEE5]/60 dark:bg-[#171816]/55';

  return (
    <span
      aria-hidden="true"
      className={`type-mono-spec inline-block -rotate-[1.5deg] border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] whitespace-nowrap shrink-0 select-none ${colorClasses} ${className}`}
    >
      {label}
    </span>
  );
}

interface RegistrationMarksProps {
  className?: string;
}

export function RegistrationMarks({ className = '' }: RegistrationMarksProps) {
  const cornerBase =
    'pointer-events-none absolute z-20 h-2.5 w-2.5 border-[#242522]/35 dark:border-[#F1EEE5]/35 transition-colors duration-200 group-hover:border-[#242522]/75 dark:group-hover:border-[#F1EEE5]/75';

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute -inset-1.5 ${className}`}>
      <span className={`${cornerBase} top-0 left-0 border-t border-l`} />
      <span className={`${cornerBase} top-0 right-0 border-t border-r`} />
      <span className={`${cornerBase} bottom-0 left-0 border-b border-l`} />
      <span className={`${cornerBase} bottom-0 right-0 border-b border-r`} />
    </div>
  );
}
