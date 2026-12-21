/**
 * Google Gemini Vision integration (@google/genai).
 *
 * Gemini identifies the product, judges material/quality, estimates Indian resale
 * pricing, and writes high-converting sales captions in English, Hindi (Hinglish),
 * and Bengali in a single structured JSON response.
 * All profit maths happens deterministically in profit.engine.ts.
 */
import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { env, features } from '../config/env';
import { logger } from '../lib/logger';

// ---------- Output contract ----------

export const aiAnalysisSchema = z.object({
  productName: z.string().min(1),
  category: z.string().min(1),
  material: z.string().min(1),
  quality: z.enum(['Low', 'Medium', 'High', 'Premium']).catch('Medium'),
  qualityScore: z.coerce.number().int().min(1).max(10).catch(5),
  estimatedMarketPriceLow: z.coerce.number().nonnegative(),
  estimatedMarketPriceHigh: z.coerce.number().nonnegative(),
  recommendedSellingPrice: z.coerce.number().positive(),
  demandLevel: z.enum(['Low', 'Medium', 'High']).catch('Medium'),
  reasoning: z.string(),
  marketingCaption: z.string(),
  marketingCaptionHindi: z.string().default(''),
  marketingCaptionBengali: z.string().default(''),
  hashtags: z.array(z.string()).catch([]),
  comboStrategy: z.string(),
  confidence: z.coerce.number().min(0).max(1).catch(0.5),
});

export type AiAnalysis = z.infer<typeof aiAnalysisSchema>;

export interface AnalyzeInput {
  imageBase64: string;
  mimeType: string;
  costPrice: number;
}

export interface AnalyzeResult {
  analysis: AiAnalysis;
  model: string;
}

/** JSON schema enforced by Gemini structured output. */
const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    productName: { type: Type.STRING, description: 'Short product name, e.g. "Women\'s Rayon Printed Kurti"' },
    category: { type: Type.STRING, description: 'Retail category, e.g. "Women\'s Ethnic Wear"' },
    material: { type: Type.STRING, description: 'Fabric / material, e.g. "Rayon", "Pure Cotton", "PU Leather"' },
    quality: { type: Type.STRING, enum: ['Low', 'Medium', 'High', 'Premium'] },
    qualityScore: { type: Type.INTEGER, description: '1 (poor) to 10 (excellent)' },
    estimatedMarketPriceLow: { type: Type.NUMBER, description: 'Typical low retail price in INR' },
    estimatedMarketPriceHigh: { type: Type.NUMBER, description: 'Typical high retail price in INR' },
    recommendedSellingPrice: { type: Type.NUMBER, description: 'Realistic selling price in INR' },
    demandLevel: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
    reasoning: { type: Type.STRING, description: '1-2 sentences explaining the price and quality judgement' },
    marketingCaption: { type: Type.STRING, description: 'Short, catchy English WhatsApp Status / Instagram sales caption without hashtags' },
    marketingCaptionHindi: { type: Type.STRING, description: 'Short, catchy Hindi/Hinglish WhatsApp sales caption without hashtags' },
    marketingCaptionBengali: { type: Type.STRING, description: 'Short, catchy Bengali (বাংলা) WhatsApp sales caption without hashtags' },
    hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
    comboStrategy: { type: Type.STRING, description: 'One concrete combo / upsell / discount idea with ₹ numbers' },
    confidence: { type: Type.NUMBER, description: '0..1 confidence that the product was identified correctly' },
  },
  required: [
    'productName', 'category', 'material', 'quality', 'qualityScore', 'estimatedMarketPriceLow',
    'estimatedMarketPriceHigh', 'recommendedSellingPrice', 'demandLevel', 'reasoning',
    'marketingCaption', 'marketingCaptionHindi', 'marketingCaptionBengali',
    'hashtags', 'comboStrategy', 'confidence',
  ],
  propertyOrdering: [
    'productName', 'category', 'material', 'quality', 'qualityScore', 'estimatedMarketPriceLow',
    'estimatedMarketPriceHigh', 'recommendedSellingPrice', 'demandLevel', 'reasoning',
    'marketingCaption', 'marketingCaptionHindi', 'marketingCaptionBengali',
    'hashtags', 'comboStrategy', 'confidence',
  ],
};

const SYSTEM_PROMPT = `You are BazaarScan AI, an expert Indian retail merchandiser and reselling coach for small shopkeepers,
boutique owners and social-commerce resellers (WhatsApp, Instagram, Meesho, local bazaars).
You identify products from photos, judge fabric/material and build quality, and estimate realistic resale prices
in Indian Rupees (INR) for Indian tier-1/2/3 markets. Be honest and practical: if an item looks low quality,
damaged, or the cost price is too high to resell profitably, say so clearly.`;

function buildPrompt(costPrice: number): string {
  return `The shopkeeper can buy this item at a COST PRICE of ₹${costPrice}.
Analyse the photo and respond ONLY with JSON that matches the schema.

Rules:
- recommendedSellingPrice: the price this item will realistically SELL for in India (INR) - base it on the
  product, quality and market, NOT just cost + markup. It may be below cost if the item is overpriced.
- estimatedMarketPriceLow / High: typical retail range for similar items in India.
- marketingCaption: 2-3 short, high-converting lines in clean English for WhatsApp Status / Instagram. Mention ₹<price>. No hashtags.
- marketingCaptionHindi: 2-3 short, catchy lines in natural Hindi/Hinglish (e.g. "Sirf ₹<price> mein! Limited stock, abhi WhatsApp karein"). No hashtags.
- marketingCaptionBengali: 2-3 short, catchy lines in natural Bengali script (বাংলা) mentioning ₹<price> for Kolkata/West Bengal buyers. No hashtags.
- hashtags: 8-12 relevant hashtags, each starting with #.
- comboStrategy: ONE concrete, actionable combo / upsell / bundle discount idea with ₹ numbers.
- If the photo is not a sellable physical product or is too unclear, set confidence below 0.2 and explain in reasoning.`;
}

// ---------- Real Gemini client ----------

let client: GoogleGenAI | undefined;
const getClient = (): GoogleGenAI => (client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }));

function normaliseAnalysis(a: AiAnalysis): AiAnalysis {
  const low = Math.min(a.estimatedMarketPriceLow, a.estimatedMarketPriceHigh);
  const high = Math.max(a.estimatedMarketPriceLow, a.estimatedMarketPriceHigh);
  const hashtags = Array.from(
    new Set(
      a.hashtags
        .map((h) => h.trim().replace(/\s+/g, ''))
        .filter(Boolean)
        .map((h) => (h.startsWith('#') ? h : `#${h}`)),
    ),
  ).slice(0, 12);
  const price = Math.round(a.recommendedSellingPrice);
  const marketingCaptionHindi =
    a.marketingCaptionHindi?.trim() ||
    `✨ Naya Stock Aa Gaya Hai! ✨\n${a.productName} (${a.material}) — ${a.quality} quality 💯\nSirf ₹${price} mein! Limited stock, book karne ke liye abhi WhatsApp karein 📲`;
  const marketingCaptionBengali =
    a.marketingCaptionBengali?.trim() ||
    `✨ নতুন কালেকশন চলে এসেছে! ✨\n${a.productName} (${a.material}) — দারুণ কোয়ালিটি 💯\nমাত্র ₹${price} টাকায়! স্টক সীমিত, অর্ডার করতে এখনই WhatsApp করুন 📲`;
  return {
    ...a,
    estimatedMarketPriceLow: low,
    estimatedMarketPriceHigh: high,
    marketingCaptionHindi,
    marketingCaptionBengali,
    hashtags,
  };
}

export async function analyzeProduct(input: AnalyzeInput): Promise<AnalyzeResult> {
  if (!features.geminiEnabled) {
    return { analysis: mockAnalysis(input), model: 'mock-vision' };
  }

  const started = Date.now();
  const response = await getClient().models.generateContent({
    model: env.GEMINI_MODEL,
    contents: [
      {
        role: 'user',
        parts: [{ inlineData: { mimeType: input.mimeType, data: input.imageBase64 } }, { text: buildPrompt(input.costPrice) }],
      },
    ],
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: 'application/json',
      responseSchema,
      temperature: 0.4,
      httpOptions: { timeout: env.GEMINI_TIMEOUT_MS },
    },
  });

  const text = response.text;
  if (!text) throw new Error('Gemini returned an empty response');

  const analysis = normaliseAnalysis(aiAnalysisSchema.parse(JSON.parse(text)));
  logger.info(
    { model: env.GEMINI_MODEL, ms: Date.now() - started, product: analysis.productName, tokens: response.usageMetadata?.totalTokenCount },
    'Gemini analysis complete',
  );
  return { analysis, model: env.GEMINI_MODEL };
}

// ---------- Deterministic mock (demo mode, no API key) ----------

const MOCK_CATALOG = [
  { productName: "Women's Rayon Printed Kurti", category: "Women's Ethnic Wear", material: 'Rayon', tag: 'kurti', combo: 'Pair it with a matching dupatta (cost ~₹120) and sell the set for ₹{combo} - customers love ready-to-wear sets.' },
  { productName: 'Banarasi Silk Blend Saree', category: 'Sarees', material: 'Art Silk (Silk blend)', tag: 'saree', combo: 'Offer a free fall-pico + blouse stitching coupon on purchases above ₹{combo} to close the sale faster.' },
  { productName: "Men's Slim Fit Cotton Shirt", category: "Men's Casual Wear", material: 'Cotton', tag: 'shirt', combo: 'Buy any 2 shirts for ₹{combo} - bundle discount moves stock faster and lifts order value.' },
  { productName: "Women's PU Leather Handbag", category: 'Bags & Accessories', material: 'PU Leather', tag: 'handbag', combo: 'Bundle with a matching wallet and sell the combo at ₹{combo} - perfect gifting offer.' },
  { productName: 'Kids Cotton Frock', category: 'Kidswear', material: 'Cotton Hosiery', tag: 'kidswear', combo: 'Run a "Siblings Offer": 2 frocks for ₹{combo} with a free hair clip set.' },
  { productName: 'Double Bedsheet with 2 Pillow Covers', category: 'Home Furnishing', material: 'Glace Cotton', tag: 'bedsheet', combo: 'Bundle 2 bedsheets for ₹{combo} as a festive "Ghar Sajao" combo.' },
];

/** Same image + cost => same answer (stable demos and tests). */
export function mockAnalysis({ imageBase64, costPrice }: AnalyzeInput): AiAnalysis {
  const digest = createHash('sha256').update(imageBase64.slice(0, 4096)).update(String(costPrice)).digest();
  const item = MOCK_CATALOG[digest[0] % MOCK_CATALOG.length];
  const multiplier = 1.25 + (digest[1] / 255) * 0.85; // 1.25x - 2.10x
  const qualityScore = 4 + (digest[2] % 6); // 4..9
  const quality = qualityScore >= 9 ? 'Premium' : qualityScore >= 7 ? 'High' : qualityScore >= 5 ? 'Medium' : 'Low';
  const selling = Math.max(49, Math.round(costPrice * multiplier));
  const demand = (['Low', 'Medium', 'High', 'High', 'Medium'] as const)[digest[3] % 5];
  const combo = Math.round(selling * 1.8);

  return {
    productName: item.productName,
    category: item.category,
    material: item.material,
    quality,
    qualityScore,
    estimatedMarketPriceLow: Math.round(selling * 0.85),
    estimatedMarketPriceHigh: Math.round(selling * 1.2),
    recommendedSellingPrice: selling,
    demandLevel: demand,
    reasoning: `[Demo mode - add GEMINI_API_KEY for real vision] ${quality} quality ${item.material.toLowerCase()} with ${demand.toLowerCase()} demand in local and online markets.`,
    marketingCaption: `✨ New Arrival Alert! ✨\n${item.productName} — ${item.material}, ${quality.toLowerCase()} finish 💯\nOnly ₹${selling}! Limited pieces available — WhatsApp now to book 📲`,
    marketingCaptionHindi: `✨ Naya Stock Aa Gaya Hai! ✨\n${item.productName} (${item.material}) — ${quality} quality 💯\nSirf ₹${selling} mein! Limited stock, book karne ke liye abhi WhatsApp karein 📲`,
    marketingCaptionBengali: `✨ নতুন কালেকশন চলে এসেছে! ✨\n${item.productName} (${item.material}) — দারুণ কোয়ালিটি 💯\nমাত্র ₹${selling} টাকায়! স্টক সীমিত, অর্ডার করতে এখনই WhatsApp করুন 📲`,
    hashtags: [`#${item.tag}`, '#newarrival', '#shoplocal', '#vocalforlocal', '#resellersindia', '#bestprice', '#whatsappshopping', '#instashop'],
    comboStrategy: item.combo.replace('{combo}', String(combo)),
    confidence: 0.75,
  };
}
