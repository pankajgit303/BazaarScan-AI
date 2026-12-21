/**
 * Daily report endpoints.
 *
 *  GET  /api/reports/daily/:phone        today's summary (JSON)
 *  POST /api/reports/daily/:phone/send   send today's report to this number now (demo button)
 *  POST /api/reports/daily/run           trigger the cron job for everyone (x-admin-key required)
 */
import { Router } from 'express';
import { env } from '../config/env';
import { asyncHandler, HttpError } from '../lib/http';
import { enqueueDailyReports } from '../queue/queues';
import { getDailySummary, sendDailyReport } from '../services/report.service';
import { findUserByPhone } from '../services/scan.service';
import { normalizePhone } from '../utils/phone';

export const reportsRouter = Router();

reportsRouter.post(
  '/daily/run',
  asyncHandler(async (req, res) => {
    if (!env.ADMIN_API_KEY || req.header('x-admin-key') !== env.ADMIN_API_KEY) {
      throw new HttpError(401, 'Admin key required', 'Unauthorized');
    }
    await enqueueDailyReports(req.query.force === 'true');
    res.status(202).json({ ok: true, message: 'Daily report job enqueued' });
  }),
);

async function requireUser(rawPhone: string) {
  const phone = normalizePhone(rawPhone);
  if (!phone) throw new HttpError(400, 'Invalid WhatsApp number', 'ValidationError');
  const user = await findUserByPhone(phone);
  if (!user) throw new HttpError(404, 'No account for this number yet - scan a product first', 'NotFound');
  return user;
}

reportsRouter.get(
  '/daily/:phone',
  asyncHandler(async (req, res) => {
    const user = await requireUser(req.params.phone);
    res.json({ summary: await getDailySummary(user.id) });
  }),
);

reportsRouter.post(
  '/daily/:phone/send',
  asyncHandler(async (req, res) => {
    const user = await requireUser(req.params.phone);
    await sendDailyReport(user, { force: true });
    res.json({ ok: true });
  }),
);
