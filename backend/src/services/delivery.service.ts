/**
 * Outbound delivery: every reply is persisted (so the Simulator & dashboard can show it),
 * pushed to live SSE subscribers, and - when appropriate - sent through WhatsApp Cloud API.
 */
import type { Channel, User } from '@prisma/client';
import { features } from '../config/env';
import { publishUserEvent } from '../lib/events';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { maskPhone } from '../utils/phone';
import { serializeMessage } from './scan.service';
import { sendText } from './whatsapp.service';

const SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;

export const withinServiceWindow = (user: Pick<User, 'lastInboundAt'>): boolean =>
  !!user.lastInboundAt && Date.now() - user.lastInboundAt.getTime() < SERVICE_WINDOW_MS;

export interface DeliverInput {
  user: Pick<User, 'id' | 'phone' | 'lastInboundAt'>;
  channel: Channel;
  body: string;
  scanId?: string;
}

export async function deliver({ user, channel, body, scanId }: DeliverInput): Promise<void> {
  const saved = await prisma.message.create({
    data: { userId: user.id, direction: 'OUTBOUND', channel, body, scanId },
  });

  publishUserEvent(user.phone, 'message.created', serializeMessage(saved));

  // Simulator messages never leave the system.
  if (channel === 'SIMULATOR' || !features.whatsappEnabled) return;

  // WHATSAPP: always reply (user just messaged us).
  // WEB (PWA scanner): mirror to the linked WhatsApp number if the 24h window is open.
  if (channel === 'WHATSAPP' || (channel === 'WEB' && withinServiceWindow(user))) {
    try {
      await sendText(user.phone, body);
    } catch (err) {
      logger.error({ err: (err as Error).message, to: maskPhone(user.phone), channel }, 'WhatsApp delivery failed');
      if (channel === 'WHATSAPP') throw err; // let BullMQ retry real WhatsApp conversations
    }
  }
}
