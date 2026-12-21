/**
 * Money helpers - INR formatting with Indian digit grouping (₹1,23,456).
 */
import type { Prisma } from '@prisma/client';

type Numeric = Prisma.Decimal | number | string | null | undefined;

/** Converts Prisma Decimal / string / null into a plain JS number. */
export function toNumber(value: Numeric): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  return Number(value.toString());
}

export function toNumberOrNull(value: Numeric): number | null {
  return value === null || value === undefined ? null : toNumber(value);
}

export const round2 = (n: number): number => Math.round(n * 100) / 100;

const inrWhole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0, minimumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 2 });

/** ₹450, ₹1,23,456, ₹99.50 */
export function formatINR(amount: number): string {
  const hasPaise = Math.round(Math.abs(amount) * 100) % 100 !== 0;
  return (hasPaise ? inrPaise : inrWhole).format(amount);
}
