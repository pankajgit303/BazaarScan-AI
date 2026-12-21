/**
 * WhatsApp Broadcast Campaigns API.
 *
 *  GET  /api/broadcasts?phone=   list past broadcast logs
 *  POST /api/broadcasts          launch a broadcast (Cloud API BullMQ queue if configured,
 *                                OR instant `wa.me` deep-link payloads for 1-click sending)
 */
import { Router } from 'express';
import { z } from 'zod';
import { features } from '../config/env';
import { asyncHandler, HttpError } from '../lib/http';
import { prisma } from '../lib/prisma';
import { enqueueBroadcast } from '../queue/queues';
import { findUserByPhone, serializeBroadcast, upsertUserByPhone } from '../services/scan.service';
import { normalizePhone } from '../utils/phone';

export const broadcastsRouter = Router();

const phoneSchema = z
  .string()
  .refine((v) => normalizePhone(v) !== null, 'Invalid WhatsApp number')
  .transform((v) => normalizePhone(v) as string);

broadcastsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = z.object({ phone: phoneSchema }).parse(req.query);
    const user = await findUserByPhone(q.phone);
    if (!user) {
      res.json({ broadcasts: [] });
      return;
    }
    const broadcasts = await prisma.broadcast.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    res.json({ broadcasts: broadcasts.map(serializeBroadcast) });
  }),
);

broadcastsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        phone: phoneSchema,
        scanId: z.string().trim().min(1).optional(),
        customerIds: z.array(z.string().min(1)).min(1, 'Select at least one customer').max(200),
        caption: z.string().trim().min(1, 'Broadcast message cannot be empty').max(4000),
      })
      .parse(req.body);

    const user = await upsertUserByPhone(body.phone, { channel: 'WEB' });

    if (body.scanId) {
      const scan = await prisma.scan.findFirst({ where: { id: body.scanId, userId: user.id } });
      if (!scan) throw new HttpError(404, 'Scan not found', 'NotFound');
    }

    const recipients = await prisma.customer.findMany({
      where: { userId: user.id, id: { in: body.customerIds } },
      select: { id: true, name: true, phone: true, tag: true },
    });

    if (recipients.length === 0) {
      throw new HttpError(400, 'None of the selected customers were found', 'NoRecipients');
    }

    const encoded = encodeURIComponent(body.caption);
    const links = recipients.map((r) => ({
      customerId: r.id,
      name: r.name,
      phone: r.phone,
      tag: r.tag,
      waUrl: `https://wa.me/${r.phone}?text=${encoded}`,
    }));

    const useCloudApi = features.whatsappEnabled;
    const broadcast = await prisma.broadcast.create({
      data: {
        userId: user.id,
        scanId: body.scanId ?? null,
        message: body.caption,
        recipientCount: recipients.length,
        status: useCloudApi ? 'QUEUED' : 'READY_LINKS',
      },
    });

    if (useCloudApi) {
      await enqueueBroadcast({
        broadcastId: broadcast.id,
        userPhone: user.phone,
        recipients: recipients.map((r) => ({ name: r.name, phone: r.phone })),
        message: body.caption,
      });
    }

    res.status(202).json({
      broadcast: serializeBroadcast(broadcast),
      mode: useCloudApi ? 'cloud_api' : 'wa_links',
      links,
    });
  }),
);
