/**
 * Meta WhatsApp Cloud API webhook.
 *
 *  GET  /webhook  - one-time verification handshake (hub.challenge echo)
 *  POST /webhook  - incoming messages. We verify the HMAC signature, enqueue each
 *                   message (idempotent by message id) and ACK with 200 immediately.
 *                   Heavy work (media download, Gemini) happens in the worker, so Meta
 *                   never sees a timeout.
 */
import { Router, type Request } from 'express';
import { env, features } from '../config/env';
import { asyncHandler } from '../lib/http';
import { logger } from '../lib/logger';
import { enqueueInboundMessage } from '../queue/queues';
import { verifyWebhookSignature, type WaWebhookPayload } from '../services/whatsapp.service';
import { maskPhone } from '../utils/phone';

export type RawBodyRequest = Request & { rawBody?: Buffer };

export const webhookRouter = Router();

webhookRouter.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === env.WHATSAPP_VERIFY_TOKEN && typeof challenge === 'string') {
    logger.info('✅ WhatsApp webhook verified');
    res.status(200).type('text/plain').send(challenge);
    return;
  }
  logger.warn({ mode }, 'WhatsApp webhook verification failed');
  res.sendStatus(403);
});

webhookRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    if (features.signatureCheck) {
      const ok = verifyWebhookSignature((req as RawBodyRequest).rawBody, req.header('x-hub-signature-256'));
      if (!ok) {
        logger.warn({ ip: req.ip }, 'Rejected webhook with invalid signature');
        res.sendStatus(401);
        return;
      }
    }

    const payload = req.body as WaWebhookPayload;
    if (payload.object !== 'whatsapp_business_account') {
      res.sendStatus(404);
      return;
    }

    let enqueued = 0;
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        for (const message of value.messages ?? []) {
          const contactName = value.contacts?.find((c) => c.wa_id === message.from)?.profile?.name;
          await enqueueInboundMessage({ message, contactName });
          enqueued += 1;
          logger.info({ from: maskPhone(message.from), type: message.type, waId: message.id }, 'Inbound WhatsApp message queued');
        }
        for (const status of value.statuses ?? []) {
          logger.debug({ waId: status.id, status: status.status }, 'WhatsApp delivery status');
        }
      }
    }

    // If Redis is down, enqueue throws -> 500 -> Meta retries later (no message loss).
    res.status(200).json({ received: true, enqueued });
  }),
);
