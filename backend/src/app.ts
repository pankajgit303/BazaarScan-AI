/**
 * Express application factory (no side effects - safe to import in tests).
 */
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { randomUUID } from 'node:crypto';
import { env, features } from './config/env';
import { errorHandler, notFoundHandler } from './lib/http';
import { logger } from './lib/logger';
import { uploadDir } from './lib/storage';
import { broadcastsRouter } from './routes/broadcasts.routes';
import { customersRouter } from './routes/customers.routes';
import { dashboardRouter } from './routes/dashboard.routes';
import { eventsRouter } from './routes/events.routes';
import { healthRouter } from './routes/health.routes';
import { reportsRouter } from './routes/reports.routes';
import { scansRouter } from './routes/scans.routes';
import { simulatorRouter } from './routes/simulator.routes';
import { webhookRouter, type RawBodyRequest } from './routes/webhook.routes';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Nginx

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = (req.headers['x-request-id'] as string) || randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url?.startsWith('/health') ?? false },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',').map((s) => s.trim()) }));

  // Keep the raw body: required for X-Hub-Signature-256 verification.
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = buf;
      },
    }),
  );
  app.use(express.urlencoded({ extended: false }));

  // --- Public infra endpoints ---
  app.use(['/health', '/api/health'], healthRouter);
  app.use('/webhook', webhookRouter);

  // --- App API ---
  app.use(
    '/api',
    rateLimit({ windowMs: 60_000, limit: env.RATE_LIMIT_PER_MINUTE, standardHeaders: 'draft-7', legacyHeaders: false }),
  );
  app.use('/api/uploads', express.static(uploadDir, { maxAge: '7d', immutable: true, fallthrough: false }));
  app.use('/api/simulator', simulatorRouter);
  app.use('/api/scans', scansRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/customers', customersRouter);
  app.use('/api/broadcasts', broadcastsRouter);
  app.use('/api/events', eventsRouter);

  app.get(['/', '/api'], (_req, res) => {
    res.json({
      name: 'BazaarScan AI API',
      version: env.APP_VERSION,
      mode: { gemini: features.geminiEnabled ? 'live' : 'mock', whatsapp: features.whatsappEnabled ? 'live' : 'simulator-only' },
      docs: 'See README.md',
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
