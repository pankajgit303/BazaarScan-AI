/* BazaarScan AI - service worker
 * - App shell & static assets: stale-while-revalidate (fast, works on flaky 3G/4G)
 * - API calls: always network (never serve stale profit data)
 */
const CACHE = 'bazaarscan-v1';
const SHELL = ['/', '/scan', '/simulator', '/dashboard', '/icon.svg', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/webhook') || url.pathname.startsWith('/health')) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((res) => {
          if (res.ok && (url.pathname.startsWith('/_next/static') || request.mode === 'navigate' || SHELL.includes(url.pathname))) {
            cache.put(request, res.clone());
          }
          return res;
        })
        .catch(() => cached || caches.match('/'));
      return cached || network;
    }),
  );
});
