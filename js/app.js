/* App-Rahmen: Router, Navigation, Mini-Player, Theme, Service Worker, Installation */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data, S = Q.Store;
  const V = (Q.Views = Q.Views || {});

  /* ---------- Theme & Schriftgrößen ---------- */
  const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  /* Hell oder dunkel gilt für alle Apps gemeinsam (aussehen.js, Anfang dunkel); Sepia ist hier ein Ton von Hell.
     Wer im Koran früher selbst Hell oder Dunkel gewählt hat, behält das, bis er gemeinsam etwas wählt. */
  const wahl = () => {
    let alle = null;
    try { alle = localStorage.getItem('hb:aussehen'); } catch (e) { /* dann die eigene Wahl */ }
    const t = S.settings.theme;
    if (alle) return alle;
    if (t === 'auto') return window.Aussehen || window.parent !== window ? 'dunkel' : 'auto';
    return t === 'dark' ? 'dunkel' : 'hell';
  };
  const hell = (w) => w === 'hell' || (w === 'auto' && !(mq && mq.matches));
  /* was die Auswahl „Farbschema“ hier zeigt und setzt */
  Q.farbe = {
    get: () => { const w = wahl(); return w === 'auto' ? 'auto' : !hell(w) ? 'dark' : S.settings.theme === 'sepia' ? 'sepia' : 'light'; },
    set: (v) => { S.setSetting('theme', v); if (window.Aussehen) window.Aussehen.setze({ auto: 'auto', light: 'hell', sepia: 'hell', dark: 'dunkel' }[v]); }
  };
  function applyTheme() {
    const s = S.settings;
    const t = hell(wahl()) ? (s.theme === 'sepia' ? 'sepia' : 'light') : 'dark';
    const root = document.documentElement;
    root.dataset.theme = t;
    root.style.setProperty('--ar-size', s.arSize + 'px');
    root.style.setProperty('--de-size', s.deSize + 'px');
    const meta = Q.$('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', { light: '#0f5c4d', dark: '#0c1613', sepia: '#7a4b17' }[t]);
  }
  applyTheme();
  Q.bus.on('settings', applyTheme);
  window.addEventListener('aussehen', applyTheme);
  mq && mq.addEventListener && mq.addEventListener('change', applyTheme);

  /* ---------- Router ---------- */
  const routes = [];
  Q.route = (re, nav, fn) => routes.push({ re, nav, fn });
  let current = null, navCount = 0, replacing = false, runToken = 0;
  Q.go = (path) => { location.hash = '#' + path; };
  Q.replace = (path) => { replacing = true; location.replace('#' + path); };
  Q.rerender = () => { replacing = true; return run(); };   // aktuelle Seite neu aufbauen
  Q.back = (fallback = '/') => { if (history.length > 1 && navCount > 1) history.back(); else Q.go(fallback); };

  /* Ein Link auf die Seite, auf der man schon ist, löst im Browser nichts aus („Weiter“ wirkte tot) – dann neu aufbauen */
  Q.open = (path) => { if ((location.hash || '#/') === '#' + path) { Q.closeSheets(); Q.rerender(); } else Q.go(path); };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (a && a.getAttribute('href') === (location.hash || '#/')) { e.preventDefault(); Q.open(a.getAttribute('href').slice(1)); }
  });

  function setNav(id) {
    Q.$$('#nav a').forEach((a) => { const on = a.dataset.id === id; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }
  /* Scrollstelle je Verlaufseintrag: „Zurück“ führt wieder an die Stelle, an der man war */
  const scrolls = new Map();
  let entry = null;
  try { history.scrollRestoration = 'manual'; } catch (e) { /* egal */ }
  function trackEntry() {
    if (entry) scrolls.set(entry, { y: window.scrollY, v: topVerse() });
    if (scrolls.size > 100) scrolls.delete(scrolls.keys().next().value);
    const was = entry;
    entry = history.state && history.state.k;
    if (!entry) { entry = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); try { history.replaceState({ k: entry }, ''); } catch (e) { /* egal */ } return null; }
    return entry !== was && scrolls.has(entry) ? scrolls.get(entry) : null;
  }
  // Im Leser zusätzlich den obersten sichtbaren Vers merken: Verse außerhalb des Bildschirms haben nur eine
  // geschätzte Höhe (content-visibility), eine reine Pixelzahl würde daneben landen
  function topVerse() {
    const el = window.scrollY > 0 && Q.$$('.verses .verse').find((x) => x.getBoundingClientRect().bottom > 100);
    return el && el.id ? { id: el.id, top: el.getBoundingClientRect().top } : null;
  }
  function restoreScroll(at) {
    const place = () => {
      const el = at.v && document.getElementById(at.v.id);
      const top = el ? window.scrollY + el.getBoundingClientRect().top - at.v.top : at.y;
      window.scrollTo({ top, behavior: 'instant' });
    };
    if (at.v) Q.settle(place); else place();
  }
  /* Zu einem Vers springen und ein paar Bilder lang nachrücken, bis die Höhen der Verse rundherum feststehen.
     Sobald man selbst scrollt oder die Seite wechselt, hört das auf. */
  Q.settle = (place) => {
    const my = runToken; let n = 0, stop = false;
    const inputs = ['touchstart', 'wheel', 'keydown', 'mousedown'];
    const end = () => { stop = true; inputs.forEach((t) => window.removeEventListener(t, end)); };
    inputs.forEach((t) => window.addEventListener(t, end, { passive: true }));
    const step = () => { if (stop || my !== runToken) return end(); place(); if (++n < 8) requestAnimationFrame(step); else end(); };
    place();
    requestAnimationFrame(step);
  };
  async function run() {
    const view = Q.$('#view');
    const backTo = trackEntry();
    if (!replacing) Q.closeSheets();   // offene Fenster gehören zur alten Seite
    const raw = location.hash.slice(1) || '/';
    const [path, qs] = raw.split('?');
    const query = new URLSearchParams(qs || '');
    let route = null, m = null;
    for (const r of routes) { m = path.match(r.re); if (m) { route = r; break; } }
    const my = ++runToken;
    if (replacing) replacing = false; else navCount++;
    if (current && current.destroy) { try { current.destroy(); } catch (e) { console.error(e); } }
    current = null;
    let res;
    try { res = route ? await route.fn(m, query) : V.notFound(); }
    catch (e) {
      console.error(e);
      res = { el: h('div', { style: { paddingTop: '40px' } }, h('div.notice.warn', 'Hier ist etwas schiefgelaufen: ' + (e && e.message ? e.message : e)), h('p', { style: { marginTop: '14px' } }, h('a.btn', { href: '#/' }, 'Zur Startseite'))), title: 'Fehler' };
    }
    if (my !== runToken) return; // inzwischen woanders hin navigiert
    view.replaceChildren(res.el);
    current = res;
    document.title = res.title ? res.title : 'Koran – Lesen, Hören, Lernen';
    setNav(route ? route.nav : '');
    if (!res.noScrollReset) window.scrollTo(0, 0);
    // Vorlese-Programme (Bildschirmleser) springen nach einem Seitenwechsel zur neuen Überschrift
    const h1 = navCount > 1 && view.querySelector('h1');
    if (h1 && !view.contains(document.activeElement)) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
    res.mounted && res.mounted();
    if (backTo) restoreScroll(backTo);
  }

  /* ---------- Navigation ---------- */
  const NAV = [
    { id: 'home', label: 'Start', icon: 'home', href: '#/' },
    { id: 'quran', label: 'Koran', icon: 'book', href: '#/quran' },
    { id: 'learn', label: 'Lernen', icon: 'learn', href: '#/learn' },
    { id: 'search', label: 'Suche', icon: 'search', href: '#/search' },
    { id: 'more', label: 'Mehr', icon: 'menu', href: '#/more' }
  ];
  function buildNav() {
    const nav = Q.$('#nav');
    nav.replaceChildren(...NAV.map((n) => h('a', { href: n.href, dataset: { id: n.id }, 'aria-label': n.label }, Q.icon(n.icon, 24), h('span', n.label))));
  }

  /* ---------- Mini-Player ---------- */
  function buildMini() {
    const box = Q.$('#mini');
    const P = Q.Player;
    /* Die Leiste wird einmal gebaut und danach nur aktualisiert – so geht kein Tippen verloren und nichts flackert */
    const fill = h('i'), name = h('b'), sub = h('small');
    const bar = h('div.mini-bar', { onclick: (e) => { const rc = e.currentTarget.getBoundingClientRect(); P.seek((e.clientX - rc.left) / rc.width); } }, h('span', fill));
    const pp = h('button.icon-btn.play', { type: 'button', onclick: () => P.toggle() });
    const el = h('div.mini', bar,
      h('button.mini-main', { type: 'button', onclick: () => { const it = P.item; if (!it) return; const r = D.ref(it.i); Q.open('/read/' + r.s + '/' + (it.bsm ? 1 : r.a)); } }, name, sub),
      Q.iconBtn('sliders', 'Wiedergabe-Optionen', () => Q.ui.playerSheet()),
      Q.iconBtn('prev', 'Zurück', () => P.prev()),
      pp,
      Q.iconBtn('next', 'Weiter', () => P.next()),
      Q.iconBtn('x', 'Player schließen', () => P.stop()));
    let shown = null;
    const draw = () => {
      // In Lern-Ansichten (Hifz, Wiederholen, Quiz) gibt es eigene Bedienelemente – dort kein Mini-Player
      const own = /^(hifz|review|quiz)/.test(P.opts.ctx || '');
      if (!P.active || !P.item || own) { el.remove(); document.body.classList.remove('has-mini'); shown = null; return; }
      const it = P.item, r = D.ref(it.i), s = D.S[r.s - 1];
      if (shown !== it) { shown = it; fill.style.width = '0'; }
      name.textContent = s.tr + ' · ' + (it.bsm ? 'Basmala' : r.s + ':' + r.a);
      sub.textContent = [Q.reciter(S.settings.reciter).name, S.settings.speed !== 1 ? Q.fmtX(S.settings.speed) : null,
        P.opts.repeatVerse > 1 && !it.bsm ? 'Wdh. ' + (P.rep + 1) + '/' + P.opts.repeatVerse : null,
        P.opts.repeatRange > 1 ? 'Block ' + (P.blk + 1) + '/' + P.opts.repeatRange : null, P.sleep ? 'Timer' : null].filter(Boolean).join(' · ');
      Q.playState(pp, P.state);
      if (!el.isConnected) { document.body.classList.add('has-mini'); box.replaceChildren(el); }
    };
    Q.bus.on('player', draw);
    Q.bus.on('player:item', draw);
    Q.bus.on('settings', (k) => { if (k === 'speed' || k === 'reciter' || k === '*') draw(); });
    Q.bus.on('player:time', ({ t, d }) => { if (d > 0) fill.style.width = Math.min(100, (t / d) * 100) + '%'; });
    draw();
  }

  /* ---------- Gerät ---------- */
  Q.isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  Q.isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  /* ---------- Service Worker (Offline) ---------- */
  Q.sw = { reg: null, waiting: null };
  function setupSW() {
    if (setupSW.done || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    setupSW.done = true;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) return; if (Q.sw.updating) { reloading = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then((reg) => {
      Q.sw.reg = reg;
      // Bleibt die App lange offen: beim Zurückkommen (höchstens stündlich) nach einer neuen Version sehen
      let checked = Date.now();
      document.addEventListener('visibilitychange', () => { if (document.hidden || Q.sw.waiting || Date.now() - checked < 3600000 || navigator.onLine === false) return; checked = Date.now(); reg.update().catch(() => {}); });
      const onWaiting = (w) => {
        Q.sw.waiting = w; Q.bus.emit('sw-update');
        Q.toast('Neue Version der App verfügbar.', { action: { label: 'Aktualisieren', fn: () => Q.applyUpdate() }, ms: 12000 });
      };
      if (reg.waiting && navigator.serviceWorker.controller) onWaiting(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) onWaiting(w); });
      });
    }).catch((e) => console.warn('Service Worker:', e));
  }
  /* Offline-Kopie prüfen und bei Bedarf reparieren; Antwort: {missing, fixed, left} oder null (nicht möglich) */
  Q.repairOffline = () => new Promise((resolve) => {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return resolve(null);
    const done = (v) => { navigator.serviceWorker.removeEventListener('message', on); clearTimeout(t); resolve(v); };
    const on = (e) => { if (e.data && e.data.type === 'REPAIRED') done(e.data.left < 0 ? null : e.data); };
    const t = setTimeout(() => done(null), 60000);
    navigator.serviceWorker.addEventListener('message', on);
    navigator.serviceWorker.ready.then((reg) => { (navigator.serviceWorker.controller || reg.active).postMessage({ type: 'REPAIR' }); }).catch(() => done(null));
  });
  Q.applyUpdate = () => { if (Q.sw.waiting) { Q.sw.updating = true; Q.sw.waiting.postMessage({ type: 'SKIP_WAITING' }); } else location.reload(); };
  Q.checkUpdate = async () => {
    if (!Q.sw.reg) return 'unsupported';
    try { await Q.sw.reg.update(); } catch (e) { return 'error'; }
    return Q.sw.waiting ? 'available' : 'current';
  };

  /* ---------- Tastatur ---------- */
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;   // z. B. Pfeiltasten, die schon ein Diagramm bewegt haben
    if (document.body.classList.contains('modal-open')) return;
    if (e.key === ' ' && Q.Player.active && !(t && t.closest && t.closest('button, a, summary'))) { e.preventDefault(); Q.Player.toggle(); }
    else if (e.key === 'ArrowRight' && Q.Player.active) { Q.Player.next(); }
    else if (e.key === 'ArrowLeft' && Q.Player.active) { Q.Player.prev(); }
    else if (e.key === '/') { e.preventDefault(); Q.go('/search'); }
  });

  /* In einem anderen Fenster der App wurde etwas geändert: Übersichtsseiten neu aufbauen (nie mitten in einer Übung) */
  Q.bus.on('other-tab', Q.debounce(() => {
    const path = (location.hash.slice(1) || '/').split('?')[0];
    if (/^\/?$|^\/(learn|more|stats|plan|settings|learn\/(list|known|arabic))$/.test(path) && !Q.$('.sheet-back')) Q.rerender();
  }, 300));

  /* ---------- Online/Offline-Hinweis ---------- */
  window.addEventListener('offline', () => Q.toast('Du bist offline – gespeicherte Inhalte funktionieren weiter.', { ms: 4000 }));
  window.addEventListener('online', () => Q.toast('Wieder online.', { ms: 2000 }));
  window.addEventListener('scroll', Q.throttle(() => { const tb = Q.$('.topbar'); if (tb) tb.classList.toggle('scrolled', window.scrollY > 6); }, 80), { passive: true });

  /* ---------- Routen ---------- */
  Q.route(/^\/?$/, 'home', () => V.home());
  Q.route(/^\/quran(?:\/(juz|page))?$/, 'quran', (m) => V.library(m[1] || 'surah'));
  Q.route(/^\/read\/(\d+)(?:\/(\d+))?$/, 'quran', (m) => V.reader({ kind: 'surah', n: +m[1], ayah: +m[2] || 0 }));
  Q.route(/^\/juz\/(\d+)(?:\/(\d+))?$/, 'quran', (m) => V.reader({ kind: 'juz', n: +m[1], ayah: +m[2] || 0 }));
  Q.route(/^\/page\/(\d+)(?:\/(\d+))?$/, 'quran', (m) => V.reader({ kind: 'page', n: +m[1], ayah: +m[2] || 0 })); // 2. Zahl: Vers auf der Seite
  Q.route(/^\/plan$/, 'quran', () => V.plan());
  Q.route(/^\/learn$/, 'learn', () => V.learn());
  Q.route(/^\/learn\/review$/, 'learn', () => V.review());
  Q.route(/^\/learn\/hifz$/, 'learn', (m, q) => V.hifz(q));
  Q.route(/^\/learn\/known$/, 'learn', () => V.known());
  Q.route(/^\/learn\/arabic$/, 'learn', () => V.arabic());
  Q.route(/^\/learn\/arabic\/wiederholen$/, 'learn', () => V.arabicReview());
  Q.route(/^\/learn\/arabic\/lektion\/(\d+)$/, 'learn', (m) => V.arabicLesson(+m[1]));
  Q.route(/^\/learn\/arabic\/sure\/(\d+)(\/lernen)?$/, 'learn', (m) => V.arabicSura(+m[1], !!m[2]));
  Q.route(/^\/learn\/quiz$/, 'learn', (m, q) => V.quiz(q));
  Q.route(/^\/learn\/list$/, 'learn', () => V.learnList());
  Q.route(/^\/stats$/, 'learn', () => V.stats());
  Q.route(/^\/search$/, 'search', (m, q) => V.search(q));
  Q.route(/^\/more$/, 'more', () => V.more());
  Q.route(/^\/bookmarks$/, 'more', () => V.bookmarks());
  Q.route(/^\/offline$/, 'more', () => V.offline());
  Q.route(/^\/online$/, 'more', (m, q) => V.online(q));
  Q.route(/^\/settings$/, 'more', () => V.settings());
  Q.route(/^\/about$/, 'more', () => V.about());

  /* ---------- Start ---------- */
  async function boot() {
    const splash = Q.$('#splash');
    setupSW();   // gleich zu Beginn, damit die Offline-Funktion auch dann bereitsteht, wenn beim Start etwas schiefgeht
    // Das Gerät bitten, die gespeicherten App-Daten nicht von selbst zu löschen (sonst geht die App offline irgendwann nicht mehr auf)
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* ignorieren */ }
    try {
      await Promise.all([D.load(), Q.Offline.init()]);
      await Q.Offline.attach();
    } catch (e) {
      console.error(e);
      splash.replaceChildren(h('div', h('div.ar', 'القرآن'), h('p', 'Die Daten konnten nicht geladen werden.'),
        h('p', { style: { fontSize: '13px', margin: '6px 0 14px' } }, String(e && e.message || e)),
        h('button.btn', { type: 'button', onclick: () => location.reload() }, 'Erneut versuchen')));
      return;
    }
    buildNav();
    buildMini();
    // Beschriftungen von Formularen nach jeder Änderung mit ihren Feldern verbinden
    if (window.MutationObserver) new MutationObserver(Q.debounce(() => Q.linkLabels(), 60)).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('hashchange', run);
    // Erst die arabische Schrift laden (höchstens 1,5 s): sonst verschiebt sich der Text danach und der Sprung zum Vers sitzt falsch
    try { await Promise.race([document.fonts.load('30px "Amiri Quran"', 'ا'), Q.sleep(1500)]); } catch (e) { /* egal */ }
    await run();
    if (S.damaged) Q.toast('Dein gespeicherter Stand war nicht lesbar. Du kannst unter „Mehr → Einstellungen“ eine Sicherung einspielen.', { ms: 10000 });
    try { sessionStorage.removeItem('koran-reset'); } catch (e) { /* ignorieren */ }   // Notfall-Rücksetzung hat geklappt
    // Mit Internet: im Hintergrund prüfen, ob die Offline-Kopie vollständig ist (und fehlende Teile nachladen)
    Q.Cloud.start();
    if (navigator.onLine !== false) setTimeout(() => Q.repairOffline().catch(() => {}), 4000);
    splash.classList.add('hide');
    Q.konsoleBereit();
    setTimeout(() => splash.remove(), 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
