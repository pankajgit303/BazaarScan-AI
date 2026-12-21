/**
 * Structured JSON logging (pino). Pretty output in development,
 * newline-delimited JSON in production (ready for Loki / ELK / CloudWatch).
 */
import pino from 'pino';
import { env } from '../config/env';

export const logger = pino({
  level: env.LOG_LEVEL,
  base: { service: 'bazaarscan-backend', env: env.NODE_ENV, version: env.APP_VERSION },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: ['req.headers.authorization', 'req.headers["x-admin-key"]', 'req.headers["x-hub-signature-256"]', '*.token', '*.apiKey'],
    censor: '[REDACTED]',
  },
  ...(env.NODE_ENV === 'development'
    ? { transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } } }
    : {}),
});

export type Logger = typeof logger;
