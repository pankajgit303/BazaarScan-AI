/**
 * Centralised, validated configuration.
 * Every value comes from environment variables (see /.env.example).
 * The app fails fast on startup if something is malformed.
 */
import 'dotenv/config';
import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0'])
  .default('false')
  .transform((v) => v === 'true' || v === '1');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  APP_VERSION: z.string().default('1.0.0'),

  // Infrastructure
  DATABASE_URL: z.string().default('postgresql://bazaarscan:bazaarscan@localhost:5432/bazaarscan?schema=public'),
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // Google Gemini
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
  /** Max Gemini calls per minute across all workers (BullMQ rate limiter). */
  GEMINI_MAX_RPM: z.coerce.number().int().positive().default(60),

  // Meta WhatsApp Cloud API
  WHATSAPP_TOKEN: z.string().default(''),
  WHATSAPP_PHONE_NUMBER_ID: z.string().default(''),
  WHATSAPP_VERIFY_TOKEN: z.string().default('bazaarscan-verify-token'),
  WHATSAPP_APP_SECRET: z.string().default(''),
  WHATSAPP_API_VERSION: z.string().default('v21.0'),
  /** Optional approved template used for daily reports outside the 24h service window. */
  WHATSAPP_REPORT_TEMPLATE: z.string().default(''),
  WHATSAPP_TEMPLATE_LANG: z.string().default('en'),

  // HTTP
  CORS_ORIGIN: z.string().default('*'),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(300),
  ADMIN_API_KEY: z.string().default(''),

  // Uploads
  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(8),

  // Workers & scheduling
  RUN_WORKER_IN_API: bool,
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(4),
  DAILY_REPORT_CRON: z.string().default('0 21 * * *'),
  REPORT_TIMEZONE: z.string().default('Asia/Kolkata'),
  /** UTC offset (minutes) used to compute "today" for reports. India = +330 (no DST). */
  REPORT_UTC_OFFSET_MINUTES: z.coerce.number().int().default(330),

  // Profit engine thresholds
  MIN_MARGIN_PCT: z.coerce.number().min(0).max(100).default(25),
  MIN_PROFIT_INR: z.coerce.number().min(0).default(50),
});

// Treat empty strings (e.g. `FOO=` or compose `${FOO:-}`) as "unset" so defaults apply.
const cleaned = Object.fromEntries(
  Object.entries(process.env).filter(([, v]) => v !== undefined && v !== ''),
);

const parsed = schema.safeParse(cleaned);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('❌ Invalid environment configuration', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const features = {
  geminiEnabled: env.GEMINI_API_KEY.length > 0,
  whatsappEnabled: env.WHATSAPP_TOKEN.length > 0 && env.WHATSAPP_PHONE_NUMBER_ID.length > 0,
  signatureCheck: env.WHATSAPP_APP_SECRET.length > 0,
};
