import { describe, expect, it } from 'vitest';
import { charmPrice, computeProfitPlan } from '../src/services/profit.engine';
import { mockAnalysis } from '../src/services/gemini.service';
import { formatINR } from '../src/lib/money';
import { normalizePhone } from '../src/utils/phone';
import { dayRange } from '../src/utils/dates';

const signals = { recommendedSellingPrice: 750, demandLevel: 'High' as const, qualityScore: 8, confidence: 0.9 };

describe('charmPrice', () => {
  it('rounds to a ...9 price point', () => {
    expect(charmPrice(720)).toBe(719);
    expect(charmPrice(1000)).toBe(999);
    expect(charmPrice(756)).toBe(759);
    expect(charmPrice(64.4)).toBe(64);
    expect(charmPrice(-5)).toBe(0);
  });
});

describe('computeProfitPlan', () => {
  it('recommends BUY for healthy margin and demand', () => {
    const plan = computeProfitPlan(450, signals);
    expect(plan.sellingPrice).toBe(749);
    expect(plan.netProfit).toBe(299);
    expect(plan.marginPct).toBeCloseTo(39.92, 2);
    expect(plan.markupPct).toBeCloseTo(66.44, 2);
    expect(plan.recommendation).toBe('BUY_AND_RESELL');
  });

  it('recommends SKIP when margin is below target', () => {
    const plan = computeProfitPlan(650, signals);
    expect(plan.recommendation).toBe('SKIP');
    expect(plan.verdictReasons.join(' ')).toMatch(/below your 25% target/);
  });

  it('recommends SKIP on a loss', () => {
    const plan = computeProfitPlan(900, signals);
    expect(plan.netProfit).toBe(-151);
    expect(plan.recommendation).toBe('SKIP');
    expect(plan.verdictReasons[0]).toMatch(/loss of ₹151/);
  });

  it('recommends SKIP on low demand, low quality or low confidence', () => {
    expect(computeProfitPlan(300, { ...signals, demandLevel: 'Low' }).recommendation).toBe('SKIP');
    expect(computeProfitPlan(300, { ...signals, qualityScore: 2 }).recommendation).toBe('SKIP');
    expect(computeProfitPlan(300, { ...signals, confidence: 0.1 }).recommendation).toBe('SKIP');
  });

  it('respects custom thresholds', () => {
    expect(computeProfitPlan(600, signals, { minMarginPct: 15, minProfit: 100 }).recommendation).toBe('BUY_AND_RESELL');
  });
});

describe('mockAnalysis', () => {
  it('is deterministic and schema-shaped', () => {
    const a = mockAnalysis({ imageBase64: 'abc123', mimeType: 'image/jpeg', costPrice: 450 });
    const b = mockAnalysis({ imageBase64: 'abc123', mimeType: 'image/jpeg', costPrice: 450 });
    expect(a).toEqual(b);
    expect(a.recommendedSellingPrice).toBeGreaterThan(450);
    expect(a.marketingCaptionHindi.length).toBeGreaterThan(10);
    expect(a.marketingCaptionBengali.length).toBeGreaterThan(10);
    expect(a.hashtags.every((h) => h.startsWith('#'))).toBe(true);
  });
});

describe('helpers', () => {
  it('formats INR with Indian grouping', () => {
    expect(formatINR(123456)).toBe('₹1,23,456');
    expect(formatINR(99.5)).toBe('₹99.50');
  });

  it('normalises phone numbers to E.164 digits', () => {
    expect(normalizePhone('98765 43210')).toBe('919876543210');
    expect(normalizePhone('+91-98765-43210')).toBe('919876543210');
    expect(normalizePhone('09876543210')).toBe('919876543210');
    expect(normalizePhone('12345')).toBeNull();
  });

  it('computes IST day boundaries', () => {
    // 2026-12-21T20:00Z is 22 Dec 01:30 IST
    const r = dayRange(new Date('2026-12-21T20:00:00Z'), 330);
    expect(r.label).toBe('2026-12-22');
    expect(r.start.toISOString()).toBe('2026-12-21T18:30:00.000Z');
  });
});
