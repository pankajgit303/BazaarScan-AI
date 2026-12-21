/**
 * Built-in WhatsApp Simulator - exercises the exact same conversation router,
 * queue, Gemini and profit engine as the real Cloud API, without Meta approval.
 *
 *  POST   /api/simulator/messages            multipart: phone, text, image?
 *  GET    /api/simulator/messages?phone=&since=
 *  DELETE /api/simulator/messages?phone=     clear chat history
 */
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../lib/http';
import { prisma } from '../lib/prisma';
import { deleteImage, imageUpload } from '../lib/storage';
import { handleInbound } from '../services/message.service';
import { findUserByPhone, serializeMessage } from '../services/scan.service';
import { normalizePhone } from '../utils/phone';

export const simulatorRouter = Router();

const phoneSchema = z.string().transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid WhatsApp number, e.g. 9876543210' });
    return z.NEVER;
  }
  return p;
});

simulatorRouter.post(
  '/messages',
  imageUpload.single('image'),
  asyncHandler(async (req, res) => {
    const parsed = z.object({ phone: phoneSchema, text: z.string().max(1000).optional().default(''), name: z.string().max(80).optional() }).safeParse(req.body);
    if (!parsed.success) {
      await deleteImage(req.file?.filename);
      throw parsed.error;
    }
    const { phone, text, name } = parsed.data;
    if (!req.file && !text.trim()) throw new HttpError(400, 'Send a message or a photo', 'EmptyMessage');

    await handleInbound({
      channel: 'SIMULATOR',
      phone,
      name,
      text,
      image: req.file ? { filename: req.file.filename, mimeType: req.file.mimetype } : undefined,
    });
    res.status(202).json({ ok: true, phone });
  }),
);

simulatorRouter.get(
  '/messages',
  asyncHandler(async (req, res) => {
    const { phone, since } = z
      .object({ phone: phoneSchema, since: z.coerce.date().optional() })
      .parse(req.query);

    const user = await findUserByPhone(phone);
    if (!user) {
      res.json({ phone, messages: [] });
      return;
    }
    const messages = await prisma.message.findMany({
      where: { userId: user.id, ...(since ? { createdAt: { gt: since } } : {}) },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    res.json({ phone, messages: messages.map(serializeMessage) });
  }),
);

simulatorRouter.delete(
  '/messages',
  asyncHandler(async (req, res) => {
    const { phone } = z.object({ phone: phoneSchema }).parse(req.query);
    const user = await findUserByPhone(phone);
    if (user) await prisma.message.deleteMany({ where: { userId: user.id } });
    res.json({ ok: true });
  }),
);
