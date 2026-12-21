/**
 * Localized WhatsApp sales caption helper (English / Hindi-Hinglish / Bengali).
 * Uses the AI-generated caption when available, and falls back to a crisp
 * localized template for older scans created before multilingual columns existed.
 */
import { formatINR } from './format';
import type { Scan } from './types';

export type CaptionLang = 'en' | 'hi' | 'bn';

export function getLocalizedCaption(scan: Scan, lang: CaptionLang): string {
  const name = scan.productName ?? 'New Arrival';
  const material = scan.material ? ` (${scan.material})` : '';
  const price = formatINR(scan.suggestedPrice ?? scan.costPrice);

  if (lang === 'hi') {
    if (scan.captionHindi?.trim()) return scan.captionHindi.trim();
    return `✨ Naya Stock Aa Gaya Hai! ✨\n${name}${material} — ${scan.quality ?? 'Best'} quality 💯\nSirf ${price} mein! Limited stock, book karne ke liye abhi WhatsApp karein 📲`;
  }

  if (lang === 'bn') {
    if (scan.captionBengali?.trim()) return scan.captionBengali.trim();
    return `✨ নতুন কালেকশন চলে এসেছে! ✨\n${name}${material} — দারুণ কোয়ালিটি 💯\nমাত্র ${price} টাকায়! স্টক সীমিত, অর্ডার করতে এখনই WhatsApp করুন 📲`;
  }

  if (scan.marketingCaption?.trim()) return scan.marketingCaption.trim();
  return `✨ New Arrival Alert! ✨\n${name}${material} — ${scan.quality ?? 'Great'} quality 💯\nOnly ${price}! Limited stock — WhatsApp now to order 📲`;
}
