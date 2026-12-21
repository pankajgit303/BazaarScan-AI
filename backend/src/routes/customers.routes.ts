/**
 * Customer CRM API (saved WhatsApp buyers per shopkeeper phone).
 *
 *  GET    /api/customers?phone=&tag=     list buyers
 *  POST   /api/customers                 add / update a buyer
 *  POST   /api/customers/import          bulk import via JSON array or CSV text
 *  DELETE /api/customers/:id?phone=      delete a buyer
 */
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../lib/http';
import { prisma } from '../lib/prisma';
import { findUserByPhone, serializeCustomer, upsertUserByPhone } from '../services/scan.service';
import { normalizePhone } from '../utils/phone';

export const customersRouter = Router();

const phoneSchema = z
  .string()
  .refine((v) => normalizePhone(v) !== null, 'Invalid WhatsApp number')
  .transform((v) => normalizePhone(v) as string);

const tagSchema = z.string().trim().min(1).max(32).default('Retail');

/** Parses simple CSV rows (`name,phone,tag`) with optional header row. */
function parseCsvCustomers(csv: string): Array<{ name: string; phone: string; tag: string }> {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const out: Array<{ name: string; phone: string; tag: string }> = [];
  for (let i = 0; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
    if (cols.length < 2) continue;
    // Skip header row like "name,phone,tag"
    if (i === 0 && /phone|mobile|number/i.test(cols[1])) continue;
    const normalized = normalizePhone(cols[1]);
    if (!normalized || !cols[0]) continue;
    out.push({ name: cols[0].slice(0, 80), phone: normalized, tag: (cols[2] || 'Retail').slice(0, 32) });
  }
  return out;
}

customersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = z.object({ phone: phoneSchema, tag: z.string().trim().optional() }).parse(req.query);
    const user = await findUserByPhone(q.phone);
    if (!user) {
      res.json({ customers: [] });
      return;
    }
    const customers = await prisma.customer.findMany({
      where: { userId: user.id, ...(q.tag && q.tag !== 'ALL' ? { tag: q.tag } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    res.json({ customers: customers.map(serializeCustomer) });
  }),
);

customersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        phone: phoneSchema,
        name: z.string().trim().min(1, 'Customer name is required').max(80),
        customerPhone: phoneSchema,
        tag: tagSchema,
      })
      .parse(req.body);

    const user = await upsertUserByPhone(body.phone, { channel: 'WEB' });
    const customer = await prisma.customer.upsert({
      where: { userId_phone: { userId: user.id, phone: body.customerPhone } },
      create: { userId: user.id, name: body.name, phone: body.customerPhone, tag: body.tag },
      update: { name: body.name, tag: body.tag },
    });
    res.status(201).json({ customer: serializeCustomer(customer) });
  }),
);

customersRouter.post(
  '/import',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        phone: phoneSchema,
        csv: z.string().optional(),
        customers: z
          .array(
            z.object({
              name: z.string().trim().min(1).max(80),
              phone: z.string(),
              tag: tagSchema.optional(),
            }),
          )
          .optional(),
      })
      .parse(req.body);

    const rows: Array<{ name: string; phone: string; tag: string }> = [];
    if (body.csv) rows.push(...parseCsvCustomers(body.csv));
    if (body.customers) {
      for (const c of body.customers) {
        const normalized = normalizePhone(c.phone);
        if (normalized) rows.push({ name: c.name, phone: normalized, tag: c.tag ?? 'Retail' });
      }
    }

    if (rows.length === 0) {
      throw new HttpError(400, 'No valid customers found. Use format: Name, 9876543210, VIP', 'EmptyImport');
    }

    const user = await upsertUserByPhone(body.phone, { channel: 'WEB' });
    const deduped = Array.from(new Map(rows.map((r) => [r.phone, r])).values()).slice(0, 500);

    await prisma.$transaction(
      deduped.map((c) =>
        prisma.customer.upsert({
          where: { userId_phone: { userId: user.id, phone: c.phone } },
          create: { userId: user.id, name: c.name, phone: c.phone, tag: c.tag },
          update: { name: c.name, tag: c.tag },
        }),
      ),
    );

    const all = await prisma.customer.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 500 });
    res.status(201).json({ imported: deduped.length, customers: all.map(serializeCustomer) });
  }),
);

customersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const q = z.object({ phone: phoneSchema }).parse(req.query);
    const user = await findUserByPhone(q.phone);
    if (!user) throw new HttpError(404, 'Customer not found', 'NotFound');

    const deleted = await prisma.customer.deleteMany({ where: { id: req.params.id, userId: user.id } });
    if (deleted.count === 0) throw new HttpError(404, 'Customer not found', 'NotFound');
    res.json({ ok: true });
  }),
);
