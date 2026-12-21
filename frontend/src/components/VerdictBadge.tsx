'use client';

import { motion } from 'framer-motion';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { Recommendation } from '@/lib/types';

export function VerdictBadge({ value, size = 'sm' }: { value: Recommendation | null; size?: 'sm' | 'lg' }) {
  if (!value) return null;
  const buy = value === 'BUY_AND_RESELL';
  const base = size === 'lg' ? 'px-4 py-2 text-base' : 'px-2.5 py-1 text-xs';
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.65 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 20 }}
      className={`inline-flex items-center gap-1.5 rounded-full font-bold tracking-wide ${base} ${
        buy
          ? 'bg-emerald-100 text-emerald-800 shadow-[0_0_14px_rgba(16,185,129,0.28)] ring-1 ring-emerald-400/50 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-400/40'
          : 'bg-rose-100 text-rose-700 ring-1 ring-rose-300/70 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-rose-400/40'
      }`}
    >
      {buy ? (
        <CheckCircle2 className={size === 'lg' ? 'h-5 w-5' : 'h-3.5 w-3.5'} />
      ) : (
        <XCircle className={size === 'lg' ? 'h-5 w-5' : 'h-3.5 w-3.5'} />
      )}
      {buy ? 'BUY & RESELL' : 'SKIP'}
    </motion.span>
  );
}
