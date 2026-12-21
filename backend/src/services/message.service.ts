/**
 * Inbound conversation router - identical logic for real WhatsApp and the Simulator.
 *
 *   photo + "Cost: 450"  -> create scan, enqueue AI analysis, send "scanning…" ack
 *   photo without cost   -> ask for cost price
 *   "REPORT" / "hisaab"  -> today's profit summary
 *   "SOLD 749"           -> mark the latest unsold scan as sold
 *   anything else        -> help menu
 */
import type { Channel, ScanSource } from '@prisma/client';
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
import { createScanAndEnqueue, markScanSold, upsertUserByPhone } from './scan.service';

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

  await prisma.message.create({
    data: {
      userId: user.id,
      direction: 'INBOUND',
      channel: msg.channel,
      body: msg.text?.trim() || (msg.image ? '📷 Photo' : ''),
      imagePath: msg.image?.filename,
      waMessageId: msg.externalId,
    },
  });

  const reply = (body: string, scanId?: string) => deliver({ user, channel: msg.channel, body, scanId });

  // ---- Photo flow ----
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

  // ---- REPORT ----
  if (REPORT_RE.test(text)) {
    const summary = await getDailySummary(user.id);
    await reply(formatDailySummary(summary, "📊 *Today's Hisaab*"));
    return user;
  }

  // ---- SOLD <price> ----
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

  // ---- Fallback: help ----
  await reply(formatHelp(user.name));
  return user;
}

/** Used when a photo arrives but could not be stored. */
export async function discardImage(filename?: string) {
  await deleteImage(filename);
}
