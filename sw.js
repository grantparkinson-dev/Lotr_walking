/**
 * Service Worker — Walk to Mordor
 *
 * Strategy:
 *  - Precache the app shell (HTML/CSS/JS/data + light images) on install.
 *  - Same-origin GETs: stale-while-revalidate (instant load, refresh in bg).
 *  - The big map image is cached on first use, not precached (it's ~12 MB).
 *  - Cross-origin (Google Sheets, Three.js CDN): pass straight through.
 *  - Navigations fall back to the cached index.html when offline.
 *
 * Bump CACHE_VERSION to force clients onto new assets.
 */
const CACHE_VERSION = 'wtm-v1';
const PRECACHE = [
  './',
  'index.html',
  'css/styles.css',
  'js/sheets.js',
  'js/stats.js',
  'js/map.js',
  'js/map3d.js',
  'js/map3d-assets.js',
  'js/replay.js',
  'js/audio.js',
  'js/app.js',
  'data/route.js',
  'data/map3d-placed-assets.js',
  'assets/favicon.svg',
  'assets/map-placeholder.webp',
  'assets/hobbit.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      // Cache entries individually so one missing/404 asset can't fail the
      // whole precache (cache.addAll is atomic and would reject entirely).
      .then((cache) => Promise.allSettled(
        PRECACHE.map((url) => cache.add(url).catch((e) => console.warn('[SW] skip', url, e.message)))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Only manage our own origin; let CDNs/Sheets hit the network directly.
  if (url.origin !== self.location.origin) return;

  // Navigations: serve cached shell when the network is unavailable.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // Stale-while-revalidate for same-origin assets.
  event.respondWith(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && res.status === 200) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});
