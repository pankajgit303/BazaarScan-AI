/**
 * Extracts the cost price from a free-text WhatsApp caption.
 * Supports: "Cost: 450", "cost 1,200", "CP ₹450", "Rs.450", "₹ 450", "lagat 300", "450", "450/-"
 */
import { round2 } from '../lib/money';

const AMOUNT = String.raw`(\d[\d,]*(?:\.\d{1,2})?)`;
const CURRENCY = String.raw`(?:₹|rs\.?|inr)?`;

const PATTERNS: RegExp[] = [
  // Keyword-led: cost / cost price / cp / buy price / purchase / lagat / khareed / mrp
  new RegExp(
    String.raw`\b(?:cost(?:\s*price)?|c\.?p\.?|buy(?:ing)?(?:\s*price)?|purchase(?:\s*price)?|lagat|khareed|kharid|price)\s*[:=\-–]?\s*${CURRENCY}\s*${AMOUNT}`,
    'i',
  ),
  // Currency-led: ₹450 / Rs 450 / INR 450
  new RegExp(String.raw`(?:₹|\brs\.?|\binr)\s*${AMOUNT}`, 'i'),
  // Bare number caption: "450" or "450/-"
  new RegExp(String.raw`^\s*${AMOUNT}\s*(?:₹|rs\.?|\/-)?\s*$`, 'i'),
];

const MAX_COST = 10_000_000; // ₹1 crore sanity cap

export function parseCostPrice(text?: string | null): number | null {
  if (!text) return null;
  for (const pattern of PATTERNS) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const value = Number.parseFloat(match[1].replace(/,/g, ''));
      if (Number.isFinite(value) && value > 0 && value < MAX_COST) return round2(value);
    }
  }
  return null;
}
