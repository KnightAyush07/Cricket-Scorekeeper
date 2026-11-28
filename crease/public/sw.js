// ScoreKar service worker (website only).
// 1) Lets Chrome offer "Install app".  2) Keeps the site working offline at the ground.
// Strategy: network first (always the latest version when online), saved copy when offline.
const CACHE = 'scorekar-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const req = event.request;
  // Only our own GET requests (never other sites, never form posts).
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        // Offline and opening a page we never saved: show the app's start page.
        if (req.mode === 'navigate') return (await caches.match('/')) || Response.error();
        return Response.error();
      }),
  );
});
