/**
 * Meta WhatsApp Cloud API client: send messages, download media, verify webhook signatures.
 * Docs: https://developers.facebook.com/docs/whatsapp/cloud-api
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env, features } from '../config/env';
import { logger } from '../lib/logger';
import { maskPhone } from '../utils/phone';

const graphUrl = (path: string): string => `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${path}`;
const authHeaders = (): Record<string, string> => ({ Authorization: `Bearer ${env.WHATSAPP_TOKEN}` });

/** Shape of an inbound message inside the webhook payload (subset we use). */
export interface WaInboundMessage {
  from: string;
  id: string;
  timestamp: string;
  type: 'text' | 'image' | string;
  text?: { body: string };
  image?: { id: string; mime_type: string; sha256?: string; caption?: string };
}

export interface WaWebhookPayload {
  object?: string;
  entry?: Array<{
    id: string;
    changes?: Array<{
      field: string;
      value: {
        messaging_product?: string;
        metadata?: { display_phone_number: string; phone_number_id: string };
        contacts?: Array<{ wa_id: string; profile?: { name?: string } }>;
        messages?: WaInboundMessage[];
        statuses?: Array<{ id: string; status: string; recipient_id: string }>;
      };
    }>;
  }>;
}

/**
 * Validates `X-Hub-Signature-256: sha256=<hmac>` using the Meta App Secret.
 * Must be computed over the *raw* request body.
 */
export function verifyWebhookSignature(rawBody: Buffer | undefined, header: string | undefined, secret = env.WHATSAPP_APP_SECRET): boolean {
  if (!rawBody || !header?.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const received = header.slice('sha256='.length);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(received, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

async function graphPost(path: string, body: unknown): Promise<unknown> {
  const res = await fetch(graphUrl(path), {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`WhatsApp API ${res.status}: ${JSON.stringify(json)}`);
  }
  return json;
}

/** Free-form text (allowed within the 24h customer-service window). */
export async function sendText(to: string, body: string): Promise<void> {
  if (!features.whatsappEnabled) {
    logger.debug({ to: maskPhone(to) }, 'WhatsApp disabled - outbound message stored only');
    return;
  }
  await graphPost(`${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'text',
    text: { preview_url: false, body: body.slice(0, 4096) },
  });
  logger.info({ to: maskPhone(to) }, 'WhatsApp text sent');
}

/** Pre-approved template (required to message users outside the 24h window). */
export async function sendTemplate(to: string, name: string, bodyParams: string[]): Promise<void> {
  if (!features.whatsappEnabled) return;
  await graphPost(`${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name,
      language: { code: env.WHATSAPP_TEMPLATE_LANG },
      components: [{ type: 'body', parameters: bodyParams.map((text) => ({ type: 'text', text })) }],
    },
  });
  logger.info({ to: maskPhone(to), template: name }, 'WhatsApp template sent');
}

/** Blue ticks - best effort, never throws. */
export async function markAsRead(messageId: string): Promise<void> {
  if (!features.whatsappEnabled) return;
  try {
    await graphPost(`${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, { messaging_product: 'whatsapp', status: 'read', message_id: messageId });
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'Failed to mark WhatsApp message as read');
  }
}

/** Two-step media download: resolve the media URL, then fetch the binary with the token. */
export async function downloadMedia(mediaId: string): Promise<{ buffer: Buffer; mimeType: string }> {
  if (!features.whatsappEnabled) throw new Error('WhatsApp is not configured - cannot download media');

  const metaRes = await fetch(graphUrl(mediaId), { headers: authHeaders(), signal: AbortSignal.timeout(15_000) });
  if (!metaRes.ok) throw new Error(`Media lookup failed: ${metaRes.status}`);
  const meta = (await metaRes.json()) as { url: string; mime_type: string; file_size?: number };

  const fileRes = await fetch(meta.url, { headers: authHeaders(), signal: AbortSignal.timeout(30_000) });
  if (!fileRes.ok) throw new Error(`Media download failed: ${fileRes.status}`);
  const buffer = Buffer.from(await fileRes.arrayBuffer());
  return { buffer, mimeType: meta.mime_type.split(';')[0].trim() };
}
