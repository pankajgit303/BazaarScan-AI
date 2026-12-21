/**
 * Standalone worker entry point (docker-compose `worker` service).
 * Scale horizontally with: docker compose up -d --scale worker=3
 */
import { env, features } from './config/env';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { closeRedis } from './lib/redis';
import { closeQueues } from './queue/queues';
import { startWorkers, stopWorkers } from './queue/workers';

async function main() {
  logger.info(
    { gemini: features.geminiEnabled ? `live (${env.GEMINI_MODEL})` : 'mock', whatsapp: features.whatsappEnabled ? 'live' : 'simulator-only' },
    'Starting BazaarScan AI worker',
  );
  const workers = await startWorkers();

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Worker shutting down…');
    const force = setTimeout(() => process.exit(1), 30_000).unref();
    await stopWorkers(workers); // waits for in-flight jobs
    await closeQueues();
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
  logger.fatal({ err }, 'Failed to start worker');
  process.exit(1);
});
