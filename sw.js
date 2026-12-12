/* Service Worker: legt die gesamte App (Text, Schrift, Code) für die Offline-Nutzung in den Cache.
   Bei jeder Änderung an der App VERSION erhöhen – dann erscheint beim Nutzer „Neue Version verfügbar“. */
const VERSION = 'koran-v1.25.2';
const SCOPE = self.registration.scope;
const FILES = [
  '', 'index.html', 'manifest.webmanifest',
  'css/app.css',
  'js/util.js', 'js/vendor/qrcode.js', 'js/store.js', 'js/data.js', 'js/audio.js', 'js/ui.js',
  'js/views-core.js', 'js/views-learn.js', 'js/views-misc.js', 'js/views-stats.js', 'js/views-plan.js', 'js/verse-image.js', 'js/app.js',
  'data/meta.json', 'data/ar.json', 'data/de.json', 'data/tr.json',
  'fonts/amiri-quran-arabic.woff2', 'fonts/amiri-quran-latin.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
const url = (p) => new URL(p, SCOPE).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(FILES.map((f) => new Request(url(f), { cache: 'reload' })));
    // Erste Installation: sofort aktiv. Bei Updates wartet der Worker, bis der Nutzer zustimmt.
    if (!self.registration.active) self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('koran-') && k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;      // Audio von Every Ayah usw. geht direkt ans Netz

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      return (await cache.match(url('index.html'))) || (await cache.match(url(''))) || fetch(req);
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (e) {
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});
