/**
 * Redis connections.
 * BullMQ requires `maxRetriesPerRequest: null` for blocking worker connections.
 */
import IORedis, { type RedisOptions } from 'ioredis';
import { env } from '../config/env';
import { logger } from './logger';

const baseOptions: RedisOptions = {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  lazyConnect: true,
};

/** Creates a dedicated connection (BullMQ workers each need their own). */
export function createRedisConnection(name = 'bullmq'): IORedis {
  const conn = new IORedis(env.REDIS_URL, { ...baseOptions, connectionName: `bazaarscan:${name}` });
  conn.on('error', (err) => logger.error({ err: err.message, conn: name }, 'Redis connection error'));
  return conn;
}

let shared: IORedis | undefined;

/** Shared connection for queues (producers) and health checks. */
export function getRedis(): IORedis {
  if (!shared) shared = createRedisConnection('shared');
  return shared;
}

export async function closeRedis(): Promise<void> {
  if (shared) {
    await shared.quit().catch(() => undefined);
    shared = undefined;
  }
}
