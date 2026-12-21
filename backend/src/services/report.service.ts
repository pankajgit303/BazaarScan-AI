/**
 * Daily profit reports: aggregation per phone number + scheduled delivery.
 */
import type { User } from '@prisma/client';
import { env, features } from '../config/env';
import { logger } from '../lib/logger';
import { formatINR, round2, toNumber } from '../lib/money';
import { prisma } from '../lib/prisma';
import { dayRange } from '../utils/dates';
import { maskPhone } from '../utils/phone';
import { deliver, withinServiceWindow } from './delivery.service';
import { formatDailySummary, type DailySummary } from './formatter';
import { sendTemplate } from './whatsapp.service';

export async function getDailySummary(userId: string, date = new Date()): Promise<DailySummary> {
  const { start, end, label } = dayRange(date);

  const [scans, sold] = await Promise.all([
    prisma.scan.findMany({
      where: { userId, createdAt: { gte: start, lt: end } },
      select: { status: true, recommendation: true, suggestedPrice: true, netProfit: true, category: true },
    }),
    prisma.scan.findMany({
      where: { userId, isSold: true, soldAt: { gte: start, lt: end } },
      select: { soldPrice: true, costPrice: true },
    }),
  ]);

  const completed = scans.filter((s) => s.status === 'COMPLETED');
  const buys = completed.filter((s) => s.recommendation === 'BUY_AND_RESELL');

  const categoryCounts = new Map<string, number>();
  for (const s of completed) if (s.category) categoryCounts.set(s.category, (categoryCounts.get(s.category) ?? 0) + 1);
  const topCategory = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  const realisedRevenue = sold.reduce((sum, s) => sum + toNumber(s.soldPrice), 0);
  const realisedProfit = sold.reduce((sum, s) => sum + toNumber(s.soldPrice) - toNumber(s.costPrice), 0);

  return {
    date: label,
    totalScans: scans.length,
    completedScans: completed.length,
    buyCount: buys.length,
    skipCount: completed.length - buys.length,
    estimatedRevenue: round2(buys.reduce((sum, s) => sum + toNumber(s.suggestedPrice), 0)),
    estimatedProfit: round2(buys.reduce((sum, s) => sum + toNumber(s.netProfit), 0)),
    soldCount: sold.length,
    realisedRevenue: round2(realisedRevenue),
    realisedProfit: round2(realisedProfit),
    topCategory,
  };
}

/** Sends (or re-sends with `force`) today's report to one user. Returns false if skipped. */
export async function sendDailyReport(user: User, opts: { force?: boolean; date?: Date } = {}): Promise<boolean> {
  const summary = await getDailySummary(user.id, opts.date);
  const reportDate = new Date(`${summary.date}T00:00:00.000Z`);

  const existing = await prisma.dailyReport.findUnique({ where: { userId_reportDate: { userId: user.id, reportDate } } });
  if (existing?.sentAt && !opts.force) return false;

  const body = formatDailySummary(summary);
  const totals = {
    totalScans: summary.totalScans,
    buyCount: summary.buyCount,
    estimatedRevenue: summary.estimatedRevenue,
    estimatedProfit: summary.estimatedProfit,
    soldCount: summary.soldCount,
    realisedRevenue: summary.realisedRevenue,
    realisedProfit: summary.realisedProfit,
  };

  // Outside the 24h window WhatsApp only allows approved templates.
  const canFreeText = withinServiceWindow(user);
  let channel: 'WHATSAPP' | 'SIMULATOR' = user.lastChannel === 'WHATSAPP' && features.whatsappEnabled ? 'WHATSAPP' : 'SIMULATOR';

  if (channel === 'WHATSAPP' && !canFreeText) {
    if (env.WHATSAPP_REPORT_TEMPLATE) {
      await sendTemplate(user.phone, env.WHATSAPP_REPORT_TEMPLATE, [
        String(summary.totalScans),
        formatINR(summary.estimatedRevenue),
        formatINR(summary.estimatedProfit),
      ]);
    } else {
      logger.warn({ to: maskPhone(user.phone) }, 'Outside 24h window and no WHATSAPP_REPORT_TEMPLATE - storing report only');
    }
    channel = 'SIMULATOR'; // store only; template (if any) already sent
  }

  await deliver({ user, channel, body });

  await prisma.dailyReport.upsert({
    where: { userId_reportDate: { userId: user.id, reportDate } },
    create: { userId: user.id, reportDate, ...totals, sentAt: new Date() },
    update: { ...totals, sentAt: new Date() },
  });
  return true;
}

/** Cron entry point: report to every opted-in user who was active today. */
export async function runDailyReports(opts: { force?: boolean } = {}): Promise<{ sent: number; skipped: number; failed: number }> {
  const { start, end, label } = dayRange();
  const users = await prisma.user.findMany({
    where: {
      reportOptIn: true,
      OR: [
        { scans: { some: { createdAt: { gte: start, lt: end } } } },
        { scans: { some: { soldAt: { gte: start, lt: end } } } },
      ],
    },
  });

  let sent = 0;
  let skipped = 0;
  let failed = 0;
  for (const user of users) {
    try {
      if (await sendDailyReport(user, opts)) sent += 1;
      else skipped += 1;
    } catch (err) {
      failed += 1;
      logger.error({ err: (err as Error).message, to: maskPhone(user.phone) }, 'Daily report failed');
    }
  }
  logger.info({ date: label, users: users.length, sent, skipped, failed }, 'Daily profit reports complete');
  return { sent, skipped, failed };
}
