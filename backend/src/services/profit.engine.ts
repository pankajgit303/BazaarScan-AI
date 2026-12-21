/**
 * Profit Engine - deterministic pricing maths and the Buy & Resell / Skip verdict.
 *
 * We never trust an LLM with arithmetic: Gemini estimates the market price,
 * this module computes profit, margin and the final recommendation.
 */
import { formatINR, round2 } from '../lib/money';
import type { AiAnalysis } from './gemini.service';

export type RecommendationValue = 'BUY_AND_RESELL' | 'SKIP';

export interface ProfitPlan {
  costPrice: number;
  sellingPrice: number;
  netProfit: number;
  /** Profit as % of selling price (retail margin). */
  marginPct: number;
  /** Profit as % of cost price. */
  markupPct: number;
  recommendation: RecommendationValue;
  verdictReasons: string[];
}

export interface ProfitThresholds {
  minMarginPct: number;
  minProfit: number;
}

export const DEFAULT_THRESHOLDS: ProfitThresholds = { minMarginPct: 25, minProfit: 50 };

/**
 * Psychological ("charm") pricing used across Indian retail: 720 -> 719, 1000 -> 999.
 * Small amounts are just rounded to the nearest rupee.
 */
export function charmPrice(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value < 100) return Math.max(1, Math.round(value));
  return Math.round(value / 10) * 10 - 1;
}

type PricingSignals = Pick<AiAnalysis, 'recommendedSellingPrice' | 'demandLevel' | 'qualityScore' | 'confidence'>;

export function computeProfitPlan(
  costPrice: number,
  ai: PricingSignals,
  thresholds: ProfitThresholds = DEFAULT_THRESHOLDS,
): ProfitPlan {
  const sellingPrice = charmPrice(ai.recommendedSellingPrice);
  const netProfit = round2(sellingPrice - costPrice);
  const marginPct = sellingPrice > 0 ? round2((netProfit / sellingPrice) * 100) : 0;
  const markupPct = costPrice > 0 ? round2((netProfit / costPrice) * 100) : 0;

  const blockers: string[] = [];
  if (ai.confidence < 0.3) blockers.push('Product could not be identified confidently - rescan with a clearer, well-lit photo');
  if (netProfit <= 0) blockers.push(`You would make a loss of ${formatINR(Math.abs(netProfit))} per piece`);
  else {
    if (marginPct < thresholds.minMarginPct) blockers.push(`Margin ${marginPct}% is below your ${thresholds.minMarginPct}% target`);
    if (netProfit < thresholds.minProfit) blockers.push(`Net profit ${formatINR(netProfit)} is below ${formatINR(thresholds.minProfit)} per piece`);
  }
  if (ai.demandLevel === 'Low') blockers.push('Low market demand - stock may move slowly');
  if (ai.qualityScore < 4) blockers.push('Quality looks too low for repeat customers');

  if (blockers.length > 0) {
    return { costPrice, sellingPrice, netProfit, marginPct, markupPct, recommendation: 'SKIP', verdictReasons: blockers };
  }

  return {
    costPrice,
    sellingPrice,
    netProfit,
    marginPct,
    markupPct,
    recommendation: 'BUY_AND_RESELL',
    verdictReasons: [
      `Healthy ${marginPct}% margin (${formatINR(netProfit)} per piece)`,
      `${ai.demandLevel} demand with quality score ${ai.qualityScore}/10`,
    ],
  };
}
