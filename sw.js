/* Service Worker: legt die gesamte App (Text, Schrift, Code) für die Offline-Nutzung in den Cache.
   Bei jeder Änderung an der App VERSION erhöhen – dann erscheint beim Nutzer „Neue Version verfügbar“. */
const VERSION = 'koran-v1.56.0';
/* Wortzeiten je Rezitator: eigener Speicher, der neue Versionen überlebt. Bei geänderten Dateien die Nummer erhöhen. */
const TIMES = 'zeiten-koran-1';
const SCOPE = self.registration.scope;
const FILES = [
  '', 'index.html', 'manifest.webmanifest',
  'css/app.css',
  'js/util.js', 'js/vendor/qrcode.js', 'js/store.js', 'js/cloud.js', 'js/data.js', 'js/arabic.js', 'js/audio.js', 'js/timing.js', 'js/ui.js',
  'js/views-core.js', 'js/views-learn.js', 'js/views-known.js', 'js/views-arabic.js', 'js/views-misc.js', 'js/views-stats.js', 'js/views-plan.js', 'js/verse-image.js', 'js/konsole.js', 'js/app.js',
  '/baukasten/aussehen.js', '/baukasten/stand.js', '/baukasten/menue.js',
  'data/meta.json', 'data/ar.json', 'data/de.json', 'data/tr.json', 'data/words.json', 'data/suche-ar.json',
  'fonts/amiri-quran-arabic.woff2', 'fonts/amiri-quran-latin.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
/* Notfall-Seite, wenn weder gespeicherte Kopie noch Netz greifen. Ist das Gerät eigentlich online, setzt sie die
   Offline-Funktion einmal zurück (Service Worker abmelden, Speicher leeren) und lädt neu – dann kommt die App direkt aus dem Netz. */
const OFFLINE_PAGE = '<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Koran</title></head>'
  + '<body style="font-family:system-ui,sans-serif;text-align:center;padding:12vh 24px;background:#0f6a58;color:#fffdf8"><h1 style="font-size:44px;margin:0 0 12px">القرآن</h1>'
  + '<p id="msg" style="font-size:18px;line-height:1.5">Einen Moment – die App wird neu geladen …</p>'
  + '<p><button id="b" onclick="fix(true)" style="font-size:18px;padding:12px 22px;border-radius:12px;border:0">App neu laden</button></p>'
  + '<script>'
  + 'async function fix(force){try{var rs=await navigator.serviceWorker.getRegistrations();for(var r of rs)await r.unregister();'
  + 'var ks=await caches.keys();for(var k of ks)if(k.indexOf("koran-")===0)await caches.delete(k);}catch(e){}'
  + 'try{sessionStorage.setItem("koran-reset","1")}catch(e){}location.reload();}'
  + 'var done=false;try{done=sessionStorage.getItem("koran-reset")==="1"}catch(e){}'
  + 'if(navigator.onLine&&!done){fix(false)}else{document.getElementById("msg").innerHTML=navigator.onLine'
  + '?"Die App konnte nicht geladen werden. Bitte prüfe die Internetverbindung und tippe dann auf „App neu laden“."'
  + ':"Die App ist auf diesem Gerät noch nicht für die Offline-Nutzung gespeichert.<br>Bitte öffne sie einmal mit Internet und lass sie ganz laden – danach geht sie auch ohne."}'
  + '</script></body></html>';
const url = (p) => new URL(p, SCOPE).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(FILES.map((f) => new Request(url(f), { cache: 'reload' })));
    // Erste Installation – oder die bisherige Offline-Kopie ist kaputt/gelöscht: sofort aktiv.
    // Sonst wartet der neue Worker, bis der Nutzer „Aktualisieren“ antippt.
    let oldOk = false;
    for (const k of await caches.keys()) if (k !== VERSION && k.startsWith('koran-') && await (await caches.open(k)).match(url('index.html'))) oldOk = true;
    if (!self.registration.active || !oldOk) self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => (k.startsWith('koran-') && k !== VERSION) || (k.startsWith('zeiten-koran-') && k !== TIMES)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* Offline-Kopie prüfen und fehlende Dateien nachladen (z. B. wenn das Gerät Teile des Speichers gelöscht hat) */
async function repair() {
  const cache = await caches.open(VERSION);
  let missing = 0, fixed = 0;
  for (const f of FILES) {
    const u = url(f);
    if (await cache.match(u)) continue;
    missing++;
    try { const res = await fetch(new Request(u, { cache: 'reload' })); if (res && res.ok) { await cache.put(u, res); fixed++; } } catch (e) { /* offline o. Ä. */ }
  }
  return { missing, fixed, left: missing - fixed };
}

self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  if (d.type === 'REPAIR') {
    const src = event.source;
    event.waitUntil(repair().then((r) => { if (src) src.postMessage({ type: 'REPAIRED', ...r }); }).catch(() => { if (src) src.postMessage({ type: 'REPAIRED', missing: 0, fixed: 0, left: -1 }); }));
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;      // Audio von Every Ayah usw. geht direkt ans Netz

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      // 1. Cache dieser Version, 2. irgendein Cache der App (z. B. nach halb fertigem Update), 3. Netz, 4. freundliche Offline-Seite
      try {
        const cache = await caches.open(VERSION);
        const hit = (await cache.match(url('index.html'))) || (await cache.match(url('')));
        if (hit) return hit;
        const any = (await caches.match(url('index.html'))) || (await caches.match(url('')));
        if (any) return any;
      } catch (e) { /* weiter */ }
      try { return await fetch(req); } catch (e) { /* weiter */ }
      try { return await fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }); } catch (e) { /* offline */ }
      return new Response(OFFLINE_PAGE, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    })());
    return;
  }
  if (u.pathname.includes('/data/zeit/')) {
    event.respondWith((async () => {
      try {
        const cache = await caches.open(TIMES), hit = await cache.match(req); if (hit) return hit;
        const res = await fetch(req); if (res && res.ok) await cache.put(req, res.clone());
        return res;
      } catch (e) { return new Response('Offline', { status: 503, statusText: 'Offline' }); }
    })());
    return;
  }
  if (u.pathname.startsWith('/baukasten/')) {   // Gemeinsames aller Apps: Netz zuerst, damit neue Stände ankommen
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try { const res = await fetch(req); if (res && res.ok) { cache.put(req, res.clone()); return res; } } catch (e) { /* ohne Netz */ }
      return (await cache.match(req, { ignoreSearch: true })) || new Response('Offline', { status: 503, statusText: 'Offline' });
    })());
    return;
  }
  event.respondWith((async () => {
    try {
      const cache = await caches.open(VERSION);
      const hit = (await cache.match(req, { ignoreSearch: true })) || (await caches.match(req, { ignoreSearch: true }));
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (e) {
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});
