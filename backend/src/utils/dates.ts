/**
 * Business-day helpers. India has no DST so a fixed offset (+05:30) is exact.
 */
import { env } from '../config/env';

const DAY_MS = 86_400_000;

export interface DayRange {
  start: Date;
  end: Date;
  /** YYYY-MM-DD in the business timezone */
  label: string;
}

export function dayRange(date = new Date(), offsetMinutes = env.REPORT_UTC_OFFSET_MINUTES): DayRange {
  const offsetMs = offsetMinutes * 60_000;
  const local = new Date(date.getTime() + offsetMs);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const d = local.getUTCDate();
  const start = new Date(Date.UTC(y, m, d) - offsetMs);
  const label = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { start, end: new Date(start.getTime() + DAY_MS), label };
}

/** Business-day label (YYYY-MM-DD) for an instant. */
export const dayLabel = (date: Date, offsetMinutes = env.REPORT_UTC_OFFSET_MINUTES): string =>
  dayRange(date, offsetMinutes).label;

/** Last `n` business days (oldest first), including today. */
export function lastNDays(n: number, now = new Date()): DayRange[] {
  return Array.from({ length: n }, (_, i) => dayRange(new Date(now.getTime() - (n - 1 - i) * DAY_MS)));
}

/** "22 Dec 2026" */
export function prettyDate(label: string): string {
  const [y, m, d] = label.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
