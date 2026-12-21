/**
 * Users (phone = account) and scans: creation, enqueueing, Udhaar tracking, and API serialisation.
 */
import type { Broadcast, Channel, Customer, Message, PaymentStatus, Prisma, Scan, ScanSource, User } from '@prisma/client';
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
    captionHindi: scan.captionHindi,
    captionBengali: scan.captionBengali,
    hashtags: scan.hashtags,
    comboStrategy: scan.comboStrategy,
    aiModel: scan.aiModel,
    aiConfidence: scan.aiConfidence,
    isSold: scan.isSold,
    soldPrice: toNumberOrNull(scan.soldPrice),
    soldAt: scan.soldAt,
    paymentStatus: scan.paymentStatus,
    customerName: scan.customerName,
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

export function serializeCustomer(c: Customer) {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    tag: c.tag,
    createdAt: c.createdAt,
  };
}

export function serializeBroadcast(b: Broadcast) {
  return {
    id: b.id,
    scanId: b.scanId,
    message: b.message,
    recipientCount: b.recipientCount,
    sentCount: b.sentCount,
    status: b.status,
    createdAt: b.createdAt,
    completedAt: b.completedAt,
  };
}

/** Marks a scan sold (Paid or Udhaar credit) and returns realised profit. */
export async function markScanSold(
  scanId: string,
  soldPrice: number,
  opts: { paymentStatus?: PaymentStatus; customerName?: string | null } = {},
): Promise<{ scan: Scan; profit: number }> {
  const scan = await prisma.scan.update({
    where: { id: scanId },
    data: {
      isSold: true,
      soldPrice,
      soldAt: new Date(),
      paymentStatus: opts.paymentStatus ?? 'PAID',
      customerName: opts.customerName?.trim() || null,
    } satisfies Prisma.ScanUpdateInput,
  });
  return { scan, profit: soldPrice - toNumber(scan.costPrice) };
}

/** Updates payment status (e.g. settling an Udhaar credit sale to PAID). */
export async function updateScanPaymentStatus(scanId: string, paymentStatus: PaymentStatus): Promise<Scan> {
  return prisma.scan.update({
    where: { id: scanId },
    data: { paymentStatus },
  });
}
