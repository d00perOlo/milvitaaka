import { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface RevealProps {
  children: ReactNode;
  delay?: number;
  yOffset?: number;
  className?: string;
}

export const EASE_MANUAL: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function RevealHeading({
  children,
  delay = 0,
  yOffset = 18,
  className = '',
}: RevealProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.45, delay, ease: EASE_MANUAL }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export type RevealGridVariant = 'fade-up' | 'slide-in';

interface RevealGridItemProps {
  children: ReactNode;
  index?: number;
  className?: string;
  variant?: RevealGridVariant;
  xOffset?: number;
  yOffset?: number;
  immediate?: boolean;
  layout?: boolean;
}

export function RevealGridItem({
  children,
  index = 0,
  className = '',
  variant = 'fade-up',
  xOffset,
  yOffset,
  immediate = false,
  layout = false,
}: RevealGridItemProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={`h-full ${className}`}>{children}</div>;
  }

  const stagger = immediate ? 0 : Math.min(index, 5) * 0.06;
  const isSlideIn = variant === 'slide-in';
  const startX = xOffset ?? (isSlideIn ? -22 : 0);
  const startY = yOffset ?? (isSlideIn ? 8 : 22);

  const initialState = isSlideIn
    ? { opacity: 0, x: startX, y: startY, scale: 0.985 }
    : { opacity: 0, y: startY };

  const targetState = isSlideIn
    ? { opacity: 1, x: 0, y: 0, scale: 1 }
    : { opacity: 1, y: 0 };

  const exitState = isSlideIn
    ? {
        opacity: 0,
        x: 16,
        scale: 0.985,
        transition: { duration: 0.22, ease: EASE_MANUAL },
      }
    : undefined;

  return (
    <motion.div
      layout={layout ? 'position' : undefined}
      initial={initialState}
      animate={immediate ? targetState : undefined}
      whileInView={immediate ? undefined : targetState}
      exit={exitState}
      viewport={immediate ? undefined : { once: true, amount: isSlideIn ? 0.08 : undefined, margin: isSlideIn ? '0px' : '-40px' }}
      transition={{
        duration: isSlideIn ? 0.42 : 0.48,
        delay: stagger,
        ease: EASE_MANUAL,
        layout: layout ? { duration: 0.34, ease: EASE_MANUAL } : undefined,
      }}
      className={`h-full ${className}`}
    >
      {children}
    </motion.div>
  );
}

interface RevealScaleItemProps {
  children: ReactNode;
  index?: number;
  delay?: number;
  initialScale?: number;
  yOffset?: number;
  className?: string;
}

export function RevealScaleItem({
  children,
  index = 0,
  delay,
  initialScale = 0.965,
  yOffset = 18,
  className = '',
}: RevealScaleItemProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const stagger = delay ?? Math.min(index, 5) * 0.06;

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset, scale: initialScale }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.48, delay: stagger, ease: EASE_MANUAL }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

