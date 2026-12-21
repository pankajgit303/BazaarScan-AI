/**
 * Observability: GET /health (deep) and GET /health/live (liveness).
 * Returns 503 when a hard dependency (Postgres / Redis) is down so
 * Docker / Kubernetes / load balancers can react.
 */
import { Router } from 'express';
import { env, features } from '../config/env';
import { asyncHandler } from '../lib/http';
import { prisma } from '../lib/prisma';
import { getRedis } from '../lib/redis';
import { getQueueStats } from '../queue/queues';

type Check = { status: 'up' | 'down'; latencyMs?: number; error?: string };

async function timed(fn: () => Promise<unknown>, timeoutMs = 3_000): Promise<Check> {
  const started = Date.now();
  try {
    await Promise.race([
      fn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error(`timeout after ${timeoutMs}ms`)), timeoutMs)),
    ]);
    return { status: 'up', latencyMs: Date.now() - started };
  } catch (err) {
    return { status: 'down', latencyMs: Date.now() - started, error: (err as Error).message };
  }
}

export const healthRouter = Router();

healthRouter.get('/live', (_req, res) => {
  res.json({ status: 'ok', uptime: Math.round(process.uptime()) });
});

healthRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [database, redis] = await Promise.all([
      timed(() => prisma.$queryRaw`SELECT 1`),
      timed(async () => {
        const r = getRedis();
        if (r.status === 'wait') await r.connect();
        return r.ping();
      }),
    ]);

    let queues: unknown = null;
    if (redis.status === 'up') queues = await getQueueStats().catch(() => null);

    const healthy = database.status === 'up' && redis.status === 'up';
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      version: env.APP_VERSION,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      checks: {
        api: { status: 'up' },
        database,
        redis,
        gemini: { status: features.geminiEnabled ? 'configured' : 'mock-mode', model: env.GEMINI_MODEL },
        whatsapp: {
          status: features.whatsappEnabled ? 'configured' : 'simulator-only',
          signatureVerification: features.signatureCheck,
        },
      },
      queues,
    });
  }),
);
