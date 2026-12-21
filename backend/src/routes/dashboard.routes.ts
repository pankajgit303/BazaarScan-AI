/**
 * Profit Dashboard API.
 *
 *  GET /api/dashboard/:phone -> lifetime totals (incl. pending Udhaar), today, 7-day trend, top categories, recent scans
 */
import { Router } from 'express';
import { asyncHandler, HttpError } from '../lib/http';
import { round2, toNumber } from '../lib/money';
import { prisma } from '../lib/prisma';
import { getDailySummary } from '../services/report.service';
import { findUserByPhone, serializeScan } from '../services/scan.service';
import { dayLabel, lastNDays } from '../utils/dates';
import { normalizePhone } from '../utils/phone';

export const dashboardRouter = Router();

dashboardRouter.get(
  '/:phone',
  asyncHandler(async (req, res) => {
    const phone = normalizePhone(req.params.phone);
    if (!phone) throw new HttpError(400, 'Invalid WhatsApp number', 'ValidationError');

    const user = await findUserByPhone(phone);
    if (!user) {
      res.json({ user: null, totals: null, today: null, trend: [], categories: [], recentScans: [] });
      return;
    }

    const days = lastNDays(7);
    const [totalScans, completedAgg, buyAgg, soldScans, categories, recent, weekScans, today] = await Promise.all([
      prisma.scan.count({ where: { userId: user.id } }),
      prisma.scan.aggregate({ where: { userId: user.id, status: 'COMPLETED' }, _count: true, _avg: { marginPct: true } }),
      prisma.scan.aggregate({
        where: { userId: user.id, status: 'COMPLETED', recommendation: 'BUY_AND_RESELL' },
        _count: true,
        _sum: { suggestedPrice: true, netProfit: true },
      }),
      prisma.scan.findMany({
        where: { userId: user.id, isSold: true },
        select: { soldPrice: true, costPrice: true, paymentStatus: true },
      }),
      prisma.scan.groupBy({
        by: ['category'],
        where: { userId: user.id, status: 'COMPLETED', category: { not: null } },
        _count: { _all: true },
        _sum: { netProfit: true },
        orderBy: { _count: { category: 'desc' } },
        take: 5,
      }),
      prisma.scan.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      prisma.scan.findMany({
        where: { userId: user.id, createdAt: { gte: days[0].start } },
        select: { createdAt: true, status: true, recommendation: true, netProfit: true },
      }),
      getDailySummary(user.id),
    ]);

    const trend = days.map((d) => {
      const inDay = weekScans.filter((s) => dayLabel(s.createdAt) === d.label);
      return {
        date: d.label,
        scans: inDay.length,
        estimatedProfit: round2(
          inDay
            .filter((s) => s.status === 'COMPLETED' && s.recommendation === 'BUY_AND_RESELL')
            .reduce((sum, s) => sum + toNumber(s.netProfit), 0),
        ),
      };
    });

    const soldRevenue = soldScans.reduce((s, x) => s + toNumber(x.soldPrice), 0);
    const realisedProfit = soldScans.reduce((s, x) => s + toNumber(x.soldPrice) - toNumber(x.costPrice), 0);
    const udhaarScans = soldScans.filter((x) => x.paymentStatus === 'UDHAAR');
    const pendingUdhaar = udhaarScans.reduce((s, x) => s + toNumber(x.soldPrice), 0);

    res.json({
      user: { phone: user.phone, name: user.name, memberSince: user.createdAt, reportOptIn: user.reportOptIn },
      totals: {
        totalScans,
        completedScans: completedAgg._count,
        buyCount: buyAgg._count,
        skipCount: completedAgg._count - buyAgg._count,
        avgMarginPct: round2(toNumber(completedAgg._avg.marginPct)),
        potentialRevenue: round2(toNumber(buyAgg._sum.suggestedPrice)),
        potentialProfit: round2(toNumber(buyAgg._sum.netProfit)),
        soldCount: soldScans.length,
        soldRevenue: round2(soldRevenue),
        realisedProfit: round2(realisedProfit),
        udhaarCount: udhaarScans.length,
        pendingUdhaar: round2(pendingUdhaar),
      },
      today,
      trend,
      categories: categories.map((c) => ({
        category: c.category,
        count: c._count._all,
        estimatedProfit: round2(toNumber(c._sum.netProfit)),
      })),
      recentScans: recent.map(serializeScan),
    });
  }),
);
