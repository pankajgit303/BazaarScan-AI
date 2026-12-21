'use client';

import { animate, useMotionValue, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';

interface AnimatedNumberProps {
  value: number | null | undefined;
  format: (n: number) => string;
  duration?: number;
  className?: string;
}

/**
 * Smoothly counts from 0 to `value` using Framer Motion's ease-out curve.
 * Immediately displays the final value when `prefers-reduced-motion` is enabled.
 */
export function AnimatedNumber({ value, format, duration = 0.85, className }: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const motionVal = useMotionValue(0);
  const target = value ?? 0;
  const [display, setDisplay] = useState<string>(() =>
    value === null || value === undefined || Number.isNaN(value) ? format(NaN) : format(prefersReduced ? target : 0),
  );

  useEffect(() => {
    if (value === null || value === undefined || Number.isNaN(value)) {
      setDisplay(format(NaN));
      return;
    }
    if (prefersReduced) {
      setDisplay(format(value));
      return;
    }
    motionVal.set(0);
    const controls = animate(motionVal, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(format(latest)),
      onComplete: () => setDisplay(format(value)),
    });
    return () => controls.stop();
  }, [value, format, duration, prefersReduced, motionVal]);

  return <span className={className}>{display}</span>;
}
