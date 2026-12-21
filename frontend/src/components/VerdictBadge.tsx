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
      className={`inline-flex items-center gap-1.5 rounded-full font-bold ${base} ${
        buy ? 'bg-brand-100 text-brand-800 ring-1 ring-brand-300/60' : 'bg-red-100 text-red-700 ring-1 ring-red-300/60'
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
