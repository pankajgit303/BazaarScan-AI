/**
 * Real-Time Server-Sent Events (SSE) stream:
 *  GET /api/events/:phone
 *
 * Pushes instant `scan.updated`, `message.created`, and `broadcast.updated` events
 * to connected clients without aggressive polling.
 */
import { Router } from 'express';
import { subscribeUserEvents } from '../lib/events';
import { HttpError } from '../lib/http';
import { normalizePhone } from '../utils/phone';

export const eventsRouter = Router();

eventsRouter.get('/:phone', (req, res, next) => {
  const phone = normalizePhone(req.params.phone);
  if (!phone) {
    next(new HttpError(400, 'Invalid WhatsApp number', 'ValidationError'));
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  // Disable Nginx / proxy response buffering for real-time SSE frames
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const writeEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  writeEvent('connected', { phone, ts: new Date().toISOString() });

  const unsubscribe = subscribeUserEvents(phone, (envelope) => {
    writeEvent(envelope.event, envelope.data);
  });

  // Keep-alive comment every 25s so proxies (Render/Nginx) keep the socket open
  const heartbeat = setInterval(() => {
    res.write(': ping\n\n');
  }, 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
    res.end();
  });
});
