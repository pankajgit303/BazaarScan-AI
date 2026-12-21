'use client';

import { MotionConfig } from 'framer-motion';

/** Global Framer Motion config that honours the OS/browser prefers-reduced-motion setting. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
