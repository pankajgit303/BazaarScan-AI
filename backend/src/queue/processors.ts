/**
 * Job processors - the asynchronous heart of BazaarScan AI.
 */
import type { Job } from 'bullmq';
import { env, features } from '../config/env';
import { logger } from '../lib/logger';
import { round2, toNumber } from '../lib/money';
import { prisma } from '../lib/prisma';
import { isSupportedImage, readImage, saveImage } from '../lib/storage';
import { deliver } from '../services/delivery.service';
import { formatFailed, formatScanResult } from '../services/formatter';
import { analyzeProduct } from '../services/gemini.service';
import { handleInbound } from '../services/message.service';
import { computeProfitPlan } from '../services/profit.engine';
import { runDailyReports } from '../services/report.service';
import { downloadMedia, markAsRead } from '../services/whatsapp.service';
import { normalizePhone } from '../utils/phone';
import type { AnalysisJobData, InboundJobData, ReportJobData } from './queues';

const isFinalAttempt = (job: Job): boolean => job.attemptsMade + 1 >= (job.opts.attempts ?? 1);

/** 1) Raw WhatsApp message -> download media -> conversation router. */
export async function processInbound(job: Job<InboundJobData>): Promise<void> {
  const { message, contactName } = job.data;
  const phone = normalizePhone(message.from);
  if (!phone) {
    logger.warn({ from: message.from }, 'Ignoring message with invalid sender');
    return;
  }
  void markAsRead(message.id);

  if (message.type === 'image' && message.image) {
    // Idempotency: a retried job must not create a second scan.
    const existing = await prisma.scan.findUnique({ where: { waMessageId: message.id } });
    if (existing) return;

    const { buffer, mimeType } = await downloadMedia(message.image.id);
    const mime = isSupportedImage(mimeType) ? mimeType : 'image/jpeg';
    const filename = await saveImage(buffer, mime);
    await handleInbound({
      channel: 'WHATSAPP',
      phone,
      name: contactName,
      text: message.image.caption,
      image: { filename, mimeType: mime },
      externalId: message.id,
    });
    return;
  }

  if (message.type === 'text' && message.text) {
    await handleInbound({ channel: 'WHATSAPP', phone, name: contactName, text: message.text.body, externalId: message.id });
    return;
  }

  // Stickers, audio, location… -> friendly help.
  await handleInbound({ channel: 'WHATSAPP', phone, name: contactName, text: '', externalId: message.id });
}

/** 2) Gemini vision + profit engine -> persist -> reply. */
export async function processAnalysis(job: Job<AnalysisJobData>): Promise<void> {
  const scan = await prisma.scan.findUnique({ where: { id: job.data.scanId }, include: { user: true } });
  if (!scan) {
    logger.warn({ scanId: job.data.scanId }, 'Scan not found - skipping');
    return;
  }
  if (scan.status === 'COMPLETED') return;

  await prisma.scan.update({ where: { id: scan.id }, data: { status: 'PROCESSING' } });
  const costPrice = toNumber(scan.costPrice);

  try {
    const image = await readImage(scan.imagePath);
    const { analysis, model } = await analyzeProduct({
      imageBase64: image.toString('base64'),
      mimeType: scan.mimeType,
      costPrice,
    });
    const plan = computeProfitPlan(costPrice, analysis, { minMarginPct: env.MIN_MARGIN_PCT, minProfit: env.MIN_PROFIT_INR });

    await prisma.scan.update({
      where: { id: scan.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        error: null,
        productName: analysis.productName,
        category: analysis.category,
        material: analysis.material,
        quality: analysis.quality,
        qualityScore: analysis.qualityScore,
        demandLevel: analysis.demandLevel,
        aiModel: model,
        aiConfidence: analysis.confidence,
        rawAnalysis: analysis,
        marketPriceLow: round2(analysis.estimatedMarketPriceLow),
        marketPriceHigh: round2(analysis.estimatedMarketPriceHigh),
        suggestedPrice: plan.sellingPrice,
        netProfit: plan.netProfit,
        marginPct: plan.marginPct,
        recommendation: plan.recommendation,
        reasoning: analysis.reasoning,
        verdictReasons: plan.verdictReasons,
        marketingCaption: analysis.marketingCaption,
        hashtags: analysis.hashtags,
        comboStrategy: analysis.comboStrategy,
      },
    });

    await deliver({ user: scan.user, channel: scan.source, body: formatScanResult(analysis, plan), scanId: scan.id });
    logger.info(
      { scanId: scan.id, source: scan.source, verdict: plan.recommendation, margin: plan.marginPct, model },
      'Scan analysed',
    );
  } catch (err) {
    const message = (err as Error).message;
    logger.error({ scanId: scan.id, attempt: job.attemptsMade + 1, err: message }, 'Scan analysis failed');
    if (isFinalAttempt(job)) {
      await prisma.scan.update({ where: { id: scan.id }, data: { status: 'FAILED', error: message.slice(0, 500) } });
      await deliver({ user: scan.user, channel: scan.source, body: formatFailed(), scanId: scan.id }).catch(() => undefined);
    }
    throw err;
  }
}

/** 3) Daily profit reports (cron or manual trigger). */
export async function processReports(job: Job<ReportJobData>): Promise<{ sent: number; skipped: number; failed: number }> {
  logger.info({ trigger: job.data.trigger, whatsapp: features.whatsappEnabled }, 'Running daily profit reports');
  return runDailyReports({ force: job.data.force });
}
