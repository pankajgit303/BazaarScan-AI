/**
 * Inbound conversation router - identical logic for real WhatsApp and the Simulator.
 */
import type { Channel, ScanSource } from '@prisma/client';
import { publishUserEvent } from '../lib/events';
import { prisma } from '../lib/prisma';
import { deleteImage } from '../lib/storage';
import { parseCostPrice } from '../utils/parseCost';
import { deliver } from './delivery.service';
import {
  formatAskCost,
  formatDailySummary,
  formatHelp,
  formatNothingToMarkSold,
  formatQueued,
  formatSold,
} from './formatter';
import { getDailySummary } from './report.service';
import { createScanAndEnqueue, markScanSold, serializeMessage, upsertUserByPhone } from './scan.service';

export interface InboundMessage {
  channel: Extract<Channel, 'WHATSAPP' | 'SIMULATOR'>;
  phone: string;
  name?: string | null;
  text?: string | null;
  image?: { filename: string; mimeType: string };
  externalId?: string;
}

const REPORT_RE = /^\s*(report|today|summary|hisaab|hisab|profit)\b/i;
const SOLD_RE = /^\s*sold\s*[:-]?\s*(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i;

export async function handleInbound(msg: InboundMessage) {
  const user = await upsertUserByPhone(msg.phone, { name: msg.name, channel: msg.channel, inbound: true });

  const savedInbound = await prisma.message.create({
    data: {
      userId: user.id,
      direction: 'INBOUND',
      channel: msg.channel,
      body: msg.text?.trim() || (msg.image ? '📷 Photo' : ''),
      imagePath: msg.image?.filename,
      waMessageId: msg.externalId,
    },
  });

  publishUserEvent(user.phone, 'message.created', serializeMessage(savedInbound));

  const reply = (body: string, scanId?: string) => deliver({ user, channel: msg.channel, body, scanId });

  if (msg.image) {
    const cost = parseCostPrice(msg.text);
    if (cost === null) {
      await reply(formatAskCost());
      return user;
    }
    const source: ScanSource = msg.channel;
    const scan = await createScanAndEnqueue({
      userId: user.id,
      source,
      costPrice: cost,
      imagePath: msg.image.filename,
      mimeType: msg.image.mimeType,
      waMessageId: msg.externalId,
    });
    await reply(formatQueued(cost), scan.id);
    return user;
  }

  const text = msg.text?.trim() ?? '';

  if (REPORT_RE.test(text)) {
    const summary = await getDailySummary(user.id);
    await reply(formatDailySummary(summary, "📊 *Today's Hisaab*"));
    return user;
  }

  const sold = text.match(SOLD_RE);
  if (sold) {
    const soldPrice = Number.parseFloat(sold[1].replace(/,/g, ''));
    const latest = await prisma.scan.findFirst({
      where: { userId: user.id, status: 'COMPLETED', isSold: false },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest) {
      await reply(formatNothingToMarkSold());
      return user;
    }
    const { scan, profit } = await markScanSold(latest.id, soldPrice);
    await reply(formatSold(scan.productName ?? 'item', soldPrice, profit), scan.id);
    return user;
  }

  await reply(formatHelp(user.name));
  return user;
}

export async function discardImage(filename?: string) {
  await deleteImage(filename);
}
