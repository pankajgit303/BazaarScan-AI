/**
 * Users (phone = account) and scans: creation, enqueueing and API serialisation.
 */
import type { Channel, Message, Prisma, Scan, ScanSource, User } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { imageUrl } from '../lib/storage';
import { toNumber, toNumberOrNull } from '../lib/money';
import { enqueueScanAnalysis } from '../queue/queues';

export async function upsertUserByPhone(
  phone: string,
  opts: { name?: string | null; channel: Channel; inbound?: boolean },
): Promise<User> {
  const now = new Date();
  return prisma.user.upsert({
    where: { phone },
    create: {
      phone,
      name: opts.name ?? undefined,
      lastChannel: opts.channel,
      lastInboundAt: opts.inbound && opts.channel === 'WHATSAPP' ? now : undefined,
    },
    update: {
      ...(opts.name ? { name: opts.name } : {}),
      lastChannel: opts.channel,
      ...(opts.inbound && opts.channel === 'WHATSAPP' ? { lastInboundAt: now } : {}),
    },
  });
}

export async function findUserByPhone(phone: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { phone } });
}

export interface CreateScanInput {
  userId: string;
  source: ScanSource;
  costPrice: number;
  imagePath: string;
  mimeType: string;
  waMessageId?: string;
}

/** Persists a QUEUED scan and hands it to the BullMQ analysis queue. */
export async function createScanAndEnqueue(input: CreateScanInput): Promise<Scan> {
  const scan = await prisma.scan.create({
    data: {
      userId: input.userId,
      source: input.source,
      costPrice: input.costPrice,
      imagePath: input.imagePath,
      mimeType: input.mimeType,
      waMessageId: input.waMessageId,
    },
  });
  await enqueueScanAnalysis(scan.id);
  return scan;
}

export function serializeScan(scan: Scan) {
  return {
    id: scan.id,
    source: scan.source,
    status: scan.status,
    imageUrl: imageUrl(scan.imagePath),
    costPrice: toNumber(scan.costPrice),
    productName: scan.productName,
    category: scan.category,
    material: scan.material,
    quality: scan.quality,
    qualityScore: scan.qualityScore,
    demandLevel: scan.demandLevel,
    marketPriceLow: toNumberOrNull(scan.marketPriceLow),
    marketPriceHigh: toNumberOrNull(scan.marketPriceHigh),
    suggestedPrice: toNumberOrNull(scan.suggestedPrice),
    netProfit: toNumberOrNull(scan.netProfit),
    marginPct: toNumberOrNull(scan.marginPct),
    recommendation: scan.recommendation,
    reasoning: scan.reasoning,
    verdictReasons: scan.verdictReasons,
    marketingCaption: scan.marketingCaption,
    hashtags: scan.hashtags,
    comboStrategy: scan.comboStrategy,
    aiModel: scan.aiModel,
    aiConfidence: scan.aiConfidence,
    isSold: scan.isSold,
    soldPrice: toNumberOrNull(scan.soldPrice),
    soldAt: scan.soldAt,
    error: scan.error,
    createdAt: scan.createdAt,
    completedAt: scan.completedAt,
  };
}

export type SerializedScan = ReturnType<typeof serializeScan>;

export function serializeMessage(m: Message) {
  return {
    id: m.id,
    direction: m.direction,
    channel: m.channel,
    body: m.body,
    imageUrl: imageUrl(m.imagePath),
    scanId: m.scanId,
    createdAt: m.createdAt,
  };
}

/** Marks a scan sold and returns realised profit. */
export async function markScanSold(scanId: string, soldPrice: number): Promise<{ scan: Scan; profit: number }> {
  const scan = await prisma.scan.update({
    where: { id: scanId },
    data: { isSold: true, soldPrice, soldAt: new Date() } satisfies Prisma.ScanUpdateInput,
  });
  return { scan, profit: soldPrice - toNumber(scan.costPrice) };
}
