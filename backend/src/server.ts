/**
 * API entry point. Optionally embeds the BullMQ workers (RUN_WORKER_IN_API=true)
 * for single-container deployments; in docker-compose a separate `worker` service is used.
 */
import type { Worker } from 'bullmq';
import { createApp } from './app';
import { env, features } from './config/env';
import { closeEventBus } from './lib/events';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { closeRedis } from './lib/redis';
import { closeQueues } from './queue/queues';
import { startWorkers, stopWorkers } from './queue/workers';

async function main() {
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        gemini: features.geminiEnabled ? `live (${env.GEMINI_MODEL})` : 'mock',
        whatsapp: features.whatsappEnabled ? 'live' : 'simulator-only',
        embeddedWorker: env.RUN_WORKER_IN_API,
      },
      '🚀 BazaarScan AI API listening',
    );
  });
  server.keepAliveTimeout = 65_000; // > Nginx keepalive_timeout

  let workers: Worker[] = [];
  if (env.RUN_WORKER_IN_API) workers = await startWorkers();

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down gracefully…');
    const force = setTimeout(() => process.exit(1), 15_000).unref();
    server.close();
    await stopWorkers(workers).catch(() => undefined);
    await closeQueues().catch(() => undefined);
    await closeEventBus();
    await closeRedis();
    await prisma.$disconnect();
    clearTimeout(force);
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

process.on('unhandledRejection', (reason) => logger.error({ reason }, 'Unhandled promise rejection'));

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start API');
  process.exit(1);
});
