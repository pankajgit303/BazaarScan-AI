/**
 * WhatsApp-formatted reply templates (*bold*, _italic_), shared by the
 * Cloud API channel and the built-in simulator.
 */
import { formatINR } from '../lib/money';
import { prettyDate } from '../utils/dates';
import type { AiAnalysis } from './gemini.service';
import type { ProfitPlan } from './profit.engine';

export interface DailySummary {
  date: string;
  totalScans: number;
  completedScans: number;
  buyCount: number;
  skipCount: number;
  estimatedRevenue: number;
  estimatedProfit: number;
  soldCount: number;
  realisedRevenue: number;
  realisedProfit: number;
  topCategory: string | null;
}

export function formatScanResult(ai: AiAnalysis, plan: ProfitPlan): string {
  const verdict =
    plan.recommendation === 'BUY_AND_RESELL' ? '✅ *Verdict: BUY & RESELL*' : '⛔ *Verdict: SKIP*';
  const hashtags = ai.hashtags.join(' ');

  return [
    '🛍️ *BazaarScan AI Report*',
    '',
    `📦 *Product:* ${ai.productName}`,
    `🗂️ *Category:* ${ai.category}`,
    `🧵 *Material:* ${ai.material}`,
    `⭐ *Quality:* ${ai.quality} (${ai.qualityScore}/10)`,
    '',
    '💰 *Profit Plan*',
    `• Cost Price: ${formatINR(plan.costPrice)}`,
    `• Suggested Selling Price: *${formatINR(plan.sellingPrice)}*`,
    `• Net Profit: *${formatINR(plan.netProfit)}*`,
    `• Profit Margin: *${plan.marginPct}%*`,
    `• Market Range: ${formatINR(ai.estimatedMarketPriceLow)} – ${formatINR(ai.estimatedMarketPriceHigh)}`,
    '',
    verdict,
    ...plan.verdictReasons.map((r) => `_• ${r}_`),
    '',
    '📣 *Ready-to-Post Caption*',
    ai.marketingCaption,
    hashtags,
    '',
    `🎁 *Combo Idea:* ${ai.comboStrategy}`,
    '',
    `Reply *SOLD ${plan.sellingPrice}* when you sell it · *REPORT* for today's hisaab`,
  ].join('\n');
}

export const formatQueued = (cost: number): string =>
  `⏳ Got it! Scanning your product (Cost ${formatINR(cost)})…\nYour profit plan will arrive in a few seconds.`;

export const formatAskCost = (): string =>
  [
    '📸 Nice photo! I just need the *cost price* to calculate your profit.',
    '',
    'Please resend the photo with a caption like:',
    '👉 *Cost: 450*',
  ].join('\n');

export const formatHelp = (name?: string | null): string =>
  [
    `🙏 Namaste${name ? ` ${name}` : ''}! Welcome to *BazaarScan AI* - your AI profit assistant.`,
    '',
    '*How to use:*',
    '1️⃣ Send a product photo with caption *Cost: 450*',
    '2️⃣ Get price, profit, Buy/Skip verdict, caption & combo idea',
    '3️⃣ Reply *SOLD 749* when you sell your last scanned item',
    '4️⃣ Send *REPORT* for today\'s profit summary',
    '',
    '📊 You\'ll also get an automatic daily report every evening.',
  ].join('\n');

export const formatFailed = (): string =>
  '😔 Sorry, I could not analyse that photo right now. Please try again in a minute with a clear, well-lit photo.';

export const formatSold = (productName: string, soldPrice: number, profit: number): string =>
  `🎉 Marked *${productName}* as SOLD for ${formatINR(soldPrice)}.\nProfit booked: *${formatINR(profit)}*. Keep it up! 💪`;

export const formatNothingToMarkSold = (): string =>
  'I could not find an unsold scanned item. Scan a product first, then reply *SOLD <price>*.';

export function formatDailySummary(s: DailySummary, title = '📊 *Daily Profit Report*'): string {
  if (s.totalScans === 0 && s.soldCount === 0) {
    return `${title} - ${prettyDate(s.date)}\n\nNo scans today yet. Send a product photo with *Cost: 450* to get started! 📸`;
  }
  return [
    `${title} - ${prettyDate(s.date)}`,
    '',
    `🔍 Products scanned: *${s.totalScans}*`,
    `✅ Buy & Resell picks: *${s.buyCount}*   ⛔ Skips: *${s.skipCount}*`,
    `💵 Est. revenue (Buy picks): *${formatINR(s.estimatedRevenue)}*`,
    `📈 Est. net profit: *${formatINR(s.estimatedProfit)}*`,
    '',
    `🛒 Sold today: *${s.soldCount}*`,
    `💰 Realised revenue: *${formatINR(s.realisedRevenue)}*`,
    `🏆 Realised profit: *${formatINR(s.realisedProfit)}*`,
    ...(s.topCategory ? ['', `🔥 Top category: ${s.topCategory}`] : []),
    '',
    '_Keep scanning, keep earning! - BazaarScan AI_',
  ].join('\n');
}
