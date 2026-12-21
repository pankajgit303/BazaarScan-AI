/**
 * Starts BullMQ workers. Used by the dedicated worker container (src/worker.ts)
 * or embedded in the API process when RUN_WORKER_IN_API=true.
 */
import { Worker } from 'bullmq';
import { env } from '../config/env';
import { logger } from '../lib/logger';
import { createRedisConnection } from '../lib/redis';
import { processAnalysis, processBroadcast, processInbound, processReports } from './processors';
import { QUEUE_NAMES, scheduleDailyReports } from './queues';

const prefix = 'bazaarscan';

export async function startWorkers(): Promise<Worker[]> {
  const workers: Worker[] = [
    new Worker(QUEUE_NAMES.inbound, processInbound, {
      connection: createRedisConnection('worker-inbound'),
      prefix,
      concurrency: env.WORKER_CONCURRENCY * 2,
    }),
    new Worker(QUEUE_NAMES.analysis, processAnalysis, {
      connection: createRedisConnection('worker-analysis'),
      prefix,
      concurrency: env.WORKER_CONCURRENCY,
      limiter: { max: env.GEMINI_MAX_RPM, duration: 60_000 },
    }),
    new Worker(QUEUE_NAMES.reports, processReports, {
      connection: createRedisConnection('worker-reports'),
      prefix,
      concurrency: 1,
    }),
    new Worker(QUEUE_NAMES.broadcasts, processBroadcast, {
      connection: createRedisConnection('worker-broadcasts'),
      prefix,
      concurrency: 1,
      limiter: { max: 20, duration: 60_000 },
    }),
  ];

  for (const w of workers) {
    w.on('failed', (job, err) =>
      logger.warn({ queue: w.name, jobId: job?.id, attempts: job?.attemptsMade, err: err.message }, 'Job failed'),
    );
    w.on('error', (err) => logger.error({ queue: w.name, err: err.message }, 'Worker error'));
  }

  await scheduleDailyReports();
  logger.info(
    { queues: Object.values(QUEUE_NAMES), concurrency: env.WORKER_CONCURRENCY, dailyReportCron: env.DAILY_REPORT_CRON, tz: env.REPORT_TIMEZONE },
    '👷 Workers started',
  );
  return workers;
}

export async function stopWorkers(workers: Worker[]): Promise<void> {
  await Promise.all(workers.map((w) => w.close()));
}
