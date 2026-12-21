import { createHmac } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { verifyWebhookSignature } from '../src/services/whatsapp.service';

// Replace the queue layer so no Redis is needed (vi.hoisted runs before imports).
const { enqueueInboundMessage } = vi.hoisted(() => ({ enqueueInboundMessage: vi.fn() }));
vi.mock('../src/queue/queues', () => ({
  enqueueInboundMessage: (...args: unknown[]) => enqueueInboundMessage(...args),
  enqueueScanAnalysis: vi.fn(),
  enqueueDailyReports: vi.fn(),
  enqueueBroadcast: vi.fn(),
  getQueueStats: vi.fn().mockResolvedValue({}),
}));


const app = createApp();
const SECRET = 'test-app-secret';
const sign = (body: string) => `sha256=${createHmac('sha256', SECRET).update(body).digest('hex')}`;

const payload = {
  object: 'whatsapp_business_account',
  entry: [
    {
      id: 'WABA_ID',
      changes: [
        {
          field: 'messages',
          value: {
            messaging_product: 'whatsapp',
            metadata: { display_phone_number: '15550000000', phone_number_id: '123' },
            contacts: [{ wa_id: '919876543210', profile: { name: 'Ramesh' } }],
            messages: [
              {
                from: '919876543210',
                id: 'wamid.TEST1',
                timestamp: '1766300000',
                type: 'image',
                image: { id: 'MEDIA1', mime_type: 'image/jpeg', caption: 'Cost: 450' },
              },
            ],
          },
        },
      ],
    },
  ],
};

describe('GET /webhook (verification)', () => {
  it('echoes hub.challenge with the right verify token', async () => {
    const res = await request(app)
      .get('/webhook')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'test-verify-token', 'hub.challenge': '12345' });
    expect(res.status).toBe(200);
    expect(res.text).toBe('12345');
  });

  it('rejects a wrong verify token', async () => {
    const res = await request(app)
      .get('/webhook')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'nope', 'hub.challenge': '12345' });
    expect(res.status).toBe(403);
  });
});

describe('POST /webhook (messages)', () => {
  beforeEach(() => {
    enqueueInboundMessage.mockReset();
    enqueueInboundMessage.mockResolvedValue(undefined);
  });

  it('rejects requests with an invalid signature', async () => {
    const res = await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', 'sha256=deadbeef')
      .send(JSON.stringify(payload));
    expect(res.status).toBe(401);
    expect(enqueueInboundMessage).not.toHaveBeenCalled();
  });

  it('enqueues messages and ACKs immediately with a valid signature', async () => {
    const body = JSON.stringify(payload);
    const res = await request(app)
      .post('/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', sign(body))
      .send(body);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true, enqueued: 1 });
    expect(enqueueInboundMessage).toHaveBeenCalledWith({
      message: payload.entry[0].changes[0].value.messages[0],
      contactName: 'Ramesh',
    });
  });

  it('returns 404 for non-WhatsApp objects', async () => {
    const body = JSON.stringify({ object: 'page' });
    const res = await request(app).post('/webhook').set('Content-Type', 'application/json').set('X-Hub-Signature-256', sign(body)).send(body);
    expect(res.status).toBe(404);
  });
});

describe('verifyWebhookSignature', () => {
  it('validates HMAC-SHA256 signatures', () => {
    const raw = Buffer.from('{"a":1}');
    expect(verifyWebhookSignature(raw, sign('{"a":1}'), SECRET)).toBe(true);
    expect(verifyWebhookSignature(raw, sign('{"a":2}'), SECRET)).toBe(false);
    expect(verifyWebhookSignature(raw, undefined, SECRET)).toBe(false);
  });
});

describe('misc routes', () => {
  it('liveness probe responds', async () => {
    const res = await request(app).get('/health/live');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('unknown routes return JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('NotFound');
  });
});
