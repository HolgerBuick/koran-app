/* Automatische Tests der Koran-App (Playwright mit Chromium)

   Aufruf im Projektordner:   node tests/run.js
   Nur bestimmte Tests:       node tests/run.js quiz        (alle Tests, deren Name „quiz“ enthält)

   Das Skript startet einen kleinen Webserver für diesen Ordner, öffnet die App in Handy-Größe und prüft
   die Ansichten und die wichtigsten Abläufe. Bei jedem Schritt werden Fehler in der Konsole gesammelt;
   außerdem darf nirgends „null“, „undefined“ oder „NaN“ zu sehen sein und keine Seite seitlich überstehen.
   Die Aufnahmen von everyayah.com werden durch eine kurze stille WAV-Datei ersetzt – Internet ist nicht nötig.

   Voraussetzung: Node.js und Playwright (npm install playwright && npx playwright install chromium).
   Für die Prüfung der Barrierefreiheit zusätzlich axe-core (npm install axe-core) – fehlt es, wird dieser Test übersprungen. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2'
};

/* ---------- kleiner Webserver für den Projektordner ---------- */
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      // Das Gemeinsame aller Apps liegt in der Konsole nebenan; fehlt sie (GitHub), reicht eine leere Datei
      if (p.startsWith('/baukasten/')) {
        const f = path.join(ROOT, '..', 'baukasten', path.basename(p));
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'text/javascript', 'Cache-Control': 'no-store' });
        res.end(fs.existsSync(f) ? fs.readFileSync(f) : '');
        return;
      }
      const file = path.join(ROOT, p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('Nicht gefunden'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

/* stille WAV-Datei als Ersatz für die Rezitationen */
function silentWav(sec = 0.25, rate = 8000) {
  const n = Math.round(sec * rate), b = Buffer.alloc(44 + n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  b.fill(128, 44);
  return b;
}
const WAV = silentWav();

/* ---------- Hilfen ---------- */
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function assert(cond, msg) { if (!cond) throw new Error(msg); }

let BASE = '';
let browser = null;

async function openApp(hash = '', o = {}) {
  const ctx = await browser.newContext({
    viewport: o.viewport || { width: 390, height: 844 }, hasTouch: !o.desktop, isMobile: false,
    serviceWorkers: o.sw ? 'allow' : 'block', locale: 'de-DE'
  });
  const pg = await ctx.newPage();
  pg.setDefaultTimeout(8000);
  pg.errors = [];
  pg.on('pageerror', (e) => pg.errors.push('Seitenfehler: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pg.errors.push('Konsole: ' + m.text()); });
  await ctx.route('https://everyayah.com/**', (r) => r.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'access-control-allow-origin': '*' }, body: WAV }));
  if (o.init) await ctx.addInitScript(o.init);
  await pg.goto(BASE + '/' + (hash ? '#' + hash.replace(/^#/, '') : ''));
  await ready(pg);
  return { ctx, pg };
}
async function ready(pg) {
  await pg.waitForFunction(() => window.Q && Q.Data && Q.Data.ready && document.querySelector('#nav a') && document.querySelector('#view').childElementCount > 0, null, { timeout: 15000 });
}
/* zu einer Adresse der App wechseln und warten, bis sie gezeichnet ist */
async function go(pg, hash) {
  await pg.evaluate((hh) => { location.hash = hh; }, hash);
  await pg.waitForTimeout(120);
  await pg.waitForFunction(() => document.querySelector('#view').childElementCount > 0);
}
/* nichts Kaputtes auf dem Bildschirm? */
async function sanity(pg, where) {
  const r = await pg.evaluate(() => {
    const t = document.querySelector('#view').innerText + ' ' + (document.querySelector('.sheet') ? document.querySelector('.sheet').innerText : '');
    const bad = t.match(/\b(null|undefined|NaN)\b|\[object Object\]/);
    return { bad: bad && bad[0], over: document.documentElement.scrollWidth - innerWidth, title: document.title };
  });
  assert(!r.bad, where + ': sichtbarer Text „' + r.bad + '“');
  assert(r.over <= 1, where + ': Seite steht ' + r.over + ' px seitlich über');
  assert(r.title, where + ': kein Seitentitel');
  assert(!pg.errors.length, where + ': ' + pg.errors.join(' | '));
}
const btn = (pg, text) => pg.locator('#view button, #view a.btn, .sheet button').filter({ hasText: text });

/* eine Quizfrage beantworten (erste Antwort bzw. Prüfen → Lösung zeigen) und weiter */
async function answerQuiz(pg) {
  const opts = pg.locator('#view .opts > button.opt');
  if (await opts.count()) await opts.first().click();
  else {
    for (let k = 0; k < 4; k++) {
      if (await btn(pg, /^(Weiter|Ergebnis ansehen)/).count()) break;
      const sol = btn(pg, 'Lösung zeigen');
      if (await sol.count()) { await sol.click(); break; }
      await btn(pg, 'Prüfen').click();
    }
  }
  await btn(pg, /^(Weiter|Ergebnis ansehen)/).click();
}
async function setState(pg, fn, arg) {
  await pg.evaluate(([src, a]) => { (0, eval)('(' + src + ')')(window.Q, a); Q.Store.flush(); }, [fn.toString(), arg]);
}

/* =====================================================================
   TESTS
   ===================================================================== */
const ROUTES = ['/', '/quran', '/quran/juz', '/quran/page', '/read/1', '/read/2/255', '/read/9', '/read/114', '/juz/30', '/page/1', '/page/604',
  '/learn', '/learn/list', '/learn/review', '/learn/hifz', '/learn/hifz?s=1&from=1&to=7&go=1', '/learn/quiz',
  '/search', '/search?q=Geduld', '/search?q=2:255', '/more', '/bookmarks', '/offline', '/settings', '/online', '/about', '/stats', '/plan', '/learn/known', '/learn/arabic', '/learn/arabic/lektion/1', '/learn/arabic/wiederholen', '/learn/arabic/sure/1', '/learn/arabic/sure/2', '/learn/arabic/sure/112/lernen', '/gibt-es-nicht'];

test('Alle Seiten öffnen (Handy)', async () => {
  const { ctx, pg } = await openApp('/');
  for (const r of ROUTES) { await go(pg, r); await sanity(pg, r); }
  await ctx.close();
});

test('Alle Seiten öffnen (Computer, dunkel)', async () => {
  const { ctx, pg } = await openApp('/', { viewport: { width: 1280, height: 800 }, desktop: true });
  await setState(pg, (Q) => Q.Store.setSetting('theme', 'dark'));
  for (const r of ROUTES) { await go(pg, r); await sanity(pg, r); }
  assert(await pg.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'dunkles Farbschema nicht aktiv');
  await ctx.close();
});

test('Leser: Verse, Wischen zur nächsten Sure, Lesezeichen und Notiz', async () => {
  const { ctx, pg } = await openApp('/read/2');
  assert(await pg.locator('article.verse').count() === 286, 'Sure 2 sollte 286 Verse haben');
  await go(pg, '/read/1');
  const swipe = (dx) => pg.evaluate((d) => {
    const el = document.querySelector('.verses'), t = (x) => new Touch({ identifier: 1, target: el, clientX: x, clientY: 400 });
    el.dispatchEvent(new TouchEvent('touchstart', { touches: [t(200)], changedTouches: [t(200)], bubbles: true }));
    el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t(200 + d)], bubbles: true }));
  }, dx);
  await swipe(-150); await pg.waitForTimeout(250);
  assert(await pg.evaluate(() => location.hash) === '#/read/2', 'Wischen nach links sollte Sure 2 öffnen');
  await swipe(150); await pg.waitForTimeout(250);
  assert(await pg.evaluate(() => location.hash) === '#/read/1', 'Wischen nach rechts sollte zurück zu Sure 1 führen');
  // Lesezeichen
  await pg.locator('#v0 button.bm').click();
  assert(await pg.evaluate(() => Q.Store.isBookmarked(0)), 'Lesezeichen wurde nicht gesetzt');
  // Notiz über das Vers-Menü
  await pg.locator('#v1 button[aria-label="Mehr"]').click();
  await btn(pg, 'Notiz hinzufügen').click();
  await pg.locator('.sheet textarea').fill('Test-Notiz');
  await btn(pg, /^Speichern$/).click();
  await pg.waitForTimeout(300);
  assert(await pg.locator('#v1 .note').innerText() === 'Test-Notiz', 'Notiz erscheint nicht am Vers');
  await go(pg, '/bookmarks');
  assert(await pg.locator('#view .result').count() === 1, 'Lesezeichen fehlt in der Liste');
  await sanity(pg, 'Lesezeichen');
  await ctx.close();
});

test('Player im Leser und Mini-Player', async () => {
  const { ctx, pg } = await openApp('/read/112');
  await pg.locator('article.verse').first().locator('button.pbtn').click();
  await pg.waitForFunction(() => document.querySelector('#mini .mini'));
  assert((await pg.locator('#mini').innerText()).includes('Al-Ikhlas'), 'Mini-Player zeigt die Sure nicht');
  await pg.waitForFunction(() => Q.Player.item && Q.Player.item.i >= Q.Data.idx(112, 2), null, { timeout: 8000 });
  await pg.locator('#mini button[aria-label="Player schließen"]').click();
  assert(await pg.locator('#mini .mini').count() === 0, 'Mini-Player bleibt nach dem Schließen sichtbar');
  await sanity(pg, 'Player');
  await ctx.close();
});

test('Leser: nur einen Vers abspielen und wiederholen', async () => {
  const { ctx, pg } = await openApp('/read/112');
  assert(await pg.evaluate(() => Q.Store.settings.single === undefined), 'Alte Einstellung „single“ ist noch da');
  const ob = (n) => pg.locator('article.verse').nth(n).locator('button.obtn');
  await ob(0).click();
  await pg.waitForFunction(() => Q.Player.state === 'paused' && Q.Player.item && Q.Player.item.i === Q.Data.idx(112, 1), null, { timeout: 8000 });
  await pg.waitForTimeout(600);
  assert(await pg.evaluate(() => Q.Player.item.i === Q.Data.idx(112, 1) && Q.Player.state === 'paused'), 'Nach einem Vers wurde nicht angehalten');
  await pg.evaluate(() => { window.__p = 0; Q.Player.el.addEventListener('playing', () => window.__p++); });
  await ob(0).click();
  await pg.waitForFunction(() => window.__p > 0, null, { timeout: 5000 });
  await pg.waitForFunction(() => Q.Player.state === 'paused', null, { timeout: 8000 });
  // Gleicher Vers, anderer Knopf: ▶ spielt jetzt wieder fortlaufend weiter
  await pg.locator('article.verse').first().locator('button.pbtn').click();
  await pg.waitForFunction(() => Q.Player.item && Q.Player.item.i >= Q.Data.idx(112, 2), null, { timeout: 8000 });
  await sanity(pg, 'Einzelvers');
  await ctx.close();
});

test('Player: fehlende Aufnahme offline meldet sich nur einmal', async () => {
  const { ctx, pg } = await openApp('/read/1');
  await ctx.unroute('https://everyayah.com/**');
  await ctx.route('https://everyayah.com/**', (r) => r.abort());
  await pg.evaluate(() => { window.__t = 0; const o = Q.toast; Q.toast = (t, x) => { if (/Aufnahme/.test(t)) window.__t++; return o(t, x); }; });
  await pg.locator('article.verse').first().locator('button.pbtn').click();
  await pg.waitForFunction(() => window.__t > 0, null, { timeout: 8000 });
  await pg.waitForTimeout(3000);
  assert(await pg.evaluate(() => window.__t) === 1, 'Die Fehlermeldung wiederholt sich (Endlosschleife)');
  assert(await pg.evaluate(() => Q.Player.state === 'paused'), 'Player sollte angehalten sein');
  await sanity(pg, 'Aufnahme fehlt');
  await ctx.close();
});

// Ladezeit und Verslänge künstlich setzen: jeder Vers ist gespeichert, braucht 400 ms zum Laden und dauert `sec` Sekunden
const slowAudio = (pg, sec) => pg.evaluate((sec) => {
  const n = 8000 * sec, b = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => [...t].forEach((c, k) => b.setUint8(o + k, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true);
  for (let k = 0; k < n; k++) b.setUint8(44 + k, 128);
  const blob = new Blob([b], { type: 'audio/wav' });
  window.__get = []; Q.Offline.has = () => true;
  Q.Offline.get = async (k) => { window.__get.push(k); await Q.sleep(400); return blob; };
}, sec);
const playsNow = (pg) => pg.waitForFunction(() => Q.Player.state === 'playing' && !Q.Player.el.paused && /^blob:/.test(Q.Player.el.src));

test('Player: Pause beim Laden, Weiter spielt den richtigen Vers, alter Vers verstummt sofort', async () => {
  const { ctx, pg } = await openApp('/read/112'); await slowAudio(pg, 20);
  await pg.locator('button.pbtn').nth(0).click(); await playsNow(pg);
  const old = await pg.evaluate(() => Q.Player.el.src);
  // Weiterschalten: der alte Vers darf nicht weiterlaufen, während der neue lädt
  await pg.evaluate(() => { Q.Player.next(); Q.Player.next(); });
  assert(await pg.evaluate(() => Q.Player.el.paused), 'Der alte Vers läuft beim Weiterschalten weiter');
  assert(await pg.locator('#mini .play.busy').count() === 1, 'Lade-Ring fehlt');
  await pg.locator('#mini .play').click();
  await pg.waitForTimeout(900);
  assert(await pg.evaluate(() => Q.Player.state === 'paused' && Q.Player.el.paused), 'Pause während des Ladens wird ignoriert');
  await pg.locator('#mini .play').click(); await playsNow(pg);
  assert(await pg.evaluate((o) => Q.Player.el.src !== o && Q.Data.ref(Q.Player.item.i).a === 3, old), 'Weiter spielt nicht den gewählten Vers');
  // der nächste Vers wird schon im Voraus geholt
  await pg.waitForFunction(() => window.__get.some((k) => k.endsWith('/' + Q.Data.idx(112, 4))));
  // anderer Rezitator übernimmt sofort denselben Vers
  await pg.evaluate(() => { window.__get.length = 0; Q.Store.setSetting('reciter', Q.RECITERS.find((r) => r.id !== Q.Store.settings.reciter).id); });
  await pg.waitForFunction(() => window.__get.includes(Q.Store.settings.reciter + '/' + Q.Data.idx(112, 3))); await playsNow(pg);
  await sanity(pg, 'Player Pause/Weiter');
  await ctx.close();
});

test('Leser „Wie im Buch“: umschalten, Vers antippen, abspielen, Lesezeichen, Notiz, gelesen', async () => {
  const { ctx, pg } = await openApp('/read/2/255');
  await pg.waitForFunction(() => !document.getElementById('splash'));   // sonst verschiebt das Test-Werkzeug beim Tippen selbst die Seite
  const y0 = await pg.evaluate(() => scrollY);
  await pg.locator('button[aria-label="Darstellung"]').click(); await pg.waitForTimeout(350);
  assert(Math.abs(await pg.evaluate(() => scrollY) - y0) < 5, 'Die Seite verschiebt sich beim Öffnen des Fensters');
  await pg.locator('.sheet label', { hasText: 'Wie im gedruckten Koran' }).locator('input').click();
  await pg.waitForFunction(() => document.querySelectorAll('.flow-page').length === 48);
  const near = await pg.evaluate(() => { const r = document.getElementById('v' + Q.Data.idx(2, 255)).getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
  assert(near, 'Umschalten verliert die Stelle in der Sure: ' + await pg.evaluate(() => location.hash + ' ' + scrollY));
  await setState(pg, (Q) => Q.Store.setSetting('flow', false)); await pg.waitForSelector('article.verse');
  assert(await pg.evaluate(() => location.hash) === '#/read/2/255', 'Zurückschalten verliert die Stelle');
  await setState(pg, (Q) => Q.Store.setSetting('flow', true));
  await pg.keyboard.press('Escape');
  await go(pg, '/page/604');
  assert(await pg.locator('.flow-page .surah-banner').count() === 3 && await pg.locator('.fv').count() === 15, 'Seite 604 unvollständig');
  const text = await pg.evaluate(() => { const [a, b] = Q.Data.pageRange(604); for (let i = a; i < b; i++) if (!document.getElementById('v' + i).textContent.startsWith(Q.Data.ar[i])) return i; return -1; });
  assert(text === -1, 'Verstext stimmt nicht: ' + text);
  const tap = (s, a) => pg.evaluate(([s, a]) => document.getElementById('v' + Q.Data.idx(s, a)).click(), [s, a]);
  await tap(112, 2);
  assert((await pg.locator('.flow-card').innerText()).includes('Allah, der Überlegene'), 'Übersetzung fehlt in der Karte');
  await pg.locator('.flow-card .icon-btn.bm').click();
  assert(await pg.locator('.fv.bm.sel').count() === 1 && await pg.locator('.flow-card .icon-btn.bm.on').count() === 1, 'Lesezeichen wird nicht angezeigt');
  await pg.evaluate(() => Q.Store.setNote(Q.Data.idx(112, 2), 'Meine Notiz'));
  assert((await pg.locator('.flow-card').innerText()).includes('Meine Notiz'), 'Notiz fehlt in der Karte');
  // beim Hören wandern Markierung und Karte mit
  await slowAudio(pg, 1);
  await pg.locator('.flow-card .pbtn').click(); await playsNow(pg);
  assert(await pg.locator('.fv.playing.sel').count() === 1 && await pg.locator('.flow-card .verse[data-ps]').count() === 1, 'laufender Vers nicht markiert');
  await pg.waitForFunction(() => /112:3/.test(document.querySelector('.flow-card').innerText));
  await pg.evaluate(() => Q.Player.stop());
  await pg.waitForFunction(() => Q.Store.isRead(Q.Data.idx(112, 1)));
  await tap(112, 3);
  assert(await pg.locator('.flow-card').count() === 0, 'zweites Antippen schließt die Karte nicht');
  await tap(112, 3); await go(pg, '/quran');
  assert(await pg.locator('.flow-card').count() === 0, 'Karte bleibt nach dem Verlassen stehen');
  await sanity(pg, 'Wie im Buch');
  await ctx.close();
});

test('Zurück führt an die alte Stelle, offene Fenster schließen beim Seitenwechsel', async () => {
  const { ctx, pg } = await openApp('/quran');
  await pg.evaluate(() => scrollTo(0, 3000)); await pg.waitForTimeout(150);
  const y = await pg.evaluate(() => scrollY);
  await go(pg, '/read/36');
  assert(await pg.evaluate(() => scrollY) < 50, 'neue Seite beginnt nicht oben');
  await pg.locator('button[aria-label="Darstellung"]').click(); await pg.waitForSelector('.sheet');
  await pg.goBack(); await pg.waitForFunction((y) => Math.abs(scrollY - y) < 5, y);
  await pg.waitForFunction(() => !document.querySelector('.sheet'));
  await go(pg, '/quran/juz');
  assert(await pg.evaluate(() => scrollY) < 50, 'Juz-Liste beginnt nicht oben');
  await ctx.close();
});

test('Schlaf-Timer: hält am Ende der Sure an, Weiter macht mit der nächsten weiter', async () => {
  const { ctx, pg } = await openApp('/read/112/4'); await slowAudio(pg, 2);
  await pg.locator('button.pbtn').nth(3).click(); await playsNow(pg);
  await pg.locator('#mini button[aria-label="Wiedergabe-Optionen"]').click();
  await btn(pg, 'Ende der Sure').click(); await pg.keyboard.press('Escape');
  assert((await pg.locator('#mini').innerText()).includes('Timer'), 'Timer wird nicht angezeigt');
  await pg.waitForFunction(() => Q.Player.state === 'paused');
  assert(await pg.evaluate(() => Q.Data.sOf[Q.Player.item.i] === 112 && Q.Player.sleep === 0), 'hält nicht in Sure 112 an');
  await pg.locator('#mini .play').click();
  await pg.waitForFunction(() => Q.Player.item && Q.Data.sOf[Q.Player.item.i] === 113);
  await ctx.close();
});

test('Lesezeichen: Farben, Umbenennen, Filter, alle anhören, Rückgängig, Sicherung', async () => {
  const { ctx, pg } = await openApp('/read/112');
  const at = (a) => pg.locator('#v' + (6221 + a - 1));
  assert(await pg.evaluate(() => Q.Data.idx(112, 1)) === 6221, 'Index');
  await at(1).locator('.bm').click();
  await pg.locator('.toast button', { hasText: 'Farbe wählen' }).click();
  await pg.locator('.sheet button', { hasText: 'Bittgebete' }).click();
  await at(2).locator('.bm').click(); await at(3).locator('.bm').click();
  assert(await pg.evaluate(() => Q.Store.bmGroup(6221) === 2 && Q.Store.bookmarks.length === 3), 'Farbe nicht gespeichert');
  // Entfernen und Rückgängig erhält Farbe und Platz
  const before = await pg.evaluate(() => JSON.stringify([Q.Store.bookmarks, Q.Store.state.bmGroups]));
  await at(1).locator('.bm').click();
  assert(await at(1).locator('.bm.on').count() === 0, 'nicht entfernt');
  await pg.locator('.toast button', { hasText: 'Rückgängig' }).click();
  assert(await pg.evaluate(() => JSON.stringify([Q.Store.bookmarks, Q.Store.state.bmGroups])) === before, 'Rückgängig stellt nicht alles wieder her');
  await go(pg, '/bookmarks');
  await pg.locator('.bm-filter .chip', { hasText: 'Bittgebete' }).click();
  assert(await pg.locator('#view .result').count() === 1, 'Filter falsch');
  await btn(pg, 'Umbenennen').click();
  await pg.locator('.sheet input').fill('Freitag'); await pg.locator('.sheet button', { hasText: 'Speichern' }).click();
  await pg.locator('.bm-filter .chip', { hasText: 'Freitag 1' }).waitFor();
  await pg.locator('.bm-filter .chip', { hasText: 'Alle 3' }).click();
  await btn(pg, 'Reihenfolge: Neueste').click();
  assert((await pg.locator('#view .result .rh').first().innerText()).includes('112:1'), 'Koran-Reihenfolge falsch');
  await btn(pg, 'Alle anhören').click();
  await pg.waitForFunction(() => Q.Player.item && Q.Player.item.i === 6223, null, { timeout: 20000 });
  assert(await pg.evaluate(() => { const d = Q.Store.exportJSON(); Q.Store.reset(); const e = Q.Store.bmName(2); Q.Store.importJSON(d); return e === 'Bittgebete' && Q.Store.bmName(2) === 'Freitag' && Q.Store.bmGroup(6221) === 2; }), 'Sicherung vergisst Farben');
  await sanity(pg, 'Farbige Lesezeichen');
  // Vers des Tages: alle Einträge gültig, jeder kommt dran
  const n = await pg.evaluate(() => { const o = Q.dayNum, set = new Set(); for (let d = 20000; d < 20400; d++) { Q.dayNum = () => d; const v = Q.Views.home(); const a = v.el.querySelector('.votd a.btn').getAttribute('href'); if (/undefined|NaN/.test(v.el.querySelector('.votd').textContent)) return -1; set.add(a); if (v.destroy) v.destroy(); } Q.dayNum = o; return set.size; });
  assert(n > 100, 'Vers des Tages: nur ' + n + ' verschiedene');
  await ctx.close();
});

test('Lesezeichen & Notizen durchsuchen', async () => {
  const { ctx, pg } = await openApp('/bookmarks');
  await pg.evaluate(() => { const S = Q.Store, D = Q.Data; S.toggleBookmark(D.idx(2, 255)); S.toggleBookmark(D.idx(112, 1)); S.setNote(D.idx(36, 1), 'Lieblingsstelle vom Freitag'); S.setNote(D.idx(1, 1), 'Anfang'); });
  await pg.evaluate(() => window.dispatchEvent(new HashChangeEvent('hashchange'))); await pg.waitForTimeout(300);
  const q = pg.locator('#view input[aria-label="Lesezeichen und Notizen durchsuchen"]');
  assert(await pg.locator('#view .result').count() === 2, 'Lesezeichen fehlen');
  await q.fill('Ikhlas'); await pg.waitForTimeout(300);
  assert(await pg.locator('#view .result').count() === 1, 'Suche nach Surenname filtert nicht');
  await q.fill('2:255'); await pg.waitForTimeout(300);
  assert(await pg.locator('#view .result').count() === 1, 'Suche nach Versangabe filtert nicht');
  await pg.locator('#view .seg button', { hasText: 'Notizen' }).click();
  await q.fill('freitag'); await pg.waitForTimeout(300);
  assert(await pg.locator('#view .result').count() === 1, 'Suche im Notiztext filtert nicht');
  await q.fill('xyzxyz'); await pg.waitForTimeout(300);
  assert((await pg.locator('#view').innerText()).includes('Nichts gefunden'), 'Hinweis „Nichts gefunden“ fehlt');
  await sanity(pg, 'Lesezeichen-Suche');
  await ctx.close();
});

test('Suche: Vers-Sprung, Deutsch und Arabisch', async () => {
  const { ctx, pg } = await openApp('/search?q=2:255');
  await pg.locator('#view a.item.cur').first().waitFor();
  assert(await pg.locator('#view a.item.cur').count() === 1, 'Sprung zu 2:255 fehlt');
  await go(pg, '/search?q=Barmherzigkeit');
  assert(await pg.locator('#view a.result').count() > 5, 'zu wenige Treffer für „Barmherzigkeit“');
  await go(pg, '/search?q=' + encodeURIComponent('الرحمن'));
  assert(await pg.locator('#view a.result mark').count() > 0, 'arabische Treffer werden nicht markiert');
  await sanity(pg, 'Suche');
  // ein Treffer wird geöffnet: die Suche landet unter „Zuletzt gesucht“
  await pg.locator('#view a.result').first().click();
  await pg.waitForSelector('#view article.verse');
  await go(pg, '/search?q=');
  assert(await pg.locator('#view .chips button', { hasText: 'الرحمن' }).count() === 2, 'Suche fehlt unter „Zuletzt gesucht“'); // dazu der Vorschlag „Zum Ausprobieren“
  await btn(pg, 'Verlauf löschen').click();
  assert(await pg.locator('#view .chips button', { hasText: 'الرحمن' }).count() === 1, 'Verlauf wird nicht gelöscht');
  await ctx.close();
});

test('Suche: gewöhnliche arabische Schreibweise, ß/ss, arabische Ziffern, Surennamen', async () => {
  const { ctx, pg } = await openApp('/search?q=' + encodeURIComponent('الكتاب'));
  await pg.locator('#view a.result mark').first().waitFor();
  const r = await pg.evaluate(async () => {
    await Q.Data.loadSimple();
    const n = (q) => Q.Data.search(q).total;
    // jedes Wort der gewöhnlichen Schreibweise gehört zu genau einem angezeigten Wort
    const off = Q.Data.ar.filter((t, i) => Q.Data.foldAr(t).split(' ').filter((w) => w && w !== '۞' && w !== '۩').length !== Q.Data.simple[i].split(' ').length).length;
    return { off, ar: ['الصلاة', 'العالمين', 'السماوات', 'إبراهيم', 'يا أيها'].map(n), copy: n(Q.Data.ar[2].split(' ')[0]), de: [n('dass'), n('daß'), n('umfasst')], jump: Q.Data.search('٢:٢٥٥').jump, names: ['Baqarah', 'Yaseen', 'ya sin', 'Rahmaan'].map((q) => Q.Data.search(q).surahs.map((s) => s.n)) };
  });
  assert(r.off === 0, r.off + ' Verse passen nicht Wort für Wort');
  assert(r.ar.every((x) => x > 20), 'arabische Suche: ' + r.ar);
  assert(r.copy > 0, 'kopierter Text aus der App wird nicht gefunden');
  assert(r.de[0] >= r.de[1] && r.de[1] > 500 && r.de[2] > 5, 'ß/ss: ' + r.de);
  assert(r.jump && r.jump.s === 2 && r.jump.a === 255, 'arabische Ziffern');
  assert(r.names[0].includes(2) && r.names[1].includes(36) && r.names[2].includes(36) && r.names[3].includes(55), 'Surennamen: ' + JSON.stringify(r.names));
  await go(pg, '/search?q=dass');
  assert((await pg.locator('#view a.result mark').first().innerText()).toLowerCase() === 'daß', 'Markierung bei ß verrutscht');
  await sanity(pg, 'Suche');
  await ctx.close();
});

test('Zwei Fenster überschreiben sich nicht; kaputte Sicherung und kaputter Speicher', async () => {
  const { ctx, pg } = await openApp('/bookmarks');
  const b = await ctx.newPage(); await b.goto(BASE + '/'); await ready(b);
  await pg.evaluate(() => { Q.Store.toggleBookmark(10); Q.Store.setSetting('arSize', 40); Q.Store.flush(); });
  await b.waitForFunction(() => Q.Store.isBookmarked(10) && Q.Store.settings.arSize === 40);
  await b.evaluate(() => { Q.Store.setNote(5, 'vom zweiten Fenster'); Q.Store.flush(); });
  await pg.waitForFunction(() => Q.Store.getNote(5) === 'vom zweiten Fenster' && Q.Store.isBookmarked(10));
  // beide ändern gleichzeitig (noch nicht gespeichert): beides bleibt
  await pg.evaluate(() => Q.Store.addToLearn([1]));
  await b.evaluate(() => { Q.Store.toggleBookmark(20); Q.Store.flush(); });
  await pg.waitForTimeout(700);
  assert(await pg.evaluate(() => Q.Store.inLearn(1) && Q.Store.isBookmarked(20) && Q.Store.isBookmarked(10)), 'gleichzeitige Änderungen gehen verloren');
  await b.close();
  await pg.evaluate(() => Q.Store.importJSON(JSON.stringify({ app: 'koran-app', data: { bookmarks: null, notes: 'x', srs: { 3: null, 99999: [0, 0] }, quizLists: [null] } })));
  await go(pg, '/learn/list'); await go(pg, '/bookmarks'); await sanity(pg, 'nach kaputter Sicherung');
  await ctx.close();
  const k = await openApp('/', { init: () => { if (!sessionStorage.getItem('einmal')) { sessionStorage.setItem('einmal', '1'); localStorage.setItem('quran-app/v1', '{kaputt'); } } });
  assert(await k.pg.evaluate(() => localStorage.getItem('quran-app/v1.defekt')) === '{kaputt', 'keine Kopie des unlesbaren Stands');
  await k.ctx.close();
});

test('Start: weitere zuletzt gelesene Suren', async () => {
  const { ctx, pg } = await openApp('/');
  await pg.evaluate(() => { const S = Q.Store, i = (s, a) => Q.Data.idx(s, a); S.notePlace(i(18, 10)); S.notePlace(i(2, 5)); S.notePlace(i(2, 7)); S.setLast(i(2, 7)); Q.rerender(); });
  const chips = pg.locator('#view .places a');
  await chips.first().waitFor();
  assert(await chips.count() === 1 && (await chips.first().innerText()).includes('18:10'), 'Al-Kahf fehlt unter „Auch zuletzt gelesen“');
  await chips.first().click();
  await pg.waitForSelector('#view article.verse');
  await ctx.close();
});

test('Leser: lange Sure – Sprung und „Zurück“ treffen genau, Verse werden erst bei Bedarf aufgebaut', async () => {
  const { ctx, pg: page } = await openApp('/read/2/255');
  const top = (n) => page.evaluate((n) => Math.round(document.getElementById('v' + Q.Data.idx(2, n)).getBoundingClientRect().top), n);
  await page.waitForSelector('.verse');
  await page.waitForTimeout(800);
  const t = await top(255);
  assert(t > 40 && t < 160, 'Vers 255 steht nicht oben: ' + t);
  assert(await page.evaluate(() => getComputedStyle(document.querySelector('.verses > .verse')).contentVisibility === 'auto'), 'content-visibility fehlt');
  for (let k = 0; k < 8; k++) { await page.mouse.wheel(0, 700); await page.waitForTimeout(60); }
  await page.waitForTimeout(500);
  const at = () => page.evaluate(() => { const e = [...document.querySelectorAll('.verses .verse')].find((x) => x.getBoundingClientRect().bottom > 100); return [e.id, Math.round(e.getBoundingClientRect().top)]; });
  const before = await at();
  await page.evaluate(() => Q.go('/more'));
  await page.waitForSelector('.menu-list');
  await page.goBack();
  await page.waitForSelector('.verse');
  await page.waitForTimeout(800);
  const after = await at();
  assert(before[0] === after[0] && Math.abs(before[1] - after[1]) <= 3, 'Zurück landet woanders: ' + before + ' / ' + after);
  await sanity(page, 'Ende'); await ctx.close();
});

test('Leseplan: tägliche Erinnerung als Kalender-Termin', async () => {
  const { ctx, pg: page } = await openApp('/plan');
  await page.getByRole('button', { name: /Plan starten/ }).click();
  await page.getByRole('button', { name: /Täglich erinnern/ }).click();
  await page.locator('input[type=time]').fill('23:59');
  const href = await page.getByRole('link', { name: /Google Kalender/ }).getAttribute('href');
  assert(/dates=\d{8}T235900%2F|dates=\d{8}T235900\//.test(href) && /COUNT%3D(30|29)/.test(href), 'Google-Link falsch: ' + href);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Anderer Kalender/ }).click()]);
  const ics = require('fs').readFileSync(await dl.path(), 'utf8');
  assert(dl.suggestedFilename() === 'leseplan-erinnerung.ics', 'Dateiname');
  assert(/BEGIN:VEVENT\r\n/.test(ics) && /DTSTART:\d{8}T235900\r\n/.test(ics) && /RRULE:FREQ=DAILY;COUNT=(30|29)\r\n/.test(ics) && /BEGIN:VALARM/.test(ics), 'Kalenderdatei: ' + ics);
  await sanity(page, 'Ende'); await ctx.close();
});

test('Leser: „Weiter bei Vers …“ beim erneuten Öffnen einer Sure', async () => {
  const { ctx, pg } = await openApp('/');
  await pg.evaluate(() => Q.Store.notePlace(Q.Data.idx(2, 100)));
  await go(pg, '/read/2');
  const chip = pg.locator('.resume-bar button');
  assert((await chip.innerText()).includes('Vers 100'), 'Angebot fehlt');
  await pg.waitForTimeout(2200);
  assert(await pg.evaluate(() => Q.Data.ref(Q.Store.places[0]).a === 100), 'Stelle wurde oben überschrieben');
  await chip.click();
  await pg.waitForTimeout(600);
  const top = await pg.evaluate(() => Math.round(document.getElementById('v' + Q.Data.idx(2, 100)).getBoundingClientRect().top));
  assert(top > 40 && top < 160, 'Vers 100 steht nicht oben: ' + top);
  assert(!(await pg.locator('.resume-bar').count()), 'Angebot bleibt stehen');
  await go(pg, '/read/36');
  assert(!(await pg.locator('.resume-bar').count()), 'Angebot ohne frühere Stelle');
  await sanity(pg, 'Ende'); await ctx.close();
});

test('Karteikarten: letzte Bewertung zurücknehmen', async () => {
  const { ctx, pg } = await openApp('/learn/list');
  await btn(pg, 'Al-Fatiha').click();
  await go(pg, '/learn/review');
  await btn(pg, 'Aufdecken').click();
  await pg.locator('.grade button.g3').click();
  assert(await pg.evaluate(() => Q.Store.learnStats().due) === 6, 'Bewertung nicht gezählt');
  await btn(pg, 'Letzte Bewertung zurücknehmen').click();
  assert(await pg.evaluate(() => Q.Store.learnStats().due === 7 && !Q.Store.today().r), 'Zurücknehmen klappt nicht');
  assert((await pg.locator('#view .session-head').innerText()).includes('0 / 7'), 'Zähler nicht zurückgesetzt');
  assert(await btn(pg, 'Letzte Bewertung zurücknehmen').count() === 0, 'nur ein Schritt zurück');
  await sanity(pg, 'Zurücknehmen');
  await ctx.close();
});

test('Wiederholungszeiten selbst einstellen: Plan, immer wieder, fertig, zurück an den Anfang', async () => {
  const { ctx, pg } = await openApp('/learn/list');
  await btn(pg, 'Al-Fatiha').click();
  await btn(pg, 'Wiederholungszeiten einstellen').click();
  await sanity(pg, 'Fenster Standard');
  assert(await pg.locator('.sheet .rh-row input').count() === 8, 'Standard: 7 Zeilen und „immer wieder“');
  // zwei Wiederholungen (2 Tage, 1 Woche), danach jeden Monat
  for (let k = 0; k < 5; k++) await pg.locator('.sheet .rh-row button').last().click();
  await pg.getByLabel('Wiederholung: Anzahl').nth(0).fill('2');
  await pg.getByLabel('Wiederholung: Anzahl').nth(1).fill('1');
  await pg.getByLabel('Wiederholung: Tage, Wochen oder Monate').nth(1).selectOption('7');
  await pg.getByLabel('Immer wieder: Anzahl').fill('');
  await btn(pg, 'Speichern').click();
  assert((await pg.locator('.sheet .rh-err').innerText()).includes('ganze Zahl'), 'leeres Feld nicht gemeldet');
  await pg.getByLabel('Immer wieder: Anzahl').fill('1');
  await btn(pg, 'Speichern').click();
  assert(JSON.stringify(await pg.evaluate(() => Q.Store.rhythm)) === '{"steps":[2,7],"cycle":30}', 'Plan nicht gespeichert');
  const run = await pg.evaluate(() => {
    const S = Q.Store, i = 0, t = Q.dayNum(), at = () => [S.srs[i][0], S.srs[i][1] - t], out = [];
    for (let k = 0; k < 4; k++) { S.grade(i, 2); out.push(at()); }
    S.grade(i, 0); out.push(at()); S.grade(i, 2, true); out.push(at());
    return out;
  });
  assert(JSON.stringify(run) === '[[1,2],[2,7],[3,30],[3,30],[1,0],[1,2]]', 'Abstände falsch: ' + JSON.stringify(run));
  // ohne „immer wieder“: nach der letzten Wiederholung ist die Karte fertig; ein Fehler holt sie zurück
  const done = await pg.evaluate(() => {
    const S = Q.Store, t = Q.dayNum();
    S.setRhythm({ steps: [2, 7], cycle: 0 }); S.srs[1] = [2, t]; const next = S.nextStep(1, 2).days; S.grade(1, 2);
    const o = { fertig: S.isDone(next) && S.isDone(S.srs[1][1]), faellig: S.dueList(t + 5000).includes(1) };
    S.recall([1]); o.zurueck = [S.srs[1][0], S.srs[1][1] - t];
    S.srs[2] = [3, 999999]; S.setRhythm({ steps: [2, 7], cycle: 30 }); o.wieder = S.srs[2][1] - t;
    S.learnWord(5); o.wort = S.words[5][1] - t; S.gradeWord(5, true); o.wort2 = S.words[5][1] - t; S.gradeWord(5, false); o.wort3 = S.words[5][1] - t;
    return o;
  });
  assert(JSON.stringify(done) === '{"fertig":true,"faellig":false,"zurueck":[1,0],"wieder":30,"wort":2,"wort2":7,"wort3":2}', 'fertig/zurück falsch: ' + JSON.stringify(done));
  await pg.reload(); await pg.waitForFunction(() => window.Q && Q.Store);
  assert(await pg.evaluate(() => Q.Store.rhythm.cycle) === 30, 'Plan nach Neustart weg');
  // Online-Abgleich und Sicherung nehmen den Plan mit; „Standard“ entfernt ihn wieder
  const sync = await pg.evaluate(() => { const C = Q.Cloud, o = C.unpack(C.merge(C.pack(), {}, {})); const j = Q.Store.exportJSON(); Q.Store.setRhythm(null); const weg = !Q.Store.state.rhythm; Q.Store.importJSON(j); return [o.rhythm.cycle, weg, Q.Store.rhythm.cycle]; });
  assert(JSON.stringify(sync) === '[30,true,30]', 'Abgleich/Sicherung: ' + JSON.stringify(sync));
  await go(pg, '/settings');
  await btn(pg, 'Einstellen').click();
  await btn(pg, 'Standard').click();
  await btn(pg, 'Speichern').click();
  assert(await pg.evaluate(() => !Q.Store.state.rhythm && Q.Store.rhythm.cycle === 240), 'Standard nicht wiederhergestellt');
  await ctx.close();
});

test('Karteikarten: hinzufügen und wiederholen', async () => {
  const { ctx, pg } = await openApp('/learn/list');
  await btn(pg, 'Al-Fatiha').click();
  assert(await pg.evaluate(() => Q.Store.learnStats().total) === 7, 'Al-Fatiha sollte 7 Karten ergeben');
  await go(pg, '/learn/review');
  for (let k = 0; k < 7; k++) {
    await btn(pg, 'Aufdecken').click();
    await pg.locator('.grade button.g2').click();
  }
  assert((await pg.locator('#view').innerText()).includes('wiederholt'), 'Abschluss der Wiederholung fehlt');
  assert(await pg.evaluate(() => Q.Store.learnStats().due) === 0, 'nach dem Wiederholen ist noch etwas fällig');
  await sanity(pg, 'Wiederholen');
  await ctx.close();
});

for (const kind of ['cloze', 'end', 'next', 'prev', 'trans', 'meaning', 'surah', 'order', 'words', 'listen']) {
  test('Quiz: Fragenart ' + kind, async () => {
    const { ctx, pg } = await openApp('/learn', { init: `localStorage.setItem('quran-app/v1', JSON.stringify({ quizModes: ['${kind}'], quizKnown: ['cloze','end','next','prev','trans','meaning','surah','order','words','listen'] }))` });
    await go(pg, '/learn/quiz');
    await pg.locator('#view select').first().selectOption('5');
    await btn(pg, 'Quiz starten').click();
    for (let k = 0; k < 5; k++) {
      const o = pg.locator('#view .opts > button.opt');
      if (await o.count()) { await o.last().click(); await sanity(pg, kind + ' Rückmeldung ' + (k + 1)); await btn(pg, /^(Weiter|Ergebnis ansehen)/).click(); }
      else await answerQuiz(pg);
      await sanity(pg, kind + ' Frage ' + (k + 1));
    }
    assert((await pg.locator('#view').innerText()).includes('von 5 richtig'), 'Ergebnis fehlt');
    await ctx.close();
  });
}

test('Quiz: Verse ordnen – auf einen Vers ziehen tauscht, an den Rand ziehen schiebt ein', async () => {
  const { ctx, pg } = await openApp('/learn', { init: `localStorage.setItem('quran-app/v1', JSON.stringify({ quizModes: ['order'], quizKnown: ['cloze','end','next','prev','trans','meaning','surah','order','words','listen'] }))` });
  await go(pg, '/learn/quiz');
  await btn(pg, 'Quiz starten').click();
  const rows = pg.locator('#view .opts > .opt[data-v]');
  await pg.waitForFunction(() => document.querySelectorAll('#view .opts > .opt[data-v]').length >= 3);
  const order = () => pg.evaluate(() => [...document.querySelectorAll('#view .opts > .opt[data-v]')].map((e) => +e.dataset.v));
  const drag = async (from, to, yFrac) => {
    const a = await rows.nth(from).boundingBox(), b = await rows.nth(to).boundingBox();
    const gx = a.width - 30;   // am Versanfang greifen: weiter links kann das Kopfhörer-Symbol sitzen, das spielt ab statt zu ziehen
    await pg.mouse.move(a.x + gx, a.y + a.height / 2); await pg.mouse.down();
    const tx = b.x + gx, ty = b.y + b.height * yFrac;
    for (let k = 1; k <= 8; k++) await pg.mouse.move(a.x + gx + (tx - a.x - gx) * k / 8, a.y + a.height / 2 + (ty - a.y - a.height / 2) * k / 8);
    await pg.waitForTimeout(60); await pg.mouse.up(); await pg.waitForTimeout(300);
  };
  const o0 = await order();
  await drag(0, 2, 0.5);   // genau auf den dritten Vers: tauschen
  const o1 = await order();
  assert(o1[0] === o0[2] && o1[2] === o0[0] && o1[1] === o0[1], 'Verse werden nicht getauscht: ' + o0 + ' → ' + o1);
  await drag(0, 2, 0.95);  // an den unteren Rand des dritten Verses: einschieben
  const o2 = await order();
  assert(o2[0] === o1[1] && o2[1] === o1[2] && o2[2] === o1[0], 'Einschieben funktioniert nicht mehr: ' + o1 + ' → ' + o2);
  await sanity(pg, 'Verse tauschen');
  await ctx.close();
});

test('Quiz: „Weiter“ ist nach jeder Antwort ohne Scrollen sichtbar', async () => {
  for (const kind of ['prev', 'meaning', 'trans', 'words', 'order']) {
    const st = { quizKnown: ['cloze','end','next','prev','trans','meaning','surah','order','words','listen'], quizModes: [kind], quizLists: [{ id: 'x', name: 'Lang', ranges: [{ t: 's', a: 2, b: 2 }] }], quizActive: 'x' };
    const { ctx, pg } = await openApp('/learn', { viewport: { width: 360, height: 640 }, init: `localStorage.setItem('quran-app/v1', ${JSON.stringify(JSON.stringify(st))})` });
    await go(pg, '/learn/quiz');
    await btn(pg, 'Quiz starten').click();
    for (let k = 0; k < 4; k++) {
      assert(await pg.evaluate(() => scrollY) === 0, kind + ': neue Frage beginnt nicht oben');
      const good = k % 2 === 0;
      if (await pg.locator('.opts > button.opt').count()) {
        const c = await pg.evaluate(() => Q.Store.state.quizRun.qn.correct);
        await pg.locator('.opts > button.opt' + (good ? '[data-v="' + c + '"]' : ':not([data-v="' + c + '"])')).first().click();
      } else {
        for (let j = 0; j < 4 && !(await pg.locator('.q-done').count()); j++) {
          if (await btn(pg, 'Lösung zeigen').count()) await btn(pg, 'Lösung zeigen').click(); else await btn(pg, 'Prüfen').click();
        }
      }
      await pg.waitForTimeout(500);
      const r = await pg.evaluate(() => {
        const b = document.querySelector('.q-done .btn.primary.block').getBoundingClientRect(), nav = document.querySelector('#nav').getBoundingClientRect();
        return { ok: b.top > 0 && b.bottom <= nav.top, b: b.bottom, nav: nav.top, green: !!document.querySelector('.q-done .notice.good') };
      });
      assert(r.ok, kind + ': „Weiter“ liegt außerhalb des Bildschirms (' + r.b + ' / ' + r.nav + ')');
      if (['prev', 'meaning', 'trans'].includes(kind)) assert(r.green === good, kind + ': Farbe der Rückmeldung stimmt nicht');
      assert(!(await pg.locator('.opts > .opt.ok.bad').count()), kind + ': Lösung ist rot statt grün');
      if (process.env.BILD) await pg.screenshot({ path: process.env.BILD + '/' + kind + k + '.png' });
      await btn(pg, /^(Weiter|Ergebnis ansehen)/).click();
    }
    await sanity(pg, kind + ' Leiste');
    await ctx.close();
  }
});

test('Quiz: sehr kleiner Bereich (nur letzte Verse von Suren)', async () => {
  const ranges = [{ t: 'v', s: 114, a: 6, b: 6 }, { t: 'v', s: 113, a: 5, b: 5 }, { t: 'v', s: 112, a: 4, b: 4 }, { t: 'v', s: 111, a: 5, b: 5 }];
  for (const kind of ['next', 'prev', 'cloze', 'end', 'meaning', 'order', 'words']) {
    const st = { quizKnown: ['cloze','end','next','prev','trans','meaning','surah','order','words','listen'], quizModes: [kind], quizLists: [{ id: 'x', name: 'Klein', ranges }], quizActive: 'x' };
    const { ctx, pg } = await openApp('/learn', { init: `localStorage.setItem('quran-app/v1', ${JSON.stringify(JSON.stringify(st))})` });
    await go(pg, '/learn/quiz');
    await pg.locator('#view select').first().selectOption('5');
    await btn(pg, 'Quiz starten').click();
    for (let k = 0; k < 5; k++) { await answerQuiz(pg); await sanity(pg, 'klein/' + kind + ' Frage ' + (k + 1)); }
    await ctx.close();
  }
});

test('Quiz: keine mehrdeutigen Fragen (Kehrvers in Sure 55)', async () => {
  for (const kind of ['next', 'prev', 'trans', 'end', 'meaning']) {
    const st = { quizKnown: ['cloze','end','next','prev','trans','meaning','surah','order','words','listen'], quizModes: [kind], quizLists: [{ id: 'x', name: 'Rahman', ranges: [{ t: 's', a: 55, b: 55 }] }], quizActive: 'x' };
    const { ctx, pg } = await openApp('/learn', { init: `localStorage.setItem('quran-app/v1', ${JSON.stringify(JSON.stringify(st))})` });
    await go(pg, '/learn/quiz');
    await pg.locator('#view select').first().selectOption('20');
    await btn(pg, 'Quiz starten').click();
    const refrain = await pg.evaluate(() => Q.Data.ar[Q.Data.idx(55, 13)]);
    for (let k = 0; k < 20; k++) {
      const r = await pg.evaluate(() => {
        const prompt = document.querySelector('.q-prompt .ar-big'), opts = [...document.querySelectorAll('.opts > .opt')].map((o) => o.innerText.trim());
        return { prompt: prompt ? prompt.innerText.trim() : '', opts };
      });
      assert(new Set(r.opts).size === r.opts.length, kind + ': zwei Antworten mit gleichem Wortlaut');
      if (kind === 'next' || kind === 'prev') assert(r.prompt !== refrain, kind + ': der Kehrvers ist als Frage mehrdeutig');
      await answerQuiz(pg);
    }
    await ctx.close();
  }
});

test('Quiz: neue Fragearten werden bei alter Auswahl eingeschaltet; „Falsche nochmal üben“', async () => {
  const { ctx, pg } = await openApp('/learn', { init: `localStorage.setItem('quran-app/v1', JSON.stringify({ quizModes: ['cloze', 'trans'] }))` });
  await go(pg, '/learn/quiz');
  const modes = await pg.evaluate(() => Q.Store.state.quizModes);
  for (const m of ['end', 'prev', 'meaning']) assert(modes.includes(m), 'neue Frageart ' + m + ' ist nicht eingeschaltet');
  assert(!modes.includes('surah'), 'abgewählte Frageart wurde wieder eingeschaltet');
  // nur Bedeutung erkennen, immer falsch antworten
  await setState(pg, (Q) => { Q.Store.state.quizModes = ['meaning']; });
  await pg.reload(); await ready(pg); await go(pg, '/learn/quiz');
  await pg.locator('#view select').first().selectOption('5');
  await btn(pg, 'Quiz starten').click();
  for (let k = 0; k < 5; k++) {
    await pg.locator('#view .opts > .opt:not([data-v="' + (await pg.evaluate(() => Q.Store.state.quizRun.qn.correct)) + '"])').first().click();
    await btn(pg, /^(Weiter|Ergebnis ansehen)/).click();
  }
  assert((await pg.locator('#view').innerText()).includes('0 von 5 richtig'), 'Ergebnis stimmt nicht');
  await btn(pg, 'Falsche nochmal üben').click();
  const pool = await pg.evaluate(() => Q.Store.state.quizRun && Q.Store.state.quizRun.qn.i);
  assert(typeof pool === 'number', 'Übungsrunde startet nicht');
  await sanity(pg, 'Falsche nochmal üben');
  await ctx.close();
});

test('Quiz: Stand bleibt erhalten (Wechsel und Neustart der App)', async () => {
  const { ctx, pg } = await openApp('/learn/quiz');
  await btn(pg, 'Quiz starten').click();
  await answerQuiz(pg); await answerQuiz(pg);
  const at = () => pg.locator('#view .session-head small').innerText();
  assert(await at() === '3 / 10', 'Zähler sollte 3 / 10 zeigen');
  await go(pg, '/'); await go(pg, '/learn/quiz');
  assert(await at() === '3 / 10', 'nach dem Wechsel der Ansicht ist der Quiz-Stand weg');
  await pg.reload(); await ready(pg);
  assert(await at() === '3 / 10', 'nach dem Neuladen der App ist der Quiz-Stand weg');
  await btn(pg, 'Quiz beenden').click();
  await pg.locator('.sheet button', { hasText: /^Neu beginnen$/ }).click();
  await pg.waitForTimeout(300);
  assert(await btn(pg, 'Quiz starten').count() === 1, 'Neu beginnen führt nicht zur Quiz-Auswahl');
  await sanity(pg, 'Quiz-Stand');
  await ctx.close();
});

test('Hifz-Trainer: abspielen und Wörter verbergen', async () => {
  const { ctx, pg } = await openApp('/learn/hifz?s=1&from=1&to=3&go=1');
  await pg.locator('.hifz-float button[aria-label="Play/Pause"]').click();
  await pg.waitForFunction(() => Q.Player.opts.ctx === 'hifz' && document.querySelector('#view .verse.playing'), null, { timeout: 8000 });
  await btn(pg, 'Mehr').click(); await btn(pg, 'Mehr').click();
  assert(await pg.locator('#view .w.hid').count() > 3, 'Wörter werden nicht verborgen');
  await sanity(pg, 'Hifz');
  await ctx.close();
});

test('Quiz: „Anhören“ vor der Antwort – auch ein zweites Tippen während des Ladens startet die Wiedergabe', async () => {
  const { ctx, pg } = await openApp('/learn', { init: `localStorage.setItem('quran-app/v1', JSON.stringify({ quizModes: ['surah'], quizKnown: ['cloze','end','next','prev','trans','meaning','surah','order','words','listen'] }))` });
  await go(pg, '/learn/quiz');
  await btn(pg, 'Quiz starten').click();
  await pg.locator('#view .q-prompt button', { hasText: 'Anhören' }).waitFor();
  await pg.evaluate(() => { const has = Q.Offline.has, get = Q.Offline.get; Q.Offline.has = () => true; Q.Offline.get = async (k) => { await Q.sleep(500); return get(k).catch(() => null); }; });
  await pg.evaluate(() => { window.__played = false;   Q.Player.el.addEventListener('loadedmetadata', () => { if (!/^data:/.test(Q.Player.el.src)) window.__played = true; }); });
  const b = pg.locator('#view .q-prompt button', { hasText: 'Anhören' });
  await b.click(); await pg.waitForTimeout(150); await b.click();
  await pg.waitForTimeout(2500);
  assert(await pg.evaluate(() => window.__played), 'Der Vers wurde nach dem zweiten Tippen nicht abgespielt');
  await ctx.close();
});

test('Hifz-Trainer: beginnt bei Vers 1 (auch bei langsamem Laden), schwebende Leiste, Pause zwischen den Versen', async () => {
  const { ctx, pg } = await openApp('/learn/hifz?s=112&from=1&to=3&go=1');
  // Laden künstlich verzögern (wie eine langsame SD-Karte): der kurze Entsperr-Ton darf nichts weiterschalten
  await pg.evaluate(() => { const has = Q.Offline.has, get = Q.Offline.get; const slow = (k) => /Alafasy_128kbps\/622[1-3]$/.test(k); Q.Offline.has = (k) => slow(k) || has(k); Q.Offline.get = async (k) => { if (!slow(k)) return get(k); await new Promise((r) => setTimeout(r, 400)); const r = await fetch('https://everyayah.com/x.mp3'); return r.blob(); }; });
  await pg.evaluate(() => { window.__seq = []; Q.bus.on('player:item', ({ item }) => { if (item && !item.bsm) window.__seq.push(Q.Data.ref(item.i).a); }); });
  // Leiste ist fest am unteren Rand sichtbar, auch nach dem Scrollen
  await pg.evaluate(() => scrollTo(0, 99999));
  const box = await pg.locator('.hifz-float .mini').boundingBox();
  assert(box && box.y + box.height <= 844 && box.y > 400, 'Leiste liegt nicht unten im Bild');
  await pg.locator('.hifz-float button[aria-label="Play/Pause"]').click();
  await pg.waitForFunction(() => Q.Player.state === 'playing' && !/^data:/.test(Q.Player.el.src), null, { timeout: 8000 });
  const first = await pg.evaluate(() => Q.Player.item && Q.Data.ref(Q.Player.item.i).a);
  assert(first === 1, 'Training beginnt nicht bei Vers 1, sondern bei ' + first);
  await pg.evaluate(() => Q.Player.stop());
  // Pause nach jedem Vers: 1 Sekunde, Anhalten und Weiter mitten in der Pause
  await pg.locator('#hifz-gap').selectOption('2');
  assert(await pg.evaluate(() => Q.Store.settings.hifzGap) === '2', 'Pause wird nicht gespeichert');
  await pg.evaluate(() => { window.__seq = []; });
  await pg.locator('.hifz-float button[aria-label="Play/Pause"]').click();
  await pg.waitForFunction(() => window.__seq.length >= 1, null, { timeout: 8000 });
  await pg.waitForFunction(() => Q.Player.el.ended || Q.Player.el.paused || Q.Player.el.currentTime > 0.2, null, { timeout: 5000 });
  const t0 = Date.now();
  await pg.waitForFunction(() => window.__seq.length >= 2, null, { timeout: 12000 });
  assert(Date.now() - t0 >= 1500, 'keine Pause zwischen den Versen (' + (Date.now() - t0) + ' ms)');
  await pg.evaluate(() => { Q.Player.stop(); });
  await sanity(pg, 'Hifz mit Pause');
  await ctx.close();
});

test('Hifz-Trainer: merkt sich die Stelle, Weiterlernen, schrittweise verbergen, nächster Abschnitt', async () => {
  const { ctx, pg } = await openApp('/learn/hifz?s=112&from=1&to=2');
  await pg.locator('#view .setrow', { hasText: 'Schritt für Schritt' }).locator('input').click();
  await btn(pg, 'Training starten').click();
  await pg.evaluate(() => { window.__hid = []; Q.bus.on('player:item', () => { window.__hid[Q.Player.blk] = document.querySelectorAll('#view .w.hid').length; }); });
  await pg.locator('.hifz-float button[aria-label="Play/Pause"]').click();
  await pg.waitForFunction(() => Q.Player.blk === 1 && Q.Player.pos === 1, null, { timeout: 25000 });
  assert(await pg.locator('#view .w.hid').count() > 0, 'Im zweiten Durchgang ist nichts verborgen');
  // App verlassen und neu laden: Startseite bietet genau diese Stelle an
  await go(pg, '/'); await pg.waitForTimeout(400); await pg.reload();
  const card = pg.locator('#view .hifz-resume'); await card.waitFor();
  assert(/Vers 2, Durchgang 2 von 2/.test(await card.innerText()), 'Stelle nicht gemerkt: ' + await card.innerText());
  await card.click();
  await pg.locator('.hifz-float button[aria-label="Play/Pause"]').click();
  await pg.waitForFunction(() => Q.Player.item && Q.Player.active);
  assert(await pg.evaluate(() => Q.Player.pos === 1 && Q.Player.blk === 1), 'Training geht nicht an der alten Stelle weiter');
  // Ende: als auswendig eintragen und mit dem nächsten Abschnitt weitermachen
  await pg.locator('.sheet').getByText('Abschnitt geschafft').waitFor({ timeout: 20000 });
  await pg.locator('.sheet button', { hasText: 'Kann ich auswendig' }).click();
  assert(await pg.evaluate(() => Q.Store.knownCount()) === 2, 'Verse nicht eingetragen');
  await pg.locator('.sheet button', { hasText: 'Weiter mit 3–4' }).click();
  await pg.waitForFunction(() => document.querySelector('#h' + Q.Data.idx(112, 3)) && !document.querySelector('#h' + Q.Data.idx(112, 1)));
  assert(await pg.locator('.hifz-float').count() === 1, 'Leiste doppelt oder fehlt');
  await go(pg, '/');
  assert(/Vers 3–4/.test(await pg.locator('#view .hifz-resume').innerText()), 'Nächster Abschnitt fehlt auf der Startseite');
  await sanity(pg, 'Startseite mit Hifz');
  await ctx.close();
});

test('Auswendig gelernt: Suren abhaken, Rückgängig, einzelne Verse, Üben', async () => {
  const { ctx, pg } = await openApp('/learn/known');
  const row = pg.locator('.dl-row', { hasText: '112. ' });
  await row.locator('.known-tick').click();
  assert(await pg.evaluate(() => Q.Store.knownCount()) === 4, 'Sure nicht eingetragen');
  assert(/1 ganze Sure/.test(await pg.locator('#view').innerText()), 'Zusammenfassung falsch');
  await pg.locator('.toast button', { hasText: 'Rückgängig' }).click();
  assert(await pg.evaluate(() => Q.Store.knownCount()) === 0, 'Rückgängig klappt nicht');
  await row.locator('.known-open').click();
  await pg.locator('.sheet .known-grid button').nth(0).click(); await pg.locator('.sheet .known-grid button').nth(1).click();
  await pg.locator('.sheet button', { hasText: 'Zum Wiederholen vormerken' }).click();
  assert(await pg.evaluate(() => Q.Store.learnStats().total) === 2, 'Karteikarten fehlen');
  await pg.reload(); await row.waitFor();
  assert(/2 von 4 Versen/.test(await row.innerText()), 'Nach Neustart vergessen');
  await row.locator('a[aria-label$="üben"]').click();
  await pg.waitForFunction(() => document.querySelector('#h' + Q.Data.idx(112, 3)) && !document.querySelector('#h' + Q.Data.idx(112, 2)));
  await sanity(pg, 'Auswendig');
  await ctx.close();
});

test('Quiz: „Auswendiges prüfen“ fragt nur eigene Verse, Fehler werden Karteikarten (auch nach Neustart)', async () => {
  const { ctx, pg } = await openApp('/learn/quiz', { init: `if (!localStorage.getItem('quran-app/v1')) localStorage.setItem('quran-app/v1', JSON.stringify({ quizModes: ['meaning'], quizKnown: ['cloze','end','next','prev','trans','meaning','surah','order','words','listen'] }))` });
  await btn(pg, 'Verse eintragen').waitFor();
  const [a, b] = await pg.evaluate(() => { const a = Q.Data.idx(105, 1), b = Q.Data.idx(107, 1); Q.Store.setKnown(a, b, true); Q.Store.setKnown(a, a + 1, true); Q.Store.recall([a]); Q.Store.srs[a] = [3, Q.dayNum() + 9]; Q.Store.flush(); return [a, b]; });
  await go(pg, '/learn/known');
  await pg.locator('#view a', { hasText: 'Auswendiges prüfen' }).click();
  const o = pg.locator('#view .opts > button.opt');
  for (let k = 0; k < 10; k++) {
    await o.first().waitFor();
    const i = await pg.evaluate(() => Q.Store.state.quizRun.qn.i);
    assert(i >= a && i < b, 'Frage außerhalb der auswendig gelernten Verse: ' + i);
    const n = await o.count();
    await o.nth(k % n).click();
    if (k === 4) { await pg.evaluate(() => Q.Store.flush()); await pg.reload(); await btn(pg, /^Weiter/).waitFor(); }
    await btn(pg, /^(Weiter|Ergebnis ansehen)/).click();
  }
  await pg.locator('.score-ring').waitFor();
  const res = await pg.evaluate(() => { const t = document.querySelector('#view').innerText; return { right: +/(\d+) von 10 richtig/.exec(t)[1], note: t.includes('liegen jetzt in deinen Karteikarten'), again: +(/Falsche nochmal üben \((\d+)/.exec(t) || [0, 0])[1], due: Q.Store.dueList().length }; });
  assert(res.right === 10 || (res.note && res.due === res.again), 'Fehler nicht in den Karteikarten: ' + JSON.stringify(res));
  await sanity(pg, 'Auswendiges prüfen');
  await ctx.close();
});

test('Hifz-Trainer: selbst aufnehmen, anhören, vergleichen', async () => {
  const { ctx, pg } = await openApp('/learn/hifz?s=112&from=1&to=4&go=1');
  await btn(pg, 'Aufnahme starten').click();
  await pg.waitForSelector('.rec-live');
  await pg.waitForTimeout(1300);
  await btn(pg, 'Stopp').click();
  await btn(pg, 'Vergleichen').waitFor();
  assert(/Deine Aufnahme · 0:0[1-9]/.test(await pg.locator('.rec-info').innerText()), 'Länge der Aufnahme fehlt');
  await btn(pg, 'Vergleichen').click();
  await pg.waitForFunction(() => Q.Player.opts.ctx === 'hifz-cmp' && Q.Player.active);
  // nach dem Rezitator läuft automatisch die eigene Aufnahme
  await pg.waitForFunction(() => !Q.Player.active && /Pause/.test(document.querySelector('.rec-card').innerText), null, { timeout: 15000 });
  const dl = pg.waitForEvent('download');
  await btn(pg, 'Speichern').click();
  assert(/^Meine-Rezitation-112-1-4\.(webm|m4a|ogg)$/.test((await dl).suggestedFilename()), 'Dateiname der Aufnahme stimmt nicht');
  await pg.locator('.rec-card button[aria-label="Aufnahme löschen"]').click();
  await btn(pg, 'Aufnahme starten').waitFor();
  await sanity(pg, 'Hifz-Aufnahme');
  await ctx.close();
});

test('Dialoge: Tab-Taste bleibt im Fenster, Escape schließt', async () => {
  const { ctx, pg } = await openApp('/read/1', { viewport: { width: 1280, height: 800 }, desktop: true });
  await pg.locator('#v0 button[aria-label="Mehr"]').click();
  await pg.waitForSelector('.sheet');
  for (let k = 0; k < 15; k++) await pg.keyboard.press('Tab');
  assert(await pg.evaluate(() => !!document.activeElement.closest('.sheet')), 'Fokus hat das Fenster verlassen');
  await pg.keyboard.press('Shift+Tab');
  assert(await pg.evaluate(() => !!document.activeElement.closest('.sheet')), 'Fokus hat das Fenster verlassen (rückwärts)');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  assert(await pg.locator('.sheet').count() === 0, 'Escape schließt das Fenster nicht');
  await ctx.close();
});

test('Statistik: gelesene Verse, Quiz je Fragenart, Kalender', async () => {
  const st = { quizModes: ['trans'], quizKnown: ['cloze','end','next','prev','trans','meaning','surah','order','words','listen'] };
  const { ctx, pg } = await openApp('/stats', { init: `if (!localStorage.getItem('quran-app/v1')) localStorage.setItem('quran-app/v1', ${JSON.stringify(JSON.stringify(st))})` });
  await sanity(pg, 'Statistik leer');
  // Sure 112 lesen: oben zwei Verse, nach dem Blättern ans Ende die übrigen – jeder zählt nach gut 1,5 Sekunden
  await go(pg, '/read/112');
  await pg.waitForFunction(() => Q.Store.readCount(Q.Data.idx(112, 1), Q.Data.idx(112, 2) + 1) === 2, null, { timeout: 10000 });
  await pg.evaluate(() => scrollTo(0, 1e5));
  await pg.waitForFunction(() => Q.Store.readCount(Q.Data.idx(112, 1), Q.Data.idx(112, 4) + 1) === 4, null, { timeout: 6000 });
  // ein kurzes Quiz
  await go(pg, '/learn/quiz');
  await pg.locator('#view select').first().selectOption('5');
  await btn(pg, 'Quiz starten').click();
  for (let k = 0; k < 5; k++) await answerQuiz(pg);
  assert(await pg.evaluate(() => Q.Store.state.quizKinds.trans[1]) === 5, 'Quizfragen je Fragenart werden nicht gezählt');
  await go(pg, '/stats');
  await sanity(pg, 'Statistik');
  const kpi = await pg.locator('.kpi').first().innerText();
  assert(/unter 1 %/.test(kpi) && /4 von 6\.236/.test(kpi), 'Kennzahl „Koran gelesen“ stimmt nicht: ' + kpi);
  // Sure 112 im Mosaik ist ganz gelesen und lässt sich antippen
  const cell = pg.locator('.mosaic .hc').nth(111);
  assert(/\bl4\b/.test(await cell.getAttribute('class')), 'Sure 112 ist im Mosaik nicht als ganz gelesen markiert');
  await cell.click();
  assert(/112\. Al-Ikhlas.*4 von 4/.test(await pg.locator('.mosaic + .viz-legend + .viz-readout').innerText()), 'Anzeige zur Sure fehlt');
  await pg.locator('#view .seg button', { hasText: 'Juz' }).click();
  assert(await pg.locator('.mosaic .hc').count() === 30, 'Juz-Ansicht sollte 30 Felder haben');
  // Kalender: heute ist aktiv, Pfeiltasten wählen andere Tage
  assert(!/\bl0\b/.test(await pg.locator('.heat .hc.today').getAttribute('class')), 'heutiger Tag ist im Kalender nicht als aktiv markiert');
  const heatOut = pg.locator('.heat + .viz-legend + .viz-readout');
  assert(/^Heute: .*Quizfragen/.test(await heatOut.innerText()), 'Tagesanzeige im Kalender fehlt');
  await pg.locator('.heat').focus(); await pg.keyboard.press('ArrowLeft');
  assert(!/^Heute/.test(await heatOut.innerText()), 'Pfeiltaste wählt keinen anderen Tag');
  assert(await pg.locator('.hbars .lb', { hasText: 'Übersetzung zuordnen' }).count() === 1, 'Quiz-Balken für die Fragenart fehlt');
  await ctx.close();
});

test('Leseplan: starten, lesen, abhaken, Rückstand, Dauer ändern, geschafft', async () => {
  const { ctx, pg } = await openApp('/plan');
  await sanity(pg, 'Leseplan ohne Plan');
  await pg.locator('.plan-opt', { hasText: '15 Tage' }).click();
  assert(/≈ 40 Seiten am Tag/.test(await pg.locator('.plan-sum').innerText()), 'Seiten je Tag stimmen nicht');
  await btn(pg, 'Plan starten').click();
  await pg.waitForSelector('#view .mosaic');
  await sanity(pg, 'Leseplan läuft');
  assert(await pg.locator('.mosaic .hc').count() === 15, 'Übersicht sollte 15 Tage zeigen');
  let txt = await pg.locator('#view').innerText();
  assert(/Tag 1 von 15/.test(txt) && /Seite 1–40/.test(txt), 'Tag oder Abschnitt stimmt nicht');
  // Startseite zeigt den Plan
  await go(pg, '/');
  assert(/Tag 1 von 15/.test(await pg.locator('.plan-home').innerText()), 'Leseplan fehlt auf der Startseite');
  // im Leser: Hinweis unten, gelesene Verse zählen für den Plan
  await go(pg, '/page/1');
  assert(await pg.locator('.plan-bar').count() === 1, 'Leseplan-Hinweis im Leser fehlt');
  await pg.waitForFunction(() => Q.Store.planHas(0), null, { timeout: 5000 });
  // Abschnitt abhaken und rückgängig machen
  await go(pg, '/plan');
  await btn(pg, 'Abschnitt abhaken').click();
  await pg.waitForFunction(() => Q.Plan.info().todayDone === 40);
  await pg.waitForFunction(() => /Tagesziel erreicht/.test(document.querySelector('#view').innerText));
  await pg.locator('.toast-act', { hasText: 'Rückgängig' }).click();
  await pg.waitForFunction(() => Q.Plan.info().todayDone === 0 && Q.Store.planHas(0));
  // drei Tage später: Rückstand, alles bis heute abhaken
  await setState(pg, (Q) => { Q.Store.state.plan.start -= 3; });
  await go(pg, '/'); await go(pg, '/plan');
  txt = await pg.locator('#view').innerText();
  assert(/Tag 4 von 15/.test(txt) && /Rückstand/.test(txt), 'Rückstand wird nicht angezeigt');
  await btn(pg, 'alles bis Seite 161').click();
  await pg.waitForFunction(() => Q.Plan.info().done === 161);
  await pg.waitForFunction(() => /Tagesziel erreicht/.test(document.querySelector('#view').innerText));
  // ein Tag in der Übersicht
  await pg.locator('.mosaic .hc').nth(5).click();
  assert(/Tag 6\b.*Seite 202–241.*0 von 40/.test(await pg.locator('.mosaic').locator('xpath=../..').locator('.viz-readout').innerText()), 'Anzeige zum Tag stimmt nicht');
  // Dauer ändern: Gelesenes bleibt
  await btn(pg, 'Dauer ändern').click();
  await pg.locator('.sheet .plan-opt', { hasText: '30 Tage' }).click();
  await btn(pg, 'Übernehmen').click();
  await pg.waitForFunction(() => Q.Store.plan.days === 30 && Q.Plan.info().done === 161);
  await sanity(pg, 'Leseplan geändert');
  // den letzten Vers lesen: geschafft
  await setState(pg, (Q) => { Q.Store.markRange(0, 6235); });
  await go(pg, '/page/604/15');
  await pg.waitForFunction(() => Q.Store.plan.done != null, null, { timeout: 6000 });
  assert(await pg.locator('.toast', { hasText: 'Geschafft' }).count() === 1, 'Hinweis „Geschafft“ fehlt');
  await go(pg, '/plan');
  assert(/Geschafft!/.test(await pg.locator('#view').innerText()), 'Abschluss wird nicht angezeigt');
  await sanity(pg, 'Leseplan geschafft');
  await btn(pg, 'Neuen Plan wählen').click();
  await pg.waitForSelector('#view .plan-opts');
  assert(await pg.evaluate(() => Q.Store.plan) === null, 'Plan wurde nicht beendet');
  await ctx.close();
});

test('Vers als Bild: Vorschau, Farben, Speichern', async () => {
  const { ctx, pg } = await openApp('/read/2/255');
  await pg.locator('#v261 .v-actions button[aria-label="Mehr"]').click();
  await btn(pg, 'Als Bild teilen').click();
  const ok = () => pg.waitForFunction(() => {
    const c = document.querySelector('.sheet canvas.verse-img');
    if (!c || c.width !== 1080 || c.height < 300) return false;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let ink = 0; for (let k = 0; k < d.length; k += 4 * 97) if (Math.abs(d[k] - d[0]) + Math.abs(d[k + 1] - d[1]) + Math.abs(d[k + 2] - d[2]) > 120) ink++;
    return ink > 200; // Schrift ist zu sehen
  });
  await ok();
  await pg.locator('.sheet .seg button', { hasText: 'Nacht' }).click();
  await pg.locator('.sheet input.switch').click();
  await ok();
  assert(await pg.evaluate(() => Q.Store.settings.imgTheme === 'night' && Q.Store.settings.imgDe === false), 'Auswahl wird nicht gemerkt');
  const dl = pg.waitForEvent('download');
  await btn(pg, 'Speichern').click();
  assert((await dl).suggestedFilename() === 'Koran-2-255.png', 'Dateiname des Bildes stimmt nicht');
  // Mehrere Verse: Zähler, Rahmen wächst mit, Dateiname
  const h1 = await pg.evaluate(() => document.querySelector('.sheet canvas.verse-img').height);
  await pg.locator('.sheet button[aria-label="Einen Vers mehr"]').click();
  await pg.locator('.sheet button[aria-label="Einen Vers mehr"]').click();
  await pg.waitForTimeout(400);
  assert((await pg.locator('.sheet .stepper .cnt').innerText()) === 'Verse 255–257', 'Zähler zeigt nicht „Verse 255–257“');
  assert(await pg.evaluate((h) => document.querySelector('.sheet canvas.verse-img').height > h, h1), 'Rahmen wächst nicht mit mehreren Versen');
  const dl2 = pg.waitForEvent('download');
  await btn(pg, 'Speichern').click();
  assert((await dl2).suggestedFilename() === 'Koran-2-255-257.png', 'Dateiname bei mehreren Versen stimmt nicht');
  await sanity(pg, 'Vers als Bild');
  await ctx.close();
});

/* Barrierefreiheit mit axe-core: Kontraste, Beschriftungen, Rollen … auf allen Seiten und in allen Farbschemata */
let AXE = null;
try { AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch (e) { /* nicht installiert */ }
test('Barrierefreiheit (axe): alle Seiten in Hell, Dunkel und Sepia', async () => {
  if (!AXE) { console.log('      (übersprungen: axe-core ist nicht installiert)'); return; }
  const { ctx, pg } = await openApp('/');
  const found = [];
  for (const theme of ['light', 'dark', 'sepia']) {
    await setState(pg, (Q, t) => Q.Store.setSetting('theme', t), theme);
    await setState(pg, (Q) => [0, 1, 2, 3, 4, 5].forEach((g) => Q.Store.setBmGroup(6200 + g, g)));   // Lesezeichen in allen Farben
    for (const x of [...ROUTES, 'Buch /page/604']) {
      const r = x.replace('Buch ', '');
      await go(pg, r);
      if (x !== r) { await setState(pg, (Q) => Q.Store.setSetting('flow', true)); await pg.waitForSelector('.fv'); await pg.evaluate(() => document.querySelector('.fv').click()); }   // Ansicht „Wie im Buch“ mit offener Karte
      await pg.waitForTimeout(x !== r ? 300 : 80);
      if (!(await pg.evaluate(() => !!window.axe))) await pg.addScriptTag({ content: AXE });
      const v = await pg.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }))
        .violations.map((x) => x.id + ': ' + x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')));
      for (const x of v) found.push(theme + ' ' + r + ' → ' + x);
    }
    await setState(pg, (Q) => Q.Store.setSetting('flow', false));
  }
  assert(!found.length, found.length + ' Probleme: ' + found.slice(0, 12).join(' | '));
  await ctx.close();
});

test('Einstellungen und Sicherung', async () => {
  const { ctx, pg } = await openApp('/settings');
  await pg.locator('#view .seg button', { hasText: 'Sepia' }).click();
  assert(await pg.evaluate(() => document.documentElement.dataset.theme) === 'sepia', 'Sepia wird nicht übernommen');
  const ok = await pg.evaluate(() => {
    Q.Store.toggleBookmark(5); const dump = Q.Store.exportJSON(); Q.Store.reset();
    const empty = Q.Store.bookmarks.length === 0; Q.Store.importJSON(dump);
    return empty && Q.Store.isBookmarked(5) && Q.Store.settings.theme === 'sepia';
  });
  assert(ok, 'Sichern/Zurücksetzen/Einspielen funktioniert nicht');
  await sanity(pg, 'Einstellungen');
  await ctx.close();
});

test('Offline-Audio: Sure speichern, aus dem Speicher abspielen, ZIP, löschen', async () => {
  const { ctx, pg } = await openApp('/offline');
  const f = await pg.evaluate(() => Q.Store.settings.reciter);
  await pg.locator('#view input[aria-label="Sure filtern"]').fill('112');
  await pg.locator('#view button[aria-label="Sure Al-Ikhlas laden"]').click();
  // Beim ersten Download fragt die App einmal nach dem Speicherort (wo ein eigener Ordner möglich ist)
  if (await pg.evaluate(() => Q.Offline.dirSupported)) {
    await pg.locator('.sheet .place-opt', { hasText: 'Im Browser' }).click();
    assert(await pg.evaluate(() => Q.Store.settings.storeAsked === true), 'Antwort auf die Speicherort-Frage wird nicht gemerkt');
  }
  await pg.waitForFunction((x) => Q.Offline.surahCount(x, 112) === 4, f, { timeout: 15000 });
  // im Leser kommt die Aufnahme jetzt aus dem Gerätespeicher
  await go(pg, '/read/112');
  await pg.locator('#v6222 button[aria-label="Vers abspielen"]').click();
  await pg.waitForFunction(() => Q.Player.active && /^blob:/.test(Q.Player.el.currentSrc || Q.Player.el.src), null, { timeout: 6000 });
  await pg.evaluate(() => Q.Player.stop());
  // ZIP-Datei der Sure
  await go(pg, '/offline');
  await pg.locator('#view .more-box summary').click();   // „Weitere Möglichkeiten“ aufklappen
  await pg.locator('#view select[aria-label="Sure für die ZIP-Datei"]').selectOption('112');
  const dl = pg.waitForEvent('download');
  await btn(pg, 'Als ZIP-Datei speichern').click();
  assert(/^112-.*\.zip$/.test((await dl).suggestedFilename()), 'ZIP-Datei fehlt oder hat einen falschen Namen');
  // wieder löschen
  await pg.locator('#view input[aria-label="Sure filtern"]').fill('112');
  await pg.locator('#view button[aria-label="Gespeicherte Verse löschen"]').click();
  await pg.locator('.sheet button', { hasText: /^Löschen$/ }).click();
  await pg.waitForFunction((x) => Q.Offline.surahCount(x, 112) === 0, f);
  await sanity(pg, 'Offline-Audio');
  await ctx.close();
});

test('Offline-Audio: Vorhandenes wird nicht doppelt geladen, kaputte Dateien neu, Fortsetzen', async () => {
  const { ctx, pg } = await openApp('/', { init: () => { localStorage.setItem('koran-dl-pending', JSON.stringify({ folder: 'Alafasy_128kbps', surahs: [112, 113], label: 'Testpaket' })); } });
  let hits = 0;
  await ctx.route('https://everyayah.com/**', (r) => { hits++; r.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'access-control-allow-origin': '*' }, body: WAV }); });
  await setState(pg, (Q) => { Q.Store.setSetting('reciter', 'Alafasy_128kbps'); Q.Store.setSetting('storeAsked', true); Q.Store.setSetting('basmala', false); });
  const f = 'Alafasy_128kbps';
  // Eine leere (abgebrochene) Datei zählt nicht als vorhanden
  await pg.evaluate(async () => { await Q.Offline.put('Alafasy_128kbps/6221', new Blob([new Uint8Array(50)], { type: 'audio/mpeg' })); });
  await pg.reload(); await ready(pg);
  assert(await pg.evaluate(() => Q.Offline.surahCount('Alafasy_128kbps', 112)) === 0, 'leere Datei wird als vorhanden gezählt');
  // Unterbrochener Download wird angeboten und lässt sich fortsetzen
  await go(pg, '/offline');
  await pg.locator('#view .notice', { hasText: 'Noch nicht fertig' }).waitFor();
  await btn(pg, 'Weiter laden').click();
  await pg.waitForFunction((x) => Q.Offline.surahCount(x, 112) === 4 && Q.Offline.surahCount(x, 113) === 5, f, { timeout: 15000 });
  await pg.waitForFunction(() => !document.querySelector('#view').innerText.includes('Noch nicht fertig'));
  assert(hits === 9, 'erwartet 9 geladene Verse, waren ' + hits);
  assert(await pg.evaluate(() => localStorage.getItem('koran-dl-pending')) === null, 'Merker für unterbrochenen Download bleibt stehen');
  // Juz Amma: nur die fehlenden Verse werden geladen, beim zweiten Mal gar nichts mehr
  const missing = await pg.evaluate(() => { let m = 0; for (let n = 78; n <= 114; n++) m += Q.Offline.surahMissing('Alafasy_128kbps', n); return m; });
  const amma = pg.locator('#view button.dl-big').first();
  assert(/laden · ca\./.test(await amma.innerText()), 'Restmenge wird nicht angezeigt');
  hits = 0;
  await amma.click();
  await pg.waitForFunction(() => { for (let n = 78; n <= 114; n++) if (Q.Offline.surahMissing('Alafasy_128kbps', n)) return false; return true; }, null, { timeout: 60000 });
  await pg.waitForTimeout(300);
  assert(hits === missing, 'Juz Amma: ' + hits + ' Verse geladen, fehlten aber nur ' + missing);
  // vollständig: Knopf zeigt „gespeichert“ und lädt nichts mehr
  await pg.waitForFunction(() => document.querySelector('#view button.dl-big').disabled && /gespeichert/.test(document.querySelector('#view button.dl-big').innerText));
  hits = 0;
  await pg.locator('#view button.dl-big').first().click({ force: true }); await pg.waitForTimeout(400);
  assert(hits === 0, 'schon vorhandene Verse wurden erneut geladen (' + hits + ')');
  await sanity(pg, 'Offline-Audio (vollständig)');
  await ctx.close();
});

test('Offline-Audio: hängende Verbindung blockiert nicht, weitere Suren werden angehängt, „Weiter laden“', async () => {
  const { ctx, pg } = await openApp('/');
  await setState(pg, (Q) => { Q.Store.setSetting('reciter', 'Alafasy_128kbps'); Q.Store.setSetting('storeAsked', true); Q.Store.setSetting('basmala', false); });
  await pg.evaluate(() => { Q.Offline.fetchTimeout = 1200; });
  let hang = true;
  await ctx.unroute('https://everyayah.com/**');
  await ctx.route('https://everyayah.com/**', async (r) => {
    if (hang && /112002\.mp3$/.test(r.request().url())) return;   // antwortet nie
    await new Promise((x) => setTimeout(x, 150));
    r.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'access-control-allow-origin': '*' }, body: WAV });
  });
  await go(pg, '/offline');
  await pg.locator('#view button[aria-label="Sure Al-Ikhlas laden"]').click();
  await pg.waitForTimeout(200);
  await pg.locator('#view button[aria-label="Sure Al-Falaq laden"]').click();   // während der erste läuft
  await pg.locator('.toast', { hasText: 'wird danach geladen' }).waitFor();
  await pg.waitForFunction(() => Q.Offline.surahCount('Alafasy_128kbps', 113) === 5, null, { timeout: 15000 });
  await pg.locator('#view .notice', { hasText: 'Noch nicht fertig' }).waitFor({ timeout: 8000 });
  assert(await pg.evaluate(() => Q.Offline.surahCount('Alafasy_128kbps', 112)) === 3, 'hängender Vers hat die Sure blockiert');
  hang = false;
  await btn(pg, 'Weiter laden').click();
  await pg.waitForFunction(() => Q.Offline.surahCount('Alafasy_128kbps', 112) === 4, null, { timeout: 8000 });
  await pg.waitForFunction(() => !document.querySelector('#view').innerText.includes('Noch nicht fertig'));
  // Neuer Download möglich (nichts hängt)
  await pg.locator('#view input[aria-label="Sure filtern"]').fill('114');
  await pg.locator('#view button[aria-label="Sure An-Nas laden"]').click();
  await pg.waitForFunction(() => Q.Offline.surahCount('Alafasy_128kbps', 114) === 6, null, { timeout: 8000 });
  await sanity(pg, 'Offline-Audio (hängend)');
  await ctx.close();
});

test('Offline-Audio: angehörte Verse werden nebenbei gespeichert und beim zweiten Mal sofort gespielt', async () => {
  const { ctx, pg } = await openApp('/read/112');
  await setState(pg, (Q) => { Q.Store.setSetting('reciter', 'Alafasy_128kbps'); Q.Store.setSetting('basmala', false); });
  assert(await pg.evaluate(() => Q.Offline.surahCount('Alafasy_128kbps', 112)) === 0, 'Vers schon gespeichert');
  await pg.locator('#v6222 button[aria-label="Vers abspielen"]').click();
  await pg.waitForFunction(() => Q.Player.active, null, { timeout: 6000 });
  assert(await pg.evaluate(() => /^blob:/.test(Q.Player.el.currentSrc || Q.Player.el.src)) === false, 'erstes Anhören sollte gestreamt werden');
  await pg.waitForFunction(() => Q.Offline.has('Alafasy_128kbps/6222'), null, { timeout: 8000 });
  await pg.evaluate(() => Q.Player.stop());
  await pg.locator('#v6222 button[aria-label="Vers abspielen"]').click();
  await pg.waitForFunction(() => Q.Player.active && /^blob:/.test(Q.Player.el.currentSrc || Q.Player.el.src), null, { timeout: 6000 });
  await pg.evaluate(() => Q.Player.stop());
  await ctx.close();
});

test('Offline-Audio: Anhören geht schnell, während auf die SD-Karte kopiert wird; Hörverse kommen zuerst', async () => {
  const { ctx, pg } = await openApp('/offline');
  await pg.evaluate(() => {
    window.__slow = 1500; window.__order = [];
    const mkFile = (name) => { let data = new Blob([]); return { kind: 'file', name, getFile: async () => new File([data], name),
      createWritable: async () => { const parts = []; return { write: async (b) => { parts.push(b); }, close: async () => { await new Promise((r) => setTimeout(r, window.__slow)); data = new Blob(parts); window.__order.push(name); } }; } }; };
    const mkDir = (name) => { const kids = new Map(); return { kind: 'directory', name, async *entries() { for (const [n, k] of kids) yield [n, k]; },
      getDirectoryHandle: async (n, o) => { if (!kids.has(n)) { if (!(o && o.create)) throw new Error('fehlt'); kids.set(n, mkDir(n)); } return kids.get(n); },
      getFileHandle: async (n, o) => { if (!kids.has(n)) { await new Promise((r) => setTimeout(r, window.__slow)); if (!(o && o.create)) throw new Error('fehlt'); kids.set(n, mkFile(n)); } return kids.get(n); },
      removeEntry: async (n) => { kids.delete(n); }, queryPermission: async () => 'granted', requestPermission: async () => 'granted' }; };
    window.showDirectoryPicker = async () => mkDir('Koran');
    Q.Store.setSetting('reciter', 'Alafasy_128kbps'); Q.Store.setSetting('basmala', false);
  });
  await pg.locator('#view button[aria-label="Speicherort ändern"]').click();
  await pg.locator('.sheet .place-opt', { hasText: 'Eigener Ordner' }).click();
  await pg.waitForFunction(() => Q.Offline.mode === 'dir');
  await pg.locator('#view button[aria-label="Sure Al-Ikhlas laden"]').click();   // Kopierer ist nun lange beschäftigt
  await pg.waitForFunction(() => Q.Offline.stagedCount > 0);
  // jetzt einen anderen Vers anhören: darf nicht auf die Karte warten
  await go(pg, '/read/114');
  const t0 = Date.now();
  await pg.locator('#v6232 button[aria-label="Vers abspielen"]').click();
  await pg.waitForFunction(() => Q.Player.active && (Q.Player.el.currentSrc || Q.Player.el.src), null, { timeout: 6000 });
  assert(Date.now() - t0 < 1400, 'Anhören wartet auf die SD-Karte (' + (Date.now() - t0) + ' ms)');
  await pg.waitForFunction(() => Q.Offline.has('Alafasy_128kbps/6232'), null, { timeout: 8000 });
  await pg.evaluate(() => { window.__slow = 50; });
  await pg.waitForFunction(() => Q.Offline.stagedCount === 0, null, { timeout: 30000 });
  assert(await pg.evaluate(() => window.__order.includes('114001.mp3') || window.__order.some((n) => /^114/.test(n))), 'Hörvers wurde nicht auf die Karte kopiert');
  await ctx.close();
});

test('Offline-Audio (Ordner): leere Datei spielt trotzdem (gestreamt), Löschen wirkt sofort und bleibt gelöscht', async () => {
  const { ctx, pg } = await openApp('/offline');
  await pg.evaluate(() => {
    window.__slow = 600; window.__files = new Map();
    const mkFile = (name, size) => { let data = new Blob([new Uint8Array(size)]); return { kind: 'file', name, getFile: async () => new File([data], name),
      createWritable: async () => { const parts = []; return { write: async (b) => { parts.push(b); }, close: async () => { data = new Blob(parts); } }; } }; };
    const kids = new Map([['112001.mp3', mkFile('112001.mp3', 0)], ['112002.mp3', mkFile('112002.mp3', 5000)], ['112003.mp3', mkFile('112003.mp3', 5000)]]);
    const sub = { kind: 'directory', name: 'Alafasy_128kbps', async *entries() { for (const [n, k] of kids) yield [n, k]; },
      getDirectoryHandle: async () => { throw new Error('x'); }, getFileHandle: async (n, o) => { if (!kids.has(n)) { if (!(o && o.create)) throw Object.assign(new Error('fehlt'), { name: 'NotFoundError' }); kids.set(n, mkFile(n, 0)); } return kids.get(n); },
      removeEntry: async (n) => { await new Promise((r) => setTimeout(r, window.__slow)); kids.delete(n); }, queryPermission: async () => 'granted', requestPermission: async () => 'granted' };
    window.__kids = kids;
    const root = { kind: 'directory', name: 'Koran', async *entries() { yield ['Alafasy_128kbps', sub]; }, getDirectoryHandle: async (n) => { if (n !== 'Alafasy_128kbps') throw new Error('fehlt'); return sub; },
      getFileHandle: async () => { throw new Error('x'); }, queryPermission: async () => 'granted', requestPermission: async () => 'granted' };
    window.showDirectoryPicker = async () => root;
    Q.Store.setSetting('reciter', 'Alafasy_128kbps'); Q.Store.setSetting('basmala', false);
  });
  await pg.locator('#view button[aria-label="Speicherort ändern"]').click();
  await pg.locator('.sheet .place-opt', { hasText: 'Eigener Ordner' }).click();
  await pg.waitForFunction(() => Q.Offline.mode === 'dir' && Q.Offline.surahCount('Alafasy_128kbps', 112) >= 2);
  // 112:1 ist eine leere Datei: Abspielen darf nicht hängen, sondern streamt
  await go(pg, '/read/112');
  await pg.locator('#v6221 button[aria-label="Vers abspielen"]').click();
  await pg.waitForFunction(() => Q.Player.active && Q.Player.state === 'playing' && !/^blob:/.test(Q.Player.el.currentSrc || Q.Player.el.src), null, { timeout: 8000 });
  assert(!pg.errors.length, 'Fehler beim Abspielen: ' + pg.errors.join(' | '));
  await pg.evaluate(() => Q.Player.stop());
  // Löschen: Anzeige sofort leer, Datei auf der Karte verschwindet (langsam), taucht nach dem Einlesen nicht wieder auf
  await go(pg, '/offline');
  await pg.locator('#view input[aria-label="Sure filtern"]').fill('112');
  await pg.locator('#view button[aria-label="Gespeicherte Verse löschen"]').click();
  const t0 = Date.now();
  await pg.locator('.sheet button', { hasText: /^Löschen$/ }).click();
  await pg.waitForFunction(() => Q.Offline.surahCount('Alafasy_128kbps', 112) === 0, null, { timeout: 3000 });
  assert(Date.now() - t0 < 1500, 'Anzeige wartet auf die SD-Karte');
  await pg.waitForFunction(() => [...window.__kids.keys()].filter((n) => /^112/.test(n)).length === 0, null, { timeout: 15000 });
  await pg.evaluate(() => Q.Offline.rescan());
  assert(await pg.evaluate(() => Q.Offline.surahCount('Alafasy_128kbps', 112)) === 0, 'gelöschte Verse sind nach dem Einlesen wieder da');
  await ctx.close();
});

test('Offline-Audio: alle gespeicherten Verse prüfen, Beschädigte neu laden, WLAN-Anmeldeseite erkannt', async () => {
  const { ctx, pg } = await openApp('/');
  await setState(pg, (Q) => { Q.Store.setSetting('reciter', 'Alafasy_128kbps'); Q.Store.setSetting('storeAsked', true); Q.Store.setSetting('basmala', false); });
  const html = '<!DOCTYPE html><html><body>Bitte im WLAN anmelden</body></html>'.padEnd(600, ' ');
  // eine gute Sure und ein Vers, der eigentlich eine Webseite ist
  await pg.evaluate(async ([wav, page]) => {
    const good = new Blob([Uint8Array.from(atob(wav), (c) => c.charCodeAt(0))], { type: 'audio/wav' });
    for (let i = 6221; i <= 6224; i++) await Q.Offline.put('Alafasy_128kbps/' + i, good);
    await Q.Offline.put('Alafasy_128kbps/6223', new Blob([page], { type: 'audio/mpeg' }));
  }, [WAV.toString('base64'), html]);
  await go(pg, '/offline');
  await pg.locator('#view .more-box summary').click();
  await btn(pg, 'Alle gespeicherten Verse prüfen').click();
  await pg.locator('#view', { hasText: '1 war beschädigt und wurde entfernt' }).waitFor({ timeout: 10000 });
  assert(await pg.evaluate(() => Q.Offline.surahCount('Alafasy_128kbps', 112)) === 3, 'beschädigter Vers wurde nicht entfernt');
  await btn(pg, 'Beschädigte Verse neu laden').click();
  await pg.waitForFunction(() => Q.Offline.surahCount('Alafasy_128kbps', 112) === 4, null, { timeout: 10000 });
  await btn(pg, 'Alle gespeicherten Verse prüfen').click();
  await pg.locator('#view', { hasText: 'Alles in Ordnung: 4 Verse geprüft' }).waitFor({ timeout: 10000 });
  await sanity(pg, 'Offline-Audio (Prüfung)');
  // WLAN-Anmeldeseite statt Aufnahmen: wird nicht gespeichert, verständlicher Hinweis
  await ctx.unroute('https://everyayah.com/**');
  let hits = 0;
  await ctx.route('https://everyayah.com/**', (r) => { hits++; r.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: html }); });
  await pg.locator('#view input[aria-label="Sure filtern"]').fill('113');
  await pg.locator('#view button[aria-label="Sure Al-Falaq laden"]').click();
  await pg.locator('.toast', { hasText: 'im WLAN' }).waitFor({ timeout: 10000 });
  assert(await pg.evaluate(() => Q.Offline.surahCount('Alafasy_128kbps', 113)) === 0, 'Webseite wurde als Aufnahme gespeichert');
  assert(hits <= 3, 'nach der Anmeldeseite wird weiter geladen (' + hits + ' Anfragen)');
  await ctx.close();
});

test('Offline-Audio: eigener Ordner (SD-Karte) wird erkannt, Rezitator passt sich an', async () => {
  const { ctx, pg } = await openApp('/offline');
  // Nachgebauter Ordner: Koran/Husary_128kbps/001001.mp3 … (Sure 1 komplett) und Koran/alafasy_128KBPS/112001.mp3 (andere Schreibweise)
  await pg.evaluate(() => {
    const file = (name) => ({ kind: 'file', name, getFile: async () => { if (name === '001003.mp3') throw new Error('langsam'); return new File([new Uint8Array(4000)], name, { type: 'audio/mpeg' }); } });
    const folder = (name, kids) => ({ kind: 'directory', name, async *entries() { for (const k of kids) yield [k.name, k]; },
      getDirectoryHandle: async (n) => { const k = kids.find((x) => x.name === n && x.kind === 'directory'); if (!k) throw new Error('fehlt'); return k; },
      getFileHandle: async (n) => { const k = kids.find((x) => x.name === n); if (!k) throw new Error('fehlt'); return k; },
      queryPermission: async () => 'granted', requestPermission: async () => 'granted' });
    window.__file = file; window.__hus = [1, 2, 3, 4, 5, 6, 7].map((a) => file('00100' + a + '.mp3')).concat([file('notiz.txt')]);
    const root = folder('Koran', [
      folder('Husary_128kbps', window.__hus),
      folder('alafasy_128KBPS', [file('112001.mp3')]),
      folder('Fotos', [file('bild.jpg')])]);
    window.showDirectoryPicker = async () => root;
    Q.Store.setSetting('reciter', 'Minshawy_Murattal_128kbps');   // für diesen Rezitator liegt nichts im Ordner
  });
  await pg.evaluate(() => window.dispatchEvent(new HashChangeEvent('hashchange'))); await pg.waitForTimeout(300);
  await pg.locator('#view button[aria-label="Speicherort ändern"]').click();
  await pg.locator('.sheet .place-opt', { hasText: 'Eigener Ordner' }).click();
  await pg.waitForFunction(() => Q.Offline.mode === 'dir' && Q.Offline.surahCount('Husary_128kbps', 1) === 7, null, { timeout: 5000 });
  assert(await pg.evaluate(() => Q.Offline.has('Alafasy_128kbps/' + Q.Data.idx(112, 1))), 'Andere Schreibweise des Ordners wird nicht erkannt');
  assert(await pg.evaluate(() => Q.Store.settings.reciter === 'Husary_128kbps'), 'Rezitator wurde nicht auf den gefundenen umgestellt');
  await pg.waitForTimeout(400);
  assert((await pg.locator('#view').innerText()).includes('7 von 6236 Versen gespeichert'), 'Anzeige der gefundenen Verse fehlt');
  // Abspielen aus dem Ordner
  const blob = await pg.evaluate(async () => (await Q.Offline.get('Alafasy_128kbps/' + Q.Data.idx(112, 1))).size);
  assert(blob === 4000, 'Datei aus dem Ordner lässt sich nicht lesen');
  assert((await pg.locator('#view .place-line').innerText()).includes('Ordner „Koran“'), 'Speicherort-Zeile zeigt den Ordner nicht');
  await pg.locator('#view button[aria-label="Speicherort ändern"]').click();
  assert(await pg.locator('.sheet .place-opt.on', { hasText: 'Eigener Ordner' }).count() === 1, 'Auswahl „Eigener Ordner“ ist nicht markiert');
  assert((await pg.locator('.sheet .place-status').innerText()).includes('Mahmoud Khalil Al-Husary'), 'Gefundene Aufnahmen werden im Speicherort nicht angezeigt');
  await pg.keyboard.press('Escape');
  // Dateien, die erst nach dem Einlesen in den Ordner kamen, werden beim Laden erkannt statt neu geholt
  let hits = 0;
  await ctx.unroute('https://everyayah.com/**');
  await ctx.route('https://everyayah.com/**', (r) => { hits++; r.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'access-control-allow-origin': '*' }, body: WAV }); });
  await pg.evaluate(() => { for (let a = 1; a <= 4; a++) window.__hus.push(window.__file('11200' + a + '.mp3')); Q.Store.setSetting('basmala', false); });
  await pg.locator('#view button[aria-label="Sure Al-Ikhlas laden"]').click();
  await pg.waitForFunction(() => Q.Offline.surahCount('Husary_128kbps', 112) === 4, null, { timeout: 5000 });
  assert(hits === 0, 'vorhandene Dateien im Ordner wurden neu geladen (' + hits + ')');
  // Zurück auf Browser-Speicher
  await pg.locator('#view button[aria-label="Speicherort ändern"]').click();
  await pg.locator('.sheet .place-opt', { hasText: 'Im Browser' }).click();
  await pg.waitForFunction(() => Q.Offline.mode === 'db');
  await sanity(pg, 'Ordner');
  await ctx.close();
});

test('Offline-Start über den Service Worker', async () => {
  const { ctx, pg } = await openApp('/', { sw: true });
  await pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => {});
  if (!(await pg.evaluate(() => !!navigator.serviceWorker.controller))) { await pg.reload(); await ready(pg); }
  await pg.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 });
  await ctx.setOffline(true);
  await pg.reload(); await ready(pg);
  await go(pg, '/read/36');
  assert(await pg.locator('article.verse').count() === 83, 'Sure 36 lädt offline nicht');
  await sanity(pg, 'offline');
  // Auch ein ganz frischer Tab ohne Internet öffnet die App aus dem Speicher
  const p2 = await ctx.newPage();
  await p2.goto(BASE + '/'); await p2.waitForSelector('#nav a', { timeout: 10000 });
  assert(await p2.locator('#nav a').count() > 0, 'Neuer Tab öffnet die App offline nicht');
  await ctx.close();
});

test('Offline-Audio: langsame SD-Karte – Download geht trotzdem schnell, Kopieren im Hintergrund', async () => {
  const { ctx, pg } = await openApp('/offline');
  await pg.evaluate(() => {
    // Nachgebauter Ordner, in den man schreiben kann – aber sehr langsam (oder gar nicht, solange window.__broken)
    window.__slow = 400; window.__broken = true; window.__written = 0;
    const mkFile = (name) => { let data = new Blob([]); return { kind: 'file', name, getFile: async () => new File([data], name),
      createWritable: async () => { if (window.__broken) throw new Error('Schreiben verweigert'); const parts = []; return { write: async (b) => { parts.push(b); }, close: async () => { await new Promise((r) => setTimeout(r, window.__slow)); data = new Blob(parts); window.__written++; } }; } }; };
    const mkDir = (name) => { const kids = new Map(); const d = { kind: 'directory', name, async *entries() { for (const [n, k] of kids) yield [n, k]; },
      getDirectoryHandle: async (n, o) => { if (!kids.has(n)) { if (!(o && o.create)) throw new Error('fehlt'); kids.set(n, mkDir(n)); } return kids.get(n); },
      getFileHandle: async (n, o) => { if (!kids.has(n)) { if (!(o && o.create)) throw new Error('fehlt'); kids.set(n, mkFile(n)); } return kids.get(n); },
      removeEntry: async (n) => { kids.delete(n); },
      queryPermission: async () => 'granted', requestPermission: async () => 'granted' }; return d; };
    window.showDirectoryPicker = async () => mkDir('Koran');
    Q.Offline.moveTimeout = 3000;
    Q.Store.setSetting('reciter', 'Alafasy_128kbps'); Q.Store.setSetting('basmala', false);
  });
  await pg.locator('#view button[aria-label="Speicherort ändern"]').click();
  await pg.locator('.sheet .place-opt', { hasText: 'Eigener Ordner' }).click();
  await pg.waitForFunction(() => Q.Offline.mode === 'dir');
  await pg.locator('#view button[aria-label="Sure Al-Ikhlas laden"]').click();
  // gespeichert (im Zwischenlager), obwohl der Ordner das Schreiben verweigert
  await pg.waitForFunction(() => Q.Offline.surahCount('Alafasy_128kbps', 112) === 4, null, { timeout: 8000 });
  await pg.locator('.toast', { hasText: 'offline verfügbar' }).waitFor();
  // abspielbar
  await go(pg, '/read/112');
  await pg.locator('#v6222 button[aria-label="Vers abspielen"]').click();
  await pg.waitForFunction(() => Q.Player.active && /^blob:/.test(Q.Player.el.currentSrc || Q.Player.el.src), null, { timeout: 6000 });
  await pg.evaluate(() => Q.Player.stop());
  await go(pg, '/offline');
  await pg.locator('#view .notice', { hasText: 'klappt gerade nicht' }).waitFor({ timeout: 15000 });
  await sanity(pg, 'Kopieren klappt nicht');
  // Ordner geht wieder: „Nochmal versuchen“ kopiert alles, das Zwischenlager wird leer
  await pg.evaluate(() => { window.__broken = false; });
  await btn(pg, 'Nochmal versuchen').click();
  await pg.waitForFunction(() => Q.Offline.stagedCount === 0 && window.__written === 4, null, { timeout: 10000 });
  assert(await pg.evaluate(() => Q.Offline.surahCount('Alafasy_128kbps', 112)) === 4, 'nach dem Kopieren fehlen Verse');
  const size = await pg.evaluate(async () => (await Q.Offline.get('Alafasy_128kbps/6222')).size);
  assert(size > 300, 'Datei im Ordner ist leer');
  await pg.waitForFunction(() => !document.querySelector('#view').innerText.includes('Wird in den Ordner kopiert'));
  await ctx.close();
});

test('Offline-Kopie: fehlende Teile werden erkannt und nachgeladen', async () => {
  const { ctx, pg } = await openApp('/', { sw: true });
  await pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => {});
  if (!(await pg.evaluate(() => !!navigator.serviceWorker.controller))) { await pg.reload(); await ready(pg); }
  await pg.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 });
  const wipe = () => pg.evaluate(async () => {
    const cache = await caches.open((await caches.keys()).find((k) => k.startsWith('koran-')));
    let n = 0; for (const f of ['data/de.json', 'js/ui.js', 'index.html']) if (await cache.delete(new URL(f, location.href).href)) n++;
    return n;
  });
  // Das Gerät „löscht“ ein paar Dateien aus dem Speicher; die Prüfung lädt sie nach
  assert(await wipe() === 3, 'Testvorbereitung: Dateien nicht gelöscht');
  const r = await pg.evaluate(() => Q.repairOffline());
  assert(r && r.fixed === 3 && r.left === 0, 'Reparatur hat nicht alles nachgeladen: ' + JSON.stringify(r));
  // Fehlt etwas, öffnet sich die App mit Internet trotzdem (aus dem Netz) und füllt die Lücken
  assert(await wipe() === 3, 'Testvorbereitung 2: Dateien nicht gelöscht');
  await pg.reload(); await ready(pg);
  await pg.evaluate(() => Q.repairOffline());
  const again = await pg.evaluate(() => Q.repairOffline());
  assert(again && again.missing === 0, 'Nach der Reparatur fehlt noch etwas');
  await ctx.setOffline(true);
  await pg.reload(); await ready(pg);
  assert(await pg.locator('#nav a').count() > 0, 'Nach der Reparatur startet die App offline nicht');
  await ctx.close();
});

test('Offline-Kopie: kaputter Service Worker repariert sich selbst (online)', async () => {
  const { ctx, pg } = await openApp('/', { sw: true });
  await pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => {});
  if (!(await pg.evaluate(() => !!navigator.serviceWorker.controller))) { await pg.reload(); await ready(pg); }
  await pg.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 });
  // Gespeicherte Kopie weg und der Service Worker kommt nicht ans Netz – die Seite selbst schon
  await pg.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); });
  await ctx.route('**/*', (r) => (r.request().serviceWorker() ? r.abort() : r.fallback()));
  await pg.reload();
  await pg.waitForSelector('#nav a', { timeout: 15000 });
  assert(await pg.locator('#nav a').count() > 0, 'App öffnet sich nach der Notfall-Rücksetzung nicht');
  await ctx.close();
});

/* eine Übung in „Arabisch verstehen“ bis zum Ende spielen; wrong = so oft absichtlich falsch antworten */
async function playWords(pg, wrong = 0) {
  for (let k = 0; k < 90; k++) {
    await pg.waitForSelector('#view .word-card, #view .opt:not([disabled]), #view .big-num');
    if (await pg.locator('#view .big-num').count()) return;
    if (await pg.locator('#view .word-card').count()) { await btn(pg, 'Weiter').click(); continue; }
    const before = await pg.locator('.ar-step').elementHandle();
    const ok = wrong <= 0; wrong--;
    const right = await pg.evaluate(() => {
      const A = window.Q.Arabic, t = (document.querySelector('.q-prompt .ar-big, .q-prompt .w-de') || {}).textContent, tr = document.querySelector('.q-prompt [lang="ar-Latn"]');
      const ohr = document.querySelector('.q-prompt .ohr'); if (ohr) { window.gehoert = (window.gehoert || 0) + 1; return [...document.querySelectorAll('.opt')].findIndex((o) => o.textContent === A.voc(+ohr.dataset.k).de); }
      for (let k = 0; k < A.size; k++) { const w = A.voc(k); if (tr ? w.ar === t && w.tr === tr.textContent : w.de === t) { const n = [...document.querySelectorAll('.opt')].findIndex((o) => o.textContent === (tr ? w.de : w.ar)); if (n >= 0) return n; } }
      return -1;
    });
    assert(right >= 0, 'Die richtige Antwort steht nicht zur Auswahl');
    assert(await pg.locator('#view .opt').count() === 4, 'Es sollten vier Antworten sein');
    await pg.locator('#view .opt').nth(ok ? right : (right + 1) % 4).click();
    if (!ok) { assert(/heißt/.test(await pg.locator('.ar-res').innerText()), 'Lösung fehlt'); await btn(pg, 'Weiter').click(); }
    await pg.waitForFunction((e) => !e.isConnected, before);
  }
  throw new Error('Übung endet nicht');
}

test('Arabisch verstehen: Lektion lernen, wiederholen, Sicherung', async () => {
  const { ctx, pg } = await openApp('/learn');
  await pg.locator('.lcard', { hasText: 'Arabisch verstehen' }).click();
  await btn(pg, 'Lektion 1 beginnen').click();
  await playWords(pg, 2);
  assert(await pg.evaluate(() => window.gehoert) >= 3, 'Fragen nach Gehör fehlen');
  assert(await pg.evaluate(() => Q.Store.wordCount()) === 10, 'Nach Lektion 1 sollten 10 Wörter gelernt sein');
  await btn(pg, 'Zur Übersicht').click();
  await pg.waitForSelector('.ar-top .big-num');
  const p = parseInt(await pg.locator('.ar-top .big-num').innerText(), 10);
  assert(p >= 15 && p <= 35, 'Anteil nach 10 Wörtern unglaubwürdig: ' + p);
  assert(await btn(pg, 'Lektion 2').count() === 1, 'Lektion 2 wird nicht vorgeschlagen');
  // fällige Wörter: einmal falsch → zurück auf Stufe 1, sonst eine Stufe weiter
  await setState(pg, (Q) => { for (const k in Q.Store.words) Q.Store.words[k][1] = Q.dayNum(); });
  await go(pg, '/');
  await pg.locator('#view a', { hasText: '10 Wörter wiederholen' }).click();
  await playWords(pg, 1);
  assert(/9 \/ 10/.test(await pg.locator('.big-num').innerText()), 'Ergebnis sollte 9 / 10 sein');
  const box = await pg.evaluate(() => Object.values(Q.Store.words).map((w) => w[0]).sort().join(''));
  assert(box === '1222222222', 'Stufen falsch: ' + box);
  assert(await pg.evaluate(() => { const j = Q.Store.exportJSON(); Q.Store.reset(); const n = Q.Store.wordCount(); Q.Store.importJSON(j); return n === 0 && Q.Store.wordCount() === 10; }), 'Wörter fehlen in der Sicherung');
  assert(!pg.errors.length, pg.errors.join(' | '));
  await ctx.close();
});

test('Wörterlernen: „Weiter“ ohne Scrollen, App-Symbol am Ende', async () => {
  const { ctx, pg } = await openApp('/learn/arabic/lektion/1');
  await pg.setViewportSize({ width: 360, height: 560 });
  const seen = (sel) => pg.evaluate((q) => { const b = document.querySelector(q).getBoundingClientRect(); return b.top > 0 && b.bottom <= document.querySelector('#nav').getBoundingClientRect().top; }, sel);
  await pg.waitForSelector('.ar-next .btn');
  assert(await seen('.ar-next .btn'), '„Weiter“ beim neuen Wort nicht im Bild');
  for (let k = 0; k < 6 && !(await pg.locator('.opt').count()); k++) await btn(pg, 'Weiter').click();
  const wrong = await pg.evaluate(() => { const A = Q.Arabic, ar = document.querySelector('.q-prompt .ar-big').textContent; return [...document.querySelectorAll('.opt')].findIndex((o) => !Array.from({ length: A.size }, (_, k) => A.voc(k)).some((w) => w.ar === ar && w.de === o.textContent)); });
  await pg.locator('.opt').nth(wrong).click();
  assert(await seen('.q-done .btn'), '„Weiter“ nach falscher Antwort nicht im Bild');
  await btn(pg, 'Weiter').click();
  await playWords(pg);
  assert(/icon\.svg/.test(await pg.locator('.done-icon').evaluate((e) => getComputedStyle(e).backgroundImage)), 'App-Symbol fehlt am Ende der Lektion');
  assert(!pg.errors.length, pg.errors.join(' | '));
  await ctx.close();
});

test('Arabisch verstehen: Sure Wort für Wort und Erklärung im Leser', async () => {
  const { ctx, pg } = await openApp('/learn/arabic/sure/112');
  await pg.waitForSelector('.wt');
  assert((await pg.locator('.wbw-card').first().locator('.wd').allInnerTexts()).join('|') === 'sag!|er|Allah|einer', 'Erklärung von 112:1 falsch');
  await btn(pg, 'Neue Wörter lernen').click();
  await playWords(pg);
  await btn(pg, 'Weiter mit den nächsten').click();
  await pg.waitForFunction(() => !document.querySelector('.big-num'));
  await playWords(pg);
  await btn(pg, 'Wort für Wort lesen').click();
  await pg.waitForSelector('.wt');
  assert(await pg.locator('.wt.new').count() === 0, 'Es sollten keine neuen Wörter mehr markiert sein');
  // alle angebotenen Suren sind lückenlos erklärt, und kein Vers im Koran macht Schwierigkeiten
  const bad = await pg.evaluate(() => {
    const A = Q.Arabic, D = Q.Data, out = [];
    for (const n of [1, ...Array.from({ length: 37 }, (_, x) => 78 + x)]) { const [a, b] = D.surahRange(n); for (let i = a; i < b; i++) D.words(i).forEach((_, k) => { if (!A.word(i, k).short) out.push(i + '/' + k); }); }
    let leer = 0; for (let i = 0; i < 6236; i++) D.words(i).forEach((_, k) => { if (!A.word(i, k).short) leer++; });
    if (leer > 20) out.push(leer + ' Wörter ohne Bedeutung');
    // mehrdeutige Wörter, Beugung und Besitz: Stichproben
    const t = (s, a) => { const i = D.idx(s, a); return D.words(i).map((_, k) => A.word(i, k).short).join('|'); };
    for (const [s, a, x] of [[88, 12, 'Quelle'], [96, 17, 'soll anrufen'], [5, 64, 'seine beiden Hände'], [88, 2, 'an jenem Tag'], [79, 32, 'er gründete sie fest'], [80, 10, 'du lenkst dich ab'], [84, 6, 'ihm begegnend'], [89, 5, 'Verstand'], [91, 8, 'ihre Gottesfurcht'], [91, 14, 'Sünde'], [9, 40, 'du bist traurig'], [59, 22, 'das Offenbare']]) if (!t(s, a).includes(x)) out.push(s + ':' + a + ' ohne „' + x + '“: ' + t(s, a));
    if (A.voc(811).de !== 'sich Lösender') out.push('Wortnummern verschoben: ' + A.voc(811).de);
    if (A.lessons().length !== 61 || A.baseLessons !== 31) out.push('31 + 30 Lektionen erwartet, sind ' + A.lessons().length);
    for (let i = 0; i < 6236; i++) { if (A.ids(i).length !== D.words(i).length) out.push('Länge ' + i); D.words(i).forEach((_, k) => { if (/undefined|null|NaN/.test(JSON.stringify(A.word(i, k)))) out.push('Text ' + i); }); }
    return out;
  });
  assert(!bad.length, 'Lücken: ' + bad.slice(0, 5).join(', '));
  await go(pg, '/read/1');
  await pg.evaluate(() => Q.ui.verseMenu(4));
  await btn(pg, 'Wort für Wort').click();
  await pg.locator('.sheet .wt').first().click();
  assert(/nur, allein/.test(await pg.locator('.wbw-info').innerText()), 'Erklärung zum Wort fehlt');
  await pg.locator('.sheet [aria-label="Nächster Vers"]').click();
  assert(/leite uns!/.test(await pg.locator('.sheet .wt-row').innerText()), 'Nächster Vers wird nicht gezeigt');
  assert(!pg.errors.length, pg.errors.join(' | '));
  await ctx.close();
});

test('Wörter hören: Wortzeiten, laufendes Wort markiert, einzelnes Wort, Vorschlag', async () => {
  const { ctx, pg } = await openApp('/read/112');
  const long = silentWav(9);
  await ctx.route('https://everyayah.com/**', (r) => r.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'access-control-allow-origin': '*', 'accept-ranges': 'bytes' }, body: long }));
  // jede Datei ist vollständig und passt zum Text
  const bad = await pg.evaluate(async () => {
    const out = [], T = Q.Timing, D = Q.Data;
    for (const r of Q.RECITERS) {
      if (T.NONE.includes(r.id)) continue;
      await T.load(r.id); let full = 0;
      for (let i = 0; i < 6236; i++) {
        const v = T.verse(i, r.id), n = D.words(i).length; if (!v.length) continue;
        if (v.some(([w, a, b]) => w < 0 || w >= n || a < 0 || b <= a)) { out.push(r.id + ' ' + i); break; }
        if (new Set(v.map((x) => x[0])).size === n) full++;
      }
      if (full < 1000) out.push(r.id + ' nur ' + full + ' ganze Verse');
    }
    return out;
  });
  assert(!bad.length, 'Wortzeiten fehlerhaft: ' + bad.slice(0, 5).join(', '));
  // im Leser wandert die Markierung mit
  const word = () => pg.evaluate(() => [...CSS.highlights.get('wort')].map((r) => r.toString()).join());
  await pg.evaluate(() => { const i = Q.Data.idx(112, 1); Q.Player.play([{ i }], { single: true, ctx: 'read' }); });
  await pg.waitForFunction(() => Q.Player.state === 'playing' && CSS.highlights.get('wort').size === 1);
  const jump = (w) => pg.evaluate((k) => { const s = Q.Timing.verse(Q.Data.idx(112, 1)).find((x) => x[0] === k); Q.Player.el.currentTime = (s[1] + s[2]) / 2000; }, w);
  await jump(3); await pg.waitForFunction(() => [...CSS.highlights.get('wort')][0]?.toString() === Q.Data.words(Q.Data.idx(112, 1))[3]);
  await pg.evaluate(() => Q.Store.setSetting('wordMark', false)); assert(await word() === '', 'abgeschaltet darf nichts markiert sein');
  await pg.evaluate(() => { Q.Player.stop(); Q.Store.setSetting('wordMark', true); });
  // Wort für Wort: Antippen spricht vor, die Kachel des laufenden Worts leuchtet
  await pg.evaluate(() => Q.ui.wordSheet(Q.Data.idx(112, 2)));
  await pg.locator('.sheet .wt').nth(1).click();
  await pg.waitForSelector('.sheet .wbw-info .saying'); await pg.waitForSelector('.sheet .wbw-info .saying', { state: 'detached' });
  await pg.locator('.sheet [aria-label="Vers anhören"]').click(); await pg.waitForSelector('.sheet .wt.now');
  await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !Q.Player.active);
  // ganze Sure Wort für Wort, Hifz-Trainer
  await go(pg, '/learn/arabic/sure/112'); await btn(pg, 'Ganze Sure hören').click();
  await pg.waitForSelector('.wbw-card .wt.now'); await pg.evaluate(() => Q.Player.next());
  await pg.waitForFunction(() => { const x = document.querySelector('.wt.now'); return x && x.closest('.wbw').dataset.i === String(Q.Data.idx(112, 2)); });
  await btn(pg, 'Pause').click(); await btn(pg, 'Weiter hören').waitFor();
  await go(pg, '/learn/hifz?s=112&from=1&to=4&go=1'); await pg.locator('.hifz-float [aria-label="Play/Pause"]').click();
  await pg.waitForSelector('.verse .w.now'); await pg.evaluate(() => Q.Player.stop());
  assert(await pg.locator('.w.now').count() === 0, 'Markierung bleibt nach dem Anhalten stehen');
  // Statistik kennt die gelernten Wörter
  await pg.evaluate(() => Q.Store.learnWord(0)); await go(pg, '/stats'); await pg.locator('.words-card', { hasText: 'aller Wörter im Koran' }).waitFor();
  // Rezitator ohne Wortzeiten: die Ersatzstimme spricht
  const asked = []; pg.on('request', (r) => { if (/everyayah/.test(r.url())) asked.push(r.url()); });
  await pg.evaluate((r) => { Q.Store.setSetting('reciter', r); return new Promise((ok) => Q.Timing.say(Q.Data.idx(113, 2), 1, ok)); }, 'Ayman_Sowaid_64kbps');
  assert(asked.length && asked.every((u) => u.includes('Alafasy')), 'Ersatzstimme fehlt: ' + asked.join());
  // Übersicht schlägt die Sure vor, bei der am wenigsten fehlt
  await pg.evaluate(() => { const D = Q.Data, A = Q.Arabic; for (const k of A.idsIn(...D.surahRange(98)).slice(0, -1)) Q.Store.learnWord(k); });
  await go(pg, '/learn/arabic'); await pg.locator('.sura-next', { hasText: 'nur noch 1 Wort' }).waitFor();
  assert(!pg.errors.length, pg.errors.join(' | '));
  await ctx.close();
});

test('Wörter hören: Wortzeiten bleiben ohne Internet und nach einer neuen Version', async () => {
  const { ctx, pg } = await openApp('/', { sw: true });
  await pg.evaluate(() => navigator.serviceWorker.ready); await pg.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
  await pg.evaluate(() => Q.Timing.load('Husary_128kbps'));
  assert((await pg.evaluate(() => caches.keys())).some((k) => /^zeiten-koran-/.test(k)), 'eigener Speicher für die Wortzeiten fehlt');
  await ctx.setOffline(true); await pg.reload(); await ready(pg);
  assert(await pg.evaluate(async () => { await Q.Timing.load('Husary_128kbps'); return Q.Timing.verse(0, 'Husary_128kbps').length; }) >= 4, 'ohne Internet fehlen die Wortzeiten');
  await ctx.close();
});

/* Ersatz für den Online-Speicher: gleiche Regeln wie lernstand.mjs im Projekt der Study-App */
function fakeCloud() {
  const files = new Map(), log = [], ver = (b) => require('crypto').createHash('sha256').update(b).digest('hex').slice(0, 24);
  const st = { files, log, down: false, loseAnswer: false, attach: (ctx) => ctx.route('https://insel.tsoo.de/**', async (r) => {
    const q = r.request(), u = new URL(q.url()), id = u.pathname.split('/').pop(), want = q.headers()['x-version'] || '', m = q.method();
    const end = (status, body, more) => r.fulfill({ status, body, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, PUT, DELETE', 'access-control-allow-headers': 'x-version', 'access-control-expose-headers': 'x-version, x-wait', ...more } });
    if (m === 'OPTIONS') return end(204);
    log.push(m + (u.search || ''));
    if (st.down) return r.abort();
    const old = files.get(id);
    if (u.searchParams.get('wait')) { for (let k = 0; k < 20; k++) { const b = files.get(id); if ((b ? ver(b) : 'new') !== want) break; await sleep(100); } const b = files.get(id); return end(204, undefined, { 'x-version': b ? ver(b) : 'new', 'x-wait': '1' }).catch(() => {}); }
    if (m === 'GET') return !old ? end(404) : ver(old) === want ? end(204, undefined, { 'x-version': want }) : end(200, old, { 'x-version': ver(old) });
    if (m === 'DELETE') { files.delete(id); return end(204); }
    if (want !== (old ? ver(old) : 'new')) return end(409);
    const b = q.postDataBuffer(); files.set(id, b);
    if (st.loseAnswer) { st.loseAnswer = false; return r.abort(); }
    return end(204, undefined, { 'x-version': ver(b) });
  }) };
  return st;
}
const view = (pg) => pg.evaluate(() => { const m = Q.Cloud.pack(); return JSON.stringify(Object.keys(m).sort().map((k) => [k, m[k]])); });

test('Online speichern: zwei Geräte, Zusammenführen, Löschen, Ausfall, Ausschalten', async () => {
  const net = fakeCloud();
  const { ctx, pg: a } = await openApp('/online'); await net.attach(ctx);
  await a.evaluate(() => { const S = Q.Store; S.toggleBookmark(5); S.setNote(7, 'meine Notiz'); S.addToLearn([10, 11]); S.setKnown(0, 7, true); S.learnWord(3); S.markRead(20); S.bump('q', 4); });
  await a.waitForTimeout(500);
  assert(!net.log.length, 'ohne Einschalten darf nichts übertragen werden');
  await btn(a, 'Einschalten').click();
  const code = (await a.locator('.cloud-code').innerText()).trim();
  assert(/^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/.test(code), 'Code fehlt: ' + code);
  assert(net.files.size === 1 && !/Notiz|bookmark|koran/.test([...net.files.values()][0].toString('latin1')) && ![...net.files.keys()][0].includes(code), 'online liegt Lesbares');
  assert(!(await a.evaluate(() => Q.Store.exportJSON())).includes(code.replace(/-/g, '')), 'der Code steht in der Sicherungsdatei');
  await sanity(a, 'Online speichern an');

  // zweites Gerät mit eigenem Stand, Tippfehler, dann verbinden
  const { ctx: ctx2, pg: b } = await openApp('/online'); await net.attach(ctx2);
  await b.evaluate(() => { const S = Q.Store; S.toggleBookmark(99); S.markRead(21); S.addToLearn([12]); S.bump('q', 3); });
  await btn(b, 'Ich habe schon einen Code').click();
  await b.locator('#view input').fill('AAAA-AAAA-AAAA-AAAA'); await btn(b, 'Mit diesem Code verbinden').click();
  await b.locator('.toast', { hasText: 'nichts gespeichert' }).waitFor();
  assert(net.files.size === 1 && !(await b.evaluate(() => Q.Cloud.on())), 'falscher Code darf nichts anlegen');
  await b.locator('#view input').fill(code.toLowerCase()); await btn(b, 'Mit diesem Code verbinden').click();
  await b.locator('.cloud-code').waitFor();
  const has = await b.evaluate(() => { const S = Q.Store; return [S.isBookmarked(5), S.isBookmarked(99), S.getNote(7), S.inLearn(10), S.inLearn(12), S.isKnown(3), S.isRead(20), S.isRead(21), S.wordCount()].join(); });
  assert(has === 'true,true,meine Notiz,true,true,true,true,true,1', 'nach dem Verbinden fehlt etwas: ' + has);
  const sync = async (pg) => assert(await pg.evaluate(() => Q.Cloud.sync()), 'Abgleich schlägt fehl: ' + await pg.evaluate(() => Q.Cloud.error));
  await sync(a); await sync(b);
  assert(await view(a) === await view(b), 'beide Geräte sollten gleich sein');

  // gleichzeitig geändert: Gelöschtes bleibt gelöscht, Zähler werden addiert, beide Notizen bleiben
  const q0 = await a.evaluate(() => Q.Store.today().q);
  await a.evaluate(() => { const S = Q.Store; S.toggleBookmark(5); S.bump('q', 2); S.setNote(7, 'Fassung A'); S.setKnown(0, 1, false); S.removeFromLearn([10]); S.markRead(30); });
  await b.evaluate(() => { const S = Q.Store; S.setBmGroup(200, 3); S.bump('q', 5); S.setNote(7, 'Fassung B'); S.setKnown(50, 51, true); S.markRead(31); S.startPlan(30); });
  await Promise.all([sync(a), sync(b)]); await sync(a); await sync(b);
  assert(await view(a) === await view(b), 'nach gleichzeitigen Änderungen sind die Geräte verschieden');
  const r = await a.evaluate(() => { const S = Q.Store; return [S.isBookmarked(5), S.bmGroup(200), S.today().q, /Fassung A/.test(S.getNote(7)) && /Fassung B/.test(S.getNote(7)), S.isKnown(0), S.isKnown(50), S.inLearn(10), S.isRead(30) && S.isRead(31), S.plan.days].join(); });
  assert(r === ['false', 3, q0 + 7, true, false, true, false, true, 30].join(), 'falsch zusammengeführt: ' + r);

  // Antwort des Servers geht verloren: nichts darf doppelt zählen
  net.loseAnswer = true;
  await a.evaluate(() => { Q.Store.bump('q', 1); return Q.Cloud.sync(); });
  await a.evaluate(() => Q.Store.bump('q', 1)); await sync(a); await sync(b);
  assert(await b.evaluate(() => Q.Store.today().q) === q0 + 9, 'nach verlorener Antwort falsch gezählt');

  // Neustart behält die Verbindung; ohne Netz geht nichts verloren
  await a.reload(); await ready(a);
  net.down = true;
  assert(!(await a.evaluate(() => { Q.Store.toggleBookmark(300); return Q.Cloud.sync(); })), 'ohne Netz kann kein Abgleich gelingen');
  assert(/nicht erreichbar/.test(await a.locator('.cloud-state').innerText()), 'Hinweis ohne Netz fehlt');
  net.down = false; await sync(a);
  // von selbst: das andere Gerät bekommt die Änderung ohne Zutun, die offene Seite zeigt sie
  await go(b, '/bookmarks'); await b.evaluate(() => { Q.Cloud.idle = 300; });
  await a.evaluate(() => { Q.Cloud.soon = 100; Q.Store.toggleBookmark(301); });
  await b.waitForFunction(() => Q.Store.isBookmarked(301), null, { timeout: 7000 });

  // Zurücksetzen auf einem Gerät leert das andere nicht
  await b.evaluate(() => Q.Store.reset());
  assert(!(await b.evaluate(() => Q.Cloud.on())), 'Zurücksetzen muss die Verbindung trennen');
  await sync(a); assert(await a.evaluate(() => Q.Store.isBookmarked(301)), 'Zurücksetzen hat das andere Gerät geleert');
  // per QR-Code wieder verbinden: erst nach Zustimmung, Code verschwindet aus der Adresse
  await go(b, '/online?code=' + code.replace(/-/g, ''));
  assert(!(await b.evaluate(() => location.hash)).includes('code') && !(await b.evaluate(() => Q.Cloud.on())), 'QR-Link: Code bleibt stehen oder verbindet ungefragt');
  await btn(b, /^Verbinden$/).click(); await b.locator('.cloud-code').waitFor();
  assert(await b.evaluate(() => Q.Store.isBookmarked(301)), 'nach dem Zurücksetzen kommt der Stand nicht zurück');
  await btn(b, 'QR-Code zeigen').click(); await b.locator('.qr-box svg').waitFor(); await sanity(b, 'QR-Code');
  // Ausschalten und Online-Kopie löschen
  await btn(b, 'Ausschalten').click(); await b.locator('.sheet button', { hasText: 'Ausschalten' }).click(); await btn(b, 'Einschalten').waitFor();
  await btn(a, 'Löschen').click(); await a.locator('.sheet button', { hasText: 'Löschen' }).click(); await btn(a, 'Einschalten').waitFor();
  assert(net.files.size === 0 && await a.evaluate(() => Q.Store.isBookmarked(301)), 'Löschen: Kopie noch da oder Gerät geleert');
  assert(!a.errors.length && !b.errors.length, a.errors.concat(b.errors).join(' | '));
  await ctx.close(); await ctx2.close();
});

test('Gleiche Seite: „Weiter“ nach der Wiederholung und „weiter auswendig lernen“ tun etwas', async () => {
  const { ctx, pg } = await openApp('/');
  await setState(pg, (Q) => Q.Store.addToLearn(Array.from({ length: 31 }, (_, i) => i)));
  await go(pg, '/learn/review');
  for (let k = 0; k < 30; k++) { await btn(pg, 'Aufdecken').click(); await pg.locator('#view .grade .g2').click(); }
  await btn(pg, /^Weiter \(1 fällig\)/).click();
  await btn(pg, 'Aufdecken').waitFor({ timeout: 3000 });
  assert(await pg.evaluate(() => !Q.Player.active), 'die Aufnahme der vorigen Karte läuft weiter');
  await setState(pg, (Q) => Q.Store.setHifz({ s: 2, from: 1, to: 5, rv: 3, rb: 2, level: 0, pos: 2, blk: 0 }));
  await go(pg, '/learn/hifz?weiter=1');
  await btn(pg, 'Ändern').click();
  await pg.locator('#view a.hifz-resume').click();
  await btn(pg, 'Ändern').waitFor({ timeout: 3000 });
  await sanity(pg, 'gleiche Seite');
  await ctx.close();
});

test('Pfeiltasten im Diagramm blättern nicht im Player; Zurück am ersten Vers', async () => {
  const { ctx, pg } = await openApp('/stats');
  await pg.evaluate(() => Q.Player.play([{ i: 0 }, { i: 1 }], { repeatVerse: 100, ctx: 'read' }));
  await pg.locator('#view .mosaic').focus();
  await pg.keyboard.press('ArrowRight');
  assert(await pg.evaluate(() => Q.Player.pos) === 0, 'Pfeiltaste im Diagramm hat den Vers gewechselt');
  // während des Ladens zweimal zurück: die Zeit des alten Verses zählt nicht
  const pos = await pg.evaluate(() => {
    Object.defineProperty(Q.Player.el, 'currentTime', { configurable: true, get: () => 9, set: () => {} });
    Q.Player.play([{ i: 0 }, { i: 1 }, { i: 2 }], { start: 2, ctx: 'read' });
    Q.Player.prev(); Q.Player.prev();
    delete Q.Player.el.currentTime;
    return Q.Player.pos;
  });
  assert(pos === 0, 'zweimal Zurück während des Ladens: Stelle ' + pos);
  await ctx.close();
});

test('Zurück aus dem Leser: Lesezeichen-Reiter und „Mehr anzeigen“ bleiben', async () => {
  const { ctx, pg } = await openApp('/search');
  await pg.locator('#view input[type=search]').fill('Paradies');
  await btn(pg, /^Mehr anzeigen/).click();
  const n = await pg.locator('#view .result').count();
  await go(pg, '/read/1'); await pg.goBack(); await pg.waitForTimeout(400);
  assert(await pg.locator('#view .result').count() === n && n > 40, 'Suchtreffer wieder eingeklappt');
  await setState(pg, (Q) => Q.Store.setNote(3, 'Merken'));
  await go(pg, '/bookmarks'); await btn(pg, 'Notizen').click();
  await go(pg, '/read/1'); await pg.goBack(); await pg.waitForTimeout(400);
  assert(await pg.locator('#view .result').count() === 1, 'Reiter „Notizen“ nicht gemerkt');
  await ctx.close();
});

test('Unbekannter Ordner und kaputter Leseplan', async () => {
  const { ctx, pg } = await openApp('/');
  await pg.evaluate(() => Q.Store.importJSON(JSON.stringify({ app: 'koran-app', data: { plan: {} } })));
  await go(pg, '/plan'); await go(pg, '/'); await sanity(pg, 'kaputter Plan');
  await pg.evaluate(() => Q.Offline.put('Mein_Ordner/0', new Blob([new Uint8Array(400)], { type: 'audio/mpeg' })));
  await go(pg, '/offline');
  await pg.locator('#view details.more-box > summary').click();
  await pg.locator('#view button[aria-label="Alles von diesem Rezitator löschen"]').click();
  const t = await pg.locator('.sheet .confirm-text').innerText();
  assert(t.includes('Mein_Ordner') && t.includes('1 Vers)'), 'falsche Rückfrage: ' + t);
  await ctx.close();
});

test('Sehr schmales Handy mit großer Schrift: nichts steht seitlich über oder ist abgeschnitten', async () => {
  const { ctx, pg } = await openApp('/', { viewport: { width: 320, height: 640 } });
  await setState(pg, (Q) => {
    Q.Store.setSetting('arSize', 60); Q.Store.setSetting('deSize', 24); Q.Store.toggleBookmark(261);
    document.documentElement.style.setProperty('--ui-font', 'Verdana, "DejaVu Sans", sans-serif');   // manche Handys haben eine breite Schrift
    Q.Store.setNote(261, 'Donaudampfschifffahrtsgesellschaftskapitaensmuetzenhalterungsbefestigung');
  });
  for (const r of ['/search', '/search?q=Geduld', '/bookmarks', '/settings', '/learn/quiz', '/learn/hifz?s=2&from=1&to=3&go=1', '/read/2/255']) {
    await go(pg, r); await sanity(pg, r);
    const cut = await pg.evaluate(() => [...document.querySelectorAll('#view button, #view .topbar h1')].filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2).map((e) => e.innerText));
    assert(!cut.length, r + ': abgeschnitten – ' + cut.join(', '));
    assert(await pg.evaluate(() => { const b = document.querySelector('.lvl-row b'); return !b || b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= b.parentElement.getBoundingClientRect().right; }), r + ': Stufe abgeschnitten');
  }
  await ctx.close();
});

/* =====================================================================
   Ablauf
   ===================================================================== */
(async () => {
  const filter = (process.argv[2] || '').toLowerCase();
  const srv = await serve();
  BASE = 'http://127.0.0.1:' + srv.address().port;
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }); // Mikrofon wird simuliert
  let failed = 0, ran = 0;
  const [part, parts] = (process.env.TEIL || '1/1').split('/').map(Number);   // TEIL=1/3: nur jeden dritten Test (zum gleichzeitigen Ausführen)
  const t0 = Date.now();
  for (const [k, t] of tests.entries()) {
    if (k % parts !== part - 1) continue;
    if (filter && !t.name.toLowerCase().includes(filter)) continue;
    ran++;
    const s = Date.now();
    try { await t.fn(); console.log('  ✓ ' + t.name + '  (' + ((Date.now() - s) / 1000).toFixed(1) + ' s)'); }
    catch (e) { failed++; console.log('  ✗ ' + t.name + '\n      ' + String(e && e.message || e).split('\n')[0] + (process.env.STACK ? '\n' + e.stack : '')); }
  }
  await browser.close(); srv.close();
  console.log('\n' + (failed ? failed + ' von ' + ran + ' Tests fehlgeschlagen' : 'Alle ' + ran + ' Tests bestanden') + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
  process.exit(failed ? 1 : 0);
})();
