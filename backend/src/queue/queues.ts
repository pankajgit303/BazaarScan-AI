/**
 * BullMQ queues (producers). Queues are created lazily so importing this module
 * never opens a Redis connection (keeps tests and CLI tools fast).
 *
 *  - whatsapp-inbound : raw Meta webhook messages (media download + routing)
 *  - scan-analysis    : Gemini vision + profit engine (rate-limited)
 *  - daily-reports    : scheduled daily profit summaries
 *  - broadcasts       : rate-limited WhatsApp Cloud API broadcast campaigns
 */
import { Queue, type JobsOptions } from 'bullmq';
import { env } from '../config/env';
import { getRedis } from '../lib/redis';
import type { WaInboundMessage } from '../services/whatsapp.service';

export const QUEUE_NAMES = {
  inbound: 'whatsapp-inbound',
  analysis: 'scan-analysis',
  reports: 'daily-reports',
  broadcasts: 'broadcasts',
} as const;

export interface InboundJobData {
  message: WaInboundMessage;
  contactName?: string;
}
export interface AnalysisJobData {
  scanId: string;
}
export interface ReportJobData {
  force?: boolean;
  trigger: 'cron' | 'manual';
}
export interface BroadcastJobData {
  broadcastId: string;
  userPhone: string;
  recipients: Array<{ name: string; phone: string }>;
  message: string;
}

const defaultJobOptions: JobsOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 3_000 },
  removeOnComplete: { age: 24 * 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600, count: 5000 },
};

const queues = new Map<string, Queue>();

function getQueue<T>(name: string): Queue<T> {
  let q = queues.get(name);
  if (!q) {
    q = new Queue(name, { connection: getRedis(), defaultJobOptions, prefix: 'bazaarscan' });
    queues.set(name, q);
  }
  return q as Queue<T>;
}

export const getInboundQueue = () => getQueue<InboundJobData>(QUEUE_NAMES.inbound);
export const getAnalysisQueue = () => getQueue<AnalysisJobData>(QUEUE_NAMES.analysis);
export const getReportQueue = () => getQueue<ReportJobData>(QUEUE_NAMES.reports);
export const getBroadcastQueue = () => getQueue<BroadcastJobData>(QUEUE_NAMES.broadcasts);

/** jobId = WhatsApp message id => Meta's webhook retries are de-duplicated for free. */
export async function enqueueInboundMessage(data: InboundJobData): Promise<void> {
  await getInboundQueue().add('inbound-message', data, { jobId: `wa-${data.message.id}` });
}

export async function enqueueScanAnalysis(scanId: string): Promise<void> {
  await getAnalysisQueue().add('analyze-scan', { scanId }, { jobId: `scan-${scanId}` });
}

export async function enqueueDailyReports(force = false): Promise<void> {
  await getReportQueue().add('send-daily-reports', { force, trigger: 'manual' });
}

export async function enqueueBroadcast(data: BroadcastJobData): Promise<void> {
  await getBroadcastQueue().add('send-broadcast', data, { jobId: `bc-${data.broadcastId}` });
}

/** Registers (idempotently) the repeatable daily-report cron in Redis. Safe with N workers. */
export async function scheduleDailyReports(): Promise<void> {
  await getReportQueue().upsertJobScheduler(
    'daily-profit-report',
    { pattern: env.DAILY_REPORT_CRON, tz: env.REPORT_TIMEZONE },
    { name: 'send-daily-reports', data: { trigger: 'cron' } },
  );
}

export async function getQueueStats() {
  const entries = await Promise.all(
    [getInboundQueue(), getAnalysisQueue(), getReportQueue(), getBroadcastQueue()].map(async (q) => [
      q.name,
      await q.getJobCounts('waiting', 'active', 'delayed', 'failed'),
    ] as const),
  );
  return Object.fromEntries(entries);
}

export async function closeQueues(): Promise<void> {
  await Promise.all([...queues.values()].map((q) => q.close()));
  queues.clear();
}
