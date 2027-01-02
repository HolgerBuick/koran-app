/* Verbindung zur Konsole (holgerbuick.github.io/baukasten, dort VERTRAG.md): Adresse #s=quran/<Sure>[-<Vers>],
   Meldungen `bereit` und `gewaehlt`, die gemeinsame Suche und die Leiste oben auf der Startseite.
   Muss vor app.js geladen werden: Die Adresse wird übersetzt, bevor der Router sie sieht. */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data;
  const drin = window.parent !== window;
  const sage = (method, params = {}) => { if (drin) window.parent.postMessage({ jsonrpc: '2.0', method, params }, '*'); };

  /* ---------- Welche Kennungen die Konsole kennt ---------- */
  let bekannt = new Set();   // Verse mit eigener Kennung; alle anderen werden als ihre Sure gemeldet
  if (drin) fetch('/baukasten/inhalte/koran.json').then((r) => r.json())
    .then((j) => { bekannt = new Set(j.dinge.map((d) => d.id)); }).catch(() => {});
  const kennung = (s, a) => (a && bekannt.has('quran/' + s + '-' + a) ? 'quran/' + s + '-' + a : 'quran/' + s);

  /* ---------- Adresse hinein: #s=quran/2-255 wird zu #/read/2/255 ---------- */
  function ziel(hash) {
    const m = /^#s=quran\/(\d{1,3})(?:-(\d{1,3}))?$/.exec(decodeURIComponent(hash));
    if (!m || m[1] < 1 || m[1] > 114) return null;
    return { s: +m[1], a: +(m[2] || 0) };
  }
  let gemeldet = null;   // was die Konsole schon weiß
  function uebersetze(ersetze) {
    const z = ziel(location.hash);
    if (!z) return false;
    gemeldet = 'quran/' + z.s + (z.a ? '-' + z.a : '');
    ersetze('#/read/' + z.s + (z.a ? '/' + z.a : ''));
    return true;
  }
  uebersetze((neu) => history.replaceState(history.state, '', neu));
  window.addEventListener('hashchange', (e) => {
    if (uebersetze((neu) => location.replace(neu))) { e.stopImmediatePropagation(); return; }
    const m = /^#\/read\/(\d+)(?:\/(\d+))?/.exec(location.hash);
    if (m) melde(+m[1], +(m[2] || 0));
  });

  /* ---------- Gewähltes hinaus ---------- */
  function melde(s, a) {
    if (!D.ready || !D.S[s - 1]) return;
    const id = kennung(s, a);
    // Dieselbe Stelle, die gerade von außen kam (auch wenn nur ihre Sure eine Kennung hat), nicht zurückmelden
    if (id === gemeldet || gemeldet === 'quran/' + s + (a ? '-' + a : '')) { gemeldet = id; return; }
    gemeldet = id;
    sage('gewaehlt', { id });
  }
  document.addEventListener('click', (e) => {
    const el = drin && e.target.closest && e.target.closest('.verses .verse, .verses .fv');
    if (!el || e.target.closest('button, a')) return;
    const r = D.ref(+el.dataset.i);
    melde(r.s, r.a);
  });

  /* ---------- Die eine Suche (Lupe oben, in der Konsole deren Suchfeld) ---------- */
  function zeige(s, a) {
    Q.open('/read/' + s + (a ? '/' + a : ''));
    gemeldet = null;
    melde(s, a);
  }
  window.hbSuche = (text) => {
    if (!D.ready) return Object.assign([], { laedt: true });
    const r = D.search(String(text), 'all'), frage = window.hbWort(text), aus = [];
    const vers = (s, a, guete) => {
      const id = 'quran/' + s + '-' + a;
      aus.push({ name: D.S[s - 1].tr + ' ' + s + ':' + a, text: D.shortText(D.idx(s, a), 110), id: bekannt.has(id) ? id : undefined, guete, tu: () => zeige(s, a) });
    };
    if (r.jump && r.jump.a) vers(r.jump.s, r.jump.a, 0);
    const suren = new Set(r.surahs.map((s) => s.n));
    if (r.jump && !r.jump.a) suren.add(r.jump.s);
    for (const n of suren) {
      const s = D.S[n - 1], b = window.hbBester([s.tr, s.de, 'Sure ' + n, s.ar], frage);
      aus.push({ name: s.tr, text: 'Sure ' + n + ' · ' + s.de, id: 'quran/' + n, guete: b ? b.guete : r.jump && r.jump.s === n ? 0 : 1, tu: () => zeige(n, 0) });
    }
    aus.sort((a, b) => a.guete - b.guete);
    // Verse, in denen das Wort vorkommt, erst ab drei Buchstaben und nur die ersten: Die ganze Liste hat die Seite „Suche“
    if (String(text).trim().length >= 3) for (const t of r.hits.slice(0, 8)) { const v = D.ref(t.i); vers(v.s, v.a, 5); }
    return aus;
  };
  window.hbSuche.alles = true;
  window.hbSuche.mehr = (text, zu) => h('a.btn', { href: '#/search?q=' + encodeURIComponent(text), onclick: () => zu && zu() }, 'Alle Treffer im Koran');

  /* ---------- Leiste oben auf der Startseite: Name, Suche, Konsole, ⋯ (Vorlage in index.html) ---------- */
  Q.kopf = () => {
    const vorlage = document.getElementById('hb-kopf');
    if (!vorlage) return null;
    const el = vorlage.content.firstElementChild.cloneNode(true);
    el.querySelector('.hb-mehr').addEventListener('click', () => document.getElementById('menue').showModal());
    return el;
  };
  document.addEventListener('click', (e) => { const d = document.getElementById('menue'); if (d && d.open && (e.target === d || e.target.closest('#menue a[href^="#"]'))) d.close(); });
  document.addEventListener('DOMContentLoaded', () => { const z = document.querySelector('#menue > .hb-kopf .hb-zu'); if (z) z.addEventListener('click', () => z.closest('dialog').close()); });

  Q.konsoleKnopf = (sure) => {
    const vorlage = document.getElementById('hb-kopf'), vorbild = vorlage && vorlage.content.querySelector('.bk-knopf');
    if (!vorbild || drin) return null;
    const el = document.importNode(vorbild, true), basis = el.getAttribute('href');
    el.addEventListener('click', () => { el.setAttribute('href', basis + '#quran/' + sure()); });
    return el;
  };

  /* ---------- Bereit melden, sobald die Daten und die erste Ansicht stehen ---------- */
  Q.konsoleBereit = () => {
    sage('bereit');
    if (drin && 'serviceWorker' in navigator) navigator.serviceWorker.ready.then(() => sage('offline', { fertig: 1, gesamt: 1 })).catch(() => {});
  };
})();
