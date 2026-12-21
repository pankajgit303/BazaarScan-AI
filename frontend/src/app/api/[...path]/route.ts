/**
 * Runtime API proxy: /api/* -> BACKEND_URL/api/*
 *
 * Lets the browser always call same-origin `/api/...` (no CORS, no build-time URLs).
 * In production Nginx routes /api straight to the backend, so this is only hit when
 * the frontend is accessed directly (e.g. http://localhost:3000 in dev).
 */
import type { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const BACKEND_URL = (process.env.BACKEND_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const HOP_BY_HOP = ['host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'content-length', 'accept-encoding'];

async function proxy(req: NextRequest, { params }: { params: { path: string[] } }) {
  const search = new URL(req.url).search;
  const target = `${BACKEND_URL}/api/${params.path.map(encodeURIComponent).join('/')}${search}`;

  const headers = new Headers(req.headers);
  HOP_BY_HOP.forEach((h) => headers.delete(h));
  headers.set('x-forwarded-host', req.headers.get('host') ?? '');

  try {
    const hasBody = !['GET', 'HEAD'].includes(req.method);
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      cache: 'no-store',
      redirect: 'manual',
    });

    const resHeaders = new Headers(upstream.headers);
    ['content-encoding', 'content-length', 'transfer-encoding', 'connection'].forEach((h) => resHeaders.delete(h));
    return new Response(upstream.body, { status: upstream.status, headers: resHeaders });
  } catch (err) {
    console.error('[api-proxy] backend unreachable', target, err);
    return Response.json({ error: 'BadGateway', message: 'Backend is unreachable. Is the API running?' }, { status: 502 });
  }
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
