/**
 * Real-time phone-scoped event bus for Server-Sent Events (SSE).
 *
 * Uses a single shared Redis Pub/Sub subscriber per API instance (Upstash-friendly)
 * so separate worker containers can push instant updates to connected browsers.
 * Falls back gracefully to an in-process EventEmitter if Redis is unavailable.
 */
import { EventEmitter } from 'node:events';
import type IORedis from 'ioredis';
import { logger } from './logger';
import { createRedisConnection, getRedis } from './redis';

const CHANNEL = 'bazaarscan:sse-events';

export type SseEventType = 'scan.updated' | 'message.created' | 'broadcast.updated';

export interface SseEnvelope {
  phone: string;
  event: SseEventType;
  data: unknown;
  ts: string;
}

const localBus = new EventEmitter();
localBus.setMaxListeners(500);

let subscriber: IORedis | undefined;
let subscriberReady = false;

function ensureSubscriber(): void {
  if (subscriber || process.env.NODE_ENV === 'test') return;
  try {
    subscriber = createRedisConnection('sse-sub');
    subscriber.on('message', (_channel, raw) => {
      try {
        const msg = JSON.parse(raw) as SseEnvelope;
        localBus.emit(msg.phone, msg);
      } catch {
        // ignore malformed payload
      }
    });
    subscriber
      .subscribe(CHANNEL)
      .then(() => {
        subscriberReady = true;
      })
      .catch((err) => {
        logger.warn({ err: (err as Error).message }, 'SSE Redis subscribe failed - using local bus only');
      });
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'SSE subscriber init failed');
  }
}

/** Publishes an event to all SSE listeners subscribed to `phone`. Never throws. */
export function publishUserEvent(phone: string, event: SseEventType, data: unknown): void {
  const envelope: SseEnvelope = { phone, event, data, ts: new Date().toISOString() };
  if (process.env.NODE_ENV === 'test') {
    localBus.emit(phone, envelope);
    return;
  }

  // Publish via Redis so cross-process workers reach API SSE streams.
  try {
    const redis = getRedis();
    void redis.publish(CHANNEL, JSON.stringify(envelope)).catch(() => {
      localBus.emit(phone, envelope);
    });
    // If subscriber isn't connected yet (e.g. embedded worker), also emit locally.
    if (!subscriberReady) localBus.emit(phone, envelope);
  } catch {
    localBus.emit(phone, envelope);
  }
}

/** Subscribes to live events for `phone`. Returns an unsubscribe function. */
export function subscribeUserEvents(phone: string, listener: (msg: SseEnvelope) => void): () => void {
  ensureSubscriber();
  localBus.on(phone, listener);
  return () => {
    localBus.off(phone, listener);
  };
}

export async function closeEventBus(): Promise<void> {
  if (subscriber) {
    await subscriber.quit().catch(() => undefined);
    subscriber = undefined;
    subscriberReady = false;
  }
}
