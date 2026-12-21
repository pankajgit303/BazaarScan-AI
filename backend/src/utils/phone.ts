/**
 * Phone numbers are account IDs. We store E.164 digits without "+", exactly
 * like WhatsApp sends them in `messages[].from` (e.g. 919876543210).
 */
export function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string' && typeof input !== 'number') return null;
  let digits = String(input).replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length === 10) digits = `91${digits}`; // default to India (+91)
  if (digits.length < 11 || digits.length > 15) return null;
  return digits;
}

export const maskPhone = (phone: string): string =>
  phone.length > 6 ? `${phone.slice(0, 4)}****${phone.slice(-3)}` : '****';
