/**
 * PWA Web Scanner API (camera capture linked to a WhatsApp number).
 *
 *  POST /api/scans              multipart: phone, costPrice, image -> 202 { scan }
 *  GET  /api/scans?phone=       list scans for a phone
 *  GET  /api/scans/:id          poll a scan until COMPLETED / FAILED
 *  POST /api/scans/:id/sold     { phone, soldPrice } -> mark as sold
 */
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../lib/http';
import { prisma } from '../lib/prisma';
import { deleteImage, imageUpload } from '../lib/storage';
import { createScanAndEnqueue, markScanSold, serializeScan, upsertUserByPhone, findUserByPhone } from '../services/scan.service';
import { normalizePhone } from '../utils/phone';

export const scansRouter = Router();

const phone = z.string().refine((v) => normalizePhone(v) !== null, 'Invalid WhatsApp number').transform((v) => normalizePhone(v) as string);
const money = z.coerce.number().positive('Must be greater than 0').max(10_000_000);

scansRouter.post(
  '/',
  imageUpload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Product image is required', 'ImageRequired');
    const parsed = z.object({ phone, costPrice: money }).safeParse(req.body);
    if (!parsed.success) {
      await deleteImage(req.file.filename);
      throw parsed.error;
    }
    const user = await upsertUserByPhone(parsed.data.phone, { channel: 'WEB' });
    const scan = await createScanAndEnqueue({
      userId: user.id,
      source: 'WEB',
      costPrice: parsed.data.costPrice,
      imagePath: req.file.filename,
      mimeType: req.file.mimetype,
    });
    res.status(202).json({ scan: serializeScan(scan) });
  }),
);

scansRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = z
      .object({ phone, limit: z.coerce.number().int().min(1).max(100).default(30), status: z.enum(['QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED']).optional() })
      .parse(req.query);
    const user = await findUserByPhone(q.phone);
    if (!user) {
      res.json({ scans: [] });
      return;
    }
    const scans = await prisma.scan.findMany({
      where: { userId: user.id, ...(q.status ? { status: q.status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: q.limit,
    });
    res.json({ scans: scans.map(serializeScan) });
  }),
);

scansRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const scan = await prisma.scan.findUnique({ where: { id: req.params.id } });
    if (!scan) throw new HttpError(404, 'Scan not found', 'NotFound');
    res.json({ scan: serializeScan(scan) });
  }),
);

scansRouter.post(
  '/:id/sold',
  asyncHandler(async (req, res) => {
    const body = z.object({ phone, soldPrice: money }).parse(req.body);
    const scan = await prisma.scan.findUnique({ where: { id: req.params.id }, include: { user: true } });
    // Phone acts as a lightweight ownership check (zero-friction accounts).
    if (!scan || scan.user.phone !== body.phone) throw new HttpError(404, 'Scan not found', 'NotFound');
    if (scan.status !== 'COMPLETED') throw new HttpError(409, 'Scan is not analysed yet', 'NotReady');
    const result = await markScanSold(scan.id, body.soldPrice);
    res.json({ scan: serializeScan(result.scan), profit: result.profit });
  }),
);
