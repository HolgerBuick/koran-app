/* Allgemeine Helfer: DOM, Icons, Dialoge, Toasts, Zufall, Zeit */
(function () {
  'use strict';
  const Q = (window.Q = window.Q || {});

  Q.$ = (s, r = document) => r.querySelector(s);
  Q.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- kleine "Hyperscript"-Funktion: h('div.card#id', {onclick}, kinder) ---------- */
  function append(el, kids) {
    for (const k of kids) {
      if (k == null || k === false) continue;
      if (Array.isArray(k)) append(el, k);
      else if (k instanceof Node) el.appendChild(k);
      else el.appendChild(document.createTextNode(String(k)));
    }
  }
  Q.h = function h(tag, attrs, ...kids) {
    const m = String(tag).match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
    const el = document.createElement((m && m[1]) || 'div');
    const cls = [];
    if (m && m[2]) m[2].replace(/([.#])([\w-]+)/g, (_, t, v) => { if (t === '.') cls.push(v); else el.id = v; });
    if (cls.length) el.className = cls.join(' ');
    if (attrs != null && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
      kids.unshift(attrs); attrs = null;
    }
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = (el.className ? el.className + ' ' : '') + v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k === 'html') el.innerHTML = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    append(el, kids);
    return el;
  };
  const h = Q.h;

  /* ---------- Icons (Feather-ähnlich, selbst gezeichnet) ---------- */
  const ICONS = {
    play: '<polygon points="7 4 20 12 7 20 7 4"/>',
    pause: '<rect x="6" y="4" width="4.5" height="16" rx="1"/><rect x="13.5" y="4" width="4.5" height="16" rx="1"/>',
    next: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/>',
    prev: '<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    'bookmark-f': '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
    learn: '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    repeat: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    left: '<polyline points="15 18 9 12 15 6"/>',
    right: '<polyline points="9 18 15 12 9 6"/>',
    type: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20v1M17 17h3v3"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    one: '<polygon points="4 4 15 12 4 20 4 4"/><rect x="17.5" y="4" width="3.5" height="16" rx="1"/>',
    jump: '<polyline points="7 13 12 18 17 13"/><polyline points="7 6 12 11 17 6"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>'
  };
  const FILLED = new Set(['play', 'pause', 'bookmark-f', 'star', 'one']);
  Q.icon = function icon(name, size = 20) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', size);
    s.setAttribute('height', size);
    s.setAttribute('class', 'ic' + (FILLED.has(name) ? ' fill' : ''));
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONS[name] || '';
    return s;
  };
  /* Icon-Button */
  Q.iconBtn = function iconBtn(name, label, onclick, cls = '') {
    return h('button.icon-btn' + (cls ? '.' + cls.split(' ').join('.') : ''),
      { type: 'button', 'aria-label': label, title: label, onclick }, Q.icon(name));
  };

  /* ---------- Zahlen, Texte ---------- */
  Q.pad3 = (n) => String(n).padStart(3, '0');
  const AI = '٠١٢٣٤٥٦٧٨٩';
  Q.toAI = (n) => String(n).replace(/\d/g, (d) => AI[+d]);
  Q.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  Q.escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  Q.fmtBytes = (n) => {
    if (!n) return '0 MB';
    if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / 1048576).toFixed(n < 10485760 ? 1 : 0).replace('.', ',') + ' MB';
    return (n / 1073741824).toFixed(2).replace('.', ',') + ' GB';
  };
  Q.fmtX = (v) => String(v).replace('.', ',') + '×';
  /* Play/Pause-Knopf passend zum Zustand des Players (mit Lade-Ring) */
  Q.playState = (btn, st) => {
    const on = st === 'playing' || st === 'loading';
    if (btn.dataset.on !== String(on)) { btn.dataset.on = on; btn.replaceChildren(Q.icon(on ? 'pause' : 'play', 24)); btn.setAttribute('aria-label', on ? 'Pause' : 'Play'); }
    btn.classList.toggle('busy', st === 'loading');
  };
  Q.fmtTime = (s) => {
    s = Math.max(0, Math.round(s));
    const m = Math.floor(s / 60);
    return m + ':' + String(s % 60).padStart(2, '0');
  };
  Q.plural = (n, one, many) => (n === 1 ? one : many);

  /* ---------- Funktionen ---------- */
  Q.debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  Q.throttle = (fn, ms = 250) => {
    let last = 0, t;
    return (...a) => {
      const now = Date.now();
      clearTimeout(t);
      if (now - last >= ms) { last = now; fn(...a); } else t = setTimeout(() => { last = Date.now(); fn(...a); }, ms - (now - last));
    };
  };
  Q.sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- Ereignis-Bus ---------- */
  Q.bus = (() => {
    const m = new Map();
    return {
      on(ev, fn) { if (!m.has(ev)) m.set(ev, new Set()); m.get(ev).add(fn); return () => m.get(ev).delete(fn); },
      // nur an die, die beim Auslösen schon zuhören (und noch zuhören) – eine dabei neu aufgebaute Seite bekommt dasselbe Ereignis nicht nochmal
      emit(ev, d) { const set = m.get(ev); if (set) for (const f of [...set]) { if (!set.has(f)) continue; try { f(d); } catch (e) { console.error(e); } } }
    };
  })();

  /* ---------- Zufall (deterministisch möglich) ---------- */
  Q.hash32 = (str) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
  Q.rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Q.shuffle = (arr, rnd = Math.random) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  Q.pick = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length)];

  /* ---------- Zeit ---------- */
  Q.dayNum = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
  Q.dayLabel = (n) => new Date(n * 86400000).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });

  /* ---------- Beschriftungen mit ihren Feldern verbinden (für Vorleseprogramme) ----------
     <label>Sure</label><select> wird zu <label for="f1">… <select id="f1"> – läuft nach jeder Änderung der Seite */
  let lblN = 0;
  Q.linkLabels = (root = document.body) => {
    for (const l of root.querySelectorAll('label:not([for])')) {
      if (l.querySelector('input, select, textarea')) continue;
      const c = l.nextElementSibling;
      if (!c || !/^(INPUT|SELECT|TEXTAREA)$/.test(c.tagName)) continue;
      if (!c.id) c.id = 'feld-' + (++lblN);
      l.htmlFor = c.id;
    }
  };

  /* ---------- Toasts ---------- */
  Q.toast = function toast(text, opt = {}) {
    let box = Q.$('#toasts');
    if (!box) { box = h('div#toasts', { 'aria-live': 'polite' }); document.body.appendChild(box); }
    // Gleiche Meldung nicht mehrfach untereinander
    if (!opt.action && [...box.children].some((c) => c.textContent === text)) return () => {};
    const t = h('div.toast', { role: 'status' }, h('span', text));
    if (opt.action) t.appendChild(h('button.toast-act', { type: 'button', onclick: () => { opt.action.fn(); kill(); } }, opt.action.label));
    box.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    let timer = setTimeout(kill, opt.ms || (opt.action ? 7000 : 3200));
    function kill() { clearTimeout(timer); t.classList.remove('in'); setTimeout(() => t.remove(), 250); }
    return kill;
  };

  /* ---------- Bottom-Sheet / Dialog ---------- */
  const openSheets = []; // übereinanderliegende Fenster: nur das oberste reagiert auf Tasten
  Q.sheet = function sheet({ title, body, footer, onClose, cls = '', focus = null }) {
    const prevFocus = document.activeElement;
    const bodyEl = h('div.sheet-body', body);
    const closeBtn = h('button.icon-btn', { type: 'button', 'aria-label': 'Schließen', onclick: () => api.close() }, Q.icon('x'));
    const el = h('div.sheet' + (cls ? '.' + cls : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Dialog' },
      h('div.sheet-head', h('h2', title || ''), closeBtn), bodyEl, footer ? h('div.sheet-foot', footer) : null);
    const back = h('div.sheet-back', { onclick: (e) => { if (e.target === back) api.close(); } }, el);
    const onKey = (e) => {
      if (openSheets[openSheets.length - 1] !== api) return;
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); api.close(); return; }
      if (e.key !== 'Tab') return;
      // Tab-Taste bleibt im Fenster (Bedienung mit der Tastatur)
      const f = Q.$$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', el).filter((x) => !x.disabled && x.getClientRects().length);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (e.shiftKey && (a === first || !el.contains(a))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (a === last || !el.contains(a))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(back);
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => back.classList.add('open'));
    let closed = false, watcher = null;
    const api = {
      el, body: bodyEl,
      close(result) {
        if (closed) return; closed = true;
        if (watcher) { watcher.onclose = null; watcher.destroy(); }
        const k = openSheets.indexOf(api); if (k >= 0) openSheets.splice(k, 1);
        document.removeEventListener('keydown', onKey, true);
        back.classList.remove('open');
        setTimeout(() => { back.remove(); if (!Q.$('.sheet-back')) document.body.classList.remove('modal-open'); }, 220);
        try { prevFocus && prevFocus.focus && prevFocus.focus(); } catch (e) { /* ignore */ }
        onClose && onClose(result);
      }
    };
    openSheets.push(api);
    // Zurück-Taste/-Geste auf Android schließt das Fenster statt die Seite zu verlassen
    if (window.CloseWatcher) { try { watcher = new CloseWatcher(); watcher.onclose = () => { watcher = null; api.close(); }; } catch (e) { watcher = null; } }
    // erstes Feld bekommt den Fokus (oder das ausdrücklich genannte, z. B. damit auf dem Handy nicht gleich die Tastatur aufgeht)
    setTimeout(() => { const f = focus || el.querySelector('input,select,textarea,button.primary') || closeBtn; f && f.focus && f.focus({ preventScroll: true }); }, 60);
    return api;
  };

  Q.closeSheets = () => { for (const s of openSheets.slice().reverse()) s.close(); };

  Q.confirm = function confirm(text, { ok = 'OK', cancel = 'Abbrechen', danger = false, title = 'Bist du sicher?' } = {}) {
    return new Promise((resolve) => {
      let done = false;
      const fin = (v) => { if (!done) { done = true; resolve(v); } s.close(); };
      const s = Q.sheet({
        title, cls: 'small', body: h('p.confirm-text', text),
        footer: [h('button.btn.ghost', { type: 'button', onclick: () => fin(false) }, cancel),
          h('button.btn.primary' + (danger ? '.danger' : ''), { type: 'button', onclick: () => fin(true) }, ok)],
        onClose: () => { if (!done) { done = true; resolve(false); } }
      });
    });
  };

  /* ---------- Zwischenablage / Teilen ---------- */
  Q.copyText = async function copyText(text) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const ta = h('textarea', { style: { position: 'fixed', opacity: 0 } }); ta.value = text;
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e2) { /* ignore */ }
      ta.remove();
    }
  };

  /* ---------- Datei-Download aus Blob ---------- */
  Q.saveBlob = function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name, style: { display: 'none' } });
    document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
  };
})();
