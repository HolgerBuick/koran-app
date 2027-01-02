/* Online speichern (freiwillig): derselbe Lernstand auf mehreren Geräten.
   Statt eines Kontos gibt es einen persönlichen Code. Daraus bildet das Gerät einen Dateinamen und einen Schlüssel;
   nur verschlüsselte Daten verlassen das Gerät. Speicherdienst: lernstand.mjs im Projekt der Study-App.
   Jeder Abgleich holt die Online-Kopie, führt sie mit dem Gerät zusammen und legt das Ergebnis wieder ab.
   Grundlage ist `base`, der zuletzt gemeinsame Stand: Nur so lässt sich „hier gelöscht“ von „dort neu“ unterscheiden.
   Er liegt in Store.state.cloud, wird also immer zusammen mit dem Lernstand geschrieben. */
(function () {
  'use strict';
  const Q = window.Q, S = Q.Store;
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 32 Zeichen, keine zum Verwechseln
  const C = (Q.Cloud = { url: 'https://insel.tsoo.de/api/lernstand', soon: 5000, idle: 60000, error: '', busy: null });
  const J = JSON.stringify;

  /* ---------- Code, Verschlüsselung ---------- */
  C.newCode = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => ABC[b & 31]).join('');
  C.show = (c) => c.match(/.{4}/g).join('-');
  C.read = (t) => { const c = String(t || '').toUpperCase().replace(/[\s-]/g, ''); return c.length === 16 && [...c].every((x) => ABC.includes(x)) ? c : ''; };
  C.possible = () => !!(window.crypto && crypto.subtle && window.fetch);
  const sha = async (b) => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof b === 'string' ? new TextEncoder().encode(b) : b));
  const hex = (u) => [...u].map((b) => b.toString(16).padStart(2, '0')).join('');
  const idOf = async (c) => hex(await sha('koran-id:' + c));
  const keyOf = async (c) => crypto.subtle.importKey('raw', await sha('koran-key:' + c), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const pipe = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
  async function seal(code, text) {
    let b = new TextEncoder().encode(text), z = 0;
    if (window.CompressionStream) { b = await pipe(b, new CompressionStream('gzip')); z = 1; }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const x = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(code), b)), out = new Uint8Array(13 + x.length);
    out[0] = z; out.set(iv, 1); out.set(x, 13); return out;
  }
  async function unseal(code, u) {
    let b = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(1, 13) }, await keyOf(code), u.slice(13)));
    if (u[0]) b = await pipe(b, new DecompressionStream('gzip'));
    return new TextDecoder().decode(b);
  }

  /* ---------- Lernstand <-> einzelne Einträge {Schlüssel: Text} ---------- */
  const OWN = /^([bnswlmk]\||a\||q\||(read|known|plan|planBits|last|hifz|order|rhythm)$)/;
  const bytes = (t) => { const u = new Uint8Array(780); try { const b = atob(t || ''); for (let k = 0; k < Math.min(b.length, 780); k++) u[k] = b.charCodeAt(k); } catch (e) { /* unlesbar */ } return u; };
  const text = (u) => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
  const bits = (t) => { const u = bytes(t); return u.some(Boolean) ? text(u) : ''; };

  C.pack = (st = S.state) => {
    const m = {}, put = (k, v) => { if (v !== undefined && v !== null && v !== '') m[k] = J(v); };
    for (const i of st.bookmarks) put('b|' + i, (st.bmGroups && st.bmGroups[i]) || 0);
    if (st.bookmarks.length) put('order', st.bookmarks);
    for (const i in st.notes) put('n|' + i, st.notes[i]);
    for (const i in st.srs) put('s|' + i, st.srs[i].slice(0, 2));
    for (const i in st.words || {}) put('w|' + i, st.words[i].slice(0, 2));
    for (const d in st.act) for (const k in st.act[d]) put('a|' + d + '|' + k, Math.round(st.act[d][k] * 100) / 100);
    for (const k in st.quiz || {}) if (st.quiz[k]) put('q|' + k, st.quiz[k]);
    for (const k in st.quizKinds || {}) put('k|' + k, st.quizKinds[k]);
    for (const l of st.quizLists || []) if (l.id) put('l|' + l.id, [l.name, l.ranges]);
    for (const g in st.bmNames || {}) put('m|' + g, st.bmNames[g]);
    put('read', bits(st.read)); put('known', bits(st.known)); put('last', st.last); put('hifz', st.hifz); put('rhythm', st.rhythm);
    if (st.plan) { put('plan', [st.plan.start, st.plan.days, st.plan.from, st.plan.done || null]); put('planBits', bits(st.plan.bits)); }
    return m;
  };
  /* zurück in die Form des Speichers; `now` liefert, was nicht abgeglichen wird */
  C.unpack = (m, now = S.state) => {
    const o = { bookmarks: [], bmGroups: {}, bmNames: {}, notes: {}, srs: {}, words: {}, act: {}, quiz: { played: 0, best: 0, correct: 0, total: 0 }, quizKinds: {}, quizLists: [], read: '', known: '', last: null, hifz: null, plan: undefined, rhythm: undefined };
    const marks = new Set();
    for (const key of Object.keys(m)) {
      const [t, a, b] = key.split('|'), v = JSON.parse(m[key]);
      if (t === 'b') { marks.add(+a); if (v) o.bmGroups[a] = v; }
      else if (t === 'n') o.notes[a] = v; else if (t === 's') o.srs[a] = v; else if (t === 'w') o.words[a] = v;
      else if (t === 'a') (o.act[a] = o.act[a] || {})[b] = v;
      else if (t === 'q') o.quiz[a] = v; else if (t === 'k') o.quizKinds[a] = v; else if (t === 'm') o.bmNames[a] = v;
      else if (t === 'l') o.quizLists.push({ id: a, name: v[0], ranges: v[1] });
      else if (key === 'read' || key === 'known' || key === 'last' || key === 'hifz' || key === 'rhythm') o[key] = v;
    }
    const order = (m.order ? JSON.parse(m.order) : []).filter((i) => marks.has(i));
    o.bookmarks = [...new Set([...[...marks].filter((i) => !order.includes(i)), ...order])];
    // Reihenfolge der Quizlisten wie auf diesem Gerät, neue hinten
    const at = (l) => { const k = (now.quizLists || []).findIndex((x) => x.id === l.id); return k < 0 ? 1e6 : k; };
    o.quizLists.sort((x, y) => at(x) - at(y) || (x.id < y.id ? -1 : 1));
    if (m.plan) { const p = JSON.parse(m.plan); o.plan = { start: p[0], days: p[1], from: p[2], bits: m.planBits ? JSON.parse(m.planBits) : '' }; if (p[3]) o.plan.done = p[3]; }
    return o;
  };

  /* ---------- Zusammenführen: l = dieses Gerät, r = online, b = zuletzt gemeinsam ---------- */
  const mixBits = (l, r, b) => { const x = bytes(l && JSON.parse(l)), y = bytes(r && JSON.parse(r)), z = bytes(b && JSON.parse(b)); return x.map((v, k) => { const d = v ^ z[k]; return (v & d) | (y[k] & ~d & 255); }); };
  const num = (x) => (x === undefined ? 0 : JSON.parse(x));
  const count = (l, r, b) => (b === undefined ? Math.max(l, r) : Math.max(0, l + r - b));   // ohne gemeinsamen Stand nicht addieren: sonst zählt ein neu verbundenes Gerät doppelt
  function clash(k, l, r, b) {   // auf beiden Seiten verschieden geändert
    if (k === 'read' || k === 'known' || k === 'planBits') { const u = mixBits(l, r, b); return u.some(Boolean) ? J(text(u)) : undefined; }
    if (l === undefined) return r;
    if (r === undefined) return l;
    const x = JSON.parse(l), y = JSON.parse(r);
    switch (k[0] + (k[1] === '|' ? '' : '*')) {
      case 'n': return x.includes(y) ? l : y.includes(x) ? r : J(x + '\n\n' + y);                 // beide Notizen behalten
      case 's': case 'w': {                                                                      // lieber einmal zu früh fragen als zu spät
        const first = b === undefined ? (x[0] !== y[0] ? x[0] > y[0] : x[1] > y[1]) : (x[1] !== y[1] ? x[1] < y[1] : x[0] < y[0]);
        return first ? l : r;
      }
      case 'a': return J(Math.round(count(x, y, b === undefined ? b : num(b)) * 100) / 100);
      case 'q': return k === 'q|best' ? J(Math.max(x, y)) : J(count(x, y, b === undefined ? b : num(b)));
      case 'k': { const z = b === undefined ? [] : JSON.parse(b); return J([count(x[0], y[0], z[0]), count(x[1], y[1], z[1])]); }
    }
    if (k === 'hifz') return (y.day || 0) > (x.day || 0) ? r : l;
    if (k === 'plan') return y[0] > x[0] ? r : l;
    if (k === 'last' || k === 'order' || k === 'rhythm') return b === undefined ? r : l;
    return l;
  }
  C.merge = (l, r, b) => {
    const out = {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r), ...Object.keys(b)])) {
      if (!OWN.test(k)) { if (r[k] !== undefined) out[k] = r[k]; continue; }   // kennt erst eine neuere Version der App: unverändert weitergeben
      const v = l[k] === r[k] || r[k] === b[k] ? l[k] : l[k] === b[k] ? r[k] : clash(k, l[k], r[k], b[k]);
      if (v !== undefined) out[k] = v;
    }
    // verschiedene Lesepläne: die gelesenen Verse gehören zu dem Plan, der übrig bleibt
    const id = (p) => (p ? J(JSON.parse(p).slice(0, 1)) : '');
    if (!out.plan) delete out.planBits;
    else if (l.plan && r.plan && id(l.plan) !== id(r.plan)) { const from = id(out.plan) === id(l.plan) ? l : r; if (from.planBits) out.planBits = from.planBits; else delete out.planBits; }
    // gleiche Quizliste mit zwei Nummern (jedes Gerät legt zu Beginn eine an): nur eine behalten
    const seen = {};
    for (const k of Object.keys(out).filter((x) => x.startsWith('l|')).sort()) { if (seen[out[k]]) delete out[k]; else seen[out[k]] = 1; }
    // einheitliche Form (Reihenfolge der Lesezeichen), damit zwei gleiche Stände auch gleich aussehen
    const clean = C.pack(C.unpack(out)); for (const k of Object.keys(out)) if (!OWN.test(k)) clean[k] = out[k];
    return clean;
  };

  /* ---------- Übertragen ---------- */
  const mine = () => S.state.cloud || null;
  C.on = () => !!mine();
  C.state = mine;
  const same = (x, y) => { const a = Object.keys(x), b = Object.keys(y); return a.length === b.length && a.every((k) => x[k] === y[k]); };
  async function call(path, o = {}, ms = 20000) {
    const a = o.abort || new AbortController(), t = setTimeout(() => a.abort(), ms);
    try {
      const res = await fetch(C.url + path, { method: o.method || 'GET', headers: o.headers || {}, body: o.body, signal: a.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
      return { status: res.status, ver: res.headers.get('x-version') || '', wait: !!res.headers.get('x-wait'), body: res.status === 200 ? new Uint8Array(await res.arrayBuffer()) : null };
    } finally { clearTimeout(t); }
  }
  const fail = (code) => Object.assign(new Error(code), { code });
  const draw = () => Q.bus.emit('cloud');

  /* Was sich durch das andere Gerät geändert hat, in die App übernehmen */
  const LIVE = /^\/?$|^\/(learn|bookmarks|stats|plan|learn\/(list|known|arabic))$/;
  function apply(m) {
    const before = C.pack(); if (same(before, m)) return false;
    const o = C.unpack(m);
    if (o.quizLists.length && !o.quizLists.some((l) => l.id === S.state.quizActive)) S.state.quizActive = o.quizLists[0].id;
    S.adopt(o);
    const path = (location.hash.slice(1) || '/').split('?')[0], reading = /^\/(read|juz|page)\//.test(path);
    const diff = (t) => (reading ? [...new Set([...Object.keys(before), ...Object.keys(m)])].filter((k) => k.startsWith(t) && before[k] !== m[k]).map((k) => +k.slice(2)) : [undefined]);
    for (const i of diff('b|')) Q.bus.emit('bookmarks', i);
    for (const i of diff('n|')) Q.bus.emit('notes', i);
    for (const e of ['srs', 'known', 'plan']) Q.bus.emit(e);
    if (LIVE.test(path) && Q.rerender && !document.body.classList.contains('modal-open') && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) {
      const y = window.scrollY; Promise.resolve(Q.rerender()).then(() => window.scrollTo({ top: y, behavior: 'instant' }));
    }
    return true;
  }

  async function run() {
    const code = mine().code, id = '/' + await idOf(code);
    const here = () => { if (!mine() || mine().code !== code) throw fail('off'); return mine(); };
    for (let n = 0; n < 6; n++) {
      const g = await call(id, { headers: here().ver ? { 'x-version': here().ver } : {} });
      let far = null;
      if (g.status === 200) {
        try { far = JSON.parse(await unseal(code, g.body)); } catch (e) { throw fail('bad'); }
        if (!far || far.type !== 'koran-cloud' || !far.e) throw fail('bad');
        if (far.v > 1) throw fail('new');
      } else if (g.status !== 204 && g.status !== 404) throw fail(g.status === 429 ? 'busy' : 'net');
      const c = here();
      // Antwort auf das letzte Speichern ging verloren, angekommen ist es aber: dann ist das der gemeinsame Stand
      if (far && c.sent && c.sent.ver === g.ver) c.base = c.sent.e;
      if (g.status === 404) { c.base = {}; c.ver = ''; }
      const r = far ? far.e : g.status === 404 ? {} : c.base;
      const out = C.merge(C.pack(), r, c.base);
      apply(out);
      Object.assign(c, { base: r, ver: g.status === 404 ? '' : g.ver || c.ver }); delete c.sent;
      if (g.status !== 404 && same(out, r)) { c.at = Date.now(); S.flush(true); return true; }
      const box = await seal(code, J({ type: 'koran-cloud', v: 1, e: out }));
      const c2 = here(); c2.sent = { ver: hex(await sha(box)).slice(0, 24), e: out }; S.flush(true);
      const p = await call(id, { method: 'PUT', headers: { 'x-version': c2.ver || 'new' }, body: box }, 45000);
      const c3 = here();
      if (p.status === 204) { Object.assign(c3, { base: out, ver: p.ver || c3.sent.ver, at: Date.now() }); delete c3.sent; S.flush(true); return true; }
      delete c3.sent;
      if (p.status === 413 || p.status === 507) throw fail('big');
      if (p.status === 429) throw fail('busy');
      if (p.status !== 409) throw fail('net');   // 409: ein anderes Gerät war schneller, noch einmal von vorn
    }
    throw fail('net');
  }
  let dirty = false, timer = 0;
  C.sync = () => {
    if (!mine()) return Promise.resolve(false);
    if (C.busy) return C.busy;
    clearTimeout(timer); timer = 0; dirty = false;
    C.busy = run().then((v) => { C.error = ''; return v; }, (e) => { if (e.code !== 'off') { C.error = e.code || 'net'; dirty = true; } return false; })
      .finally(() => { C.busy = null; draw(); if (dirty && !C.error) later(); });
    draw();
    return C.busy;
  };
  const later = () => { if (!timer && mine()) timer = setTimeout(() => { timer = 0; if (document.body.classList.contains('modal-open')) later(); else C.sync(); }, C.soon); };
  Q.bus.on('saved', () => { if (mine()) { dirty = true; later(); } });

  /* Solange die App offen ist: der Speicherdienst meldet sich, sobald ein anderes Gerät etwas gespeichert hat */
  let watching = false, held = null;
  async function watch() {
    if (watching) return; watching = true;
    try {
      while (mine() && !document.hidden) {
        const c = mine();
        if (C.error || !c.ver || navigator.onLine === false) { await Q.sleep(C.idle); if (mine() && !document.hidden && C.error && navigator.onLine !== false) await C.sync(); continue; }
        let g = null; const t0 = Date.now();
        held = new AbortController();
        try { g = await call('/' + await idOf(c.code) + '?wait=25', { headers: { 'x-version': c.ver }, abort: held }, 40000); } catch (e) { if (document.hidden) break; }
        if (C.busy) await C.busy;
        const open = document.body.classList.contains('modal-open');
        if (g && g.wait && mine() && mine().code === c.code && g.ver !== mine().ver && !open) { await C.sync(); await Q.sleep(500); }
        else if (!g || !g.wait) await Q.sleep(C.idle);
        else if (open || Date.now() - t0 < 1000) await Q.sleep(3000);
      }
    } finally { watching = false; held = null; }
  }
  document.addEventListener('visibilitychange', () => {
    if (!mine()) return;
    if (document.hidden) { if (held) held.abort(); if (dirty) C.sync(); } else C.sync().then(watch);
  });
  window.addEventListener('online', () => { if (mine()) C.sync().then(watch); });

  /* ---------- Ein- und Ausschalten ---------- */
  async function start(code) {
    const old = mine(); if (C.busy) await C.busy;
    S.state.cloud = { code, ver: '', base: {}, at: 0 }; C.error = '';
    const ok = await C.sync();
    if (ok) { watch(); return ''; }
    const why = C.error || 'net';
    if (old) S.state.cloud = old; else delete S.state.cloud;
    C.error = ''; S.flush(true); draw();
    return why;
  }
  C.create = () => start(C.newCode());
  /* bestehenden Code verwenden; ist dort nichts gespeichert, war es vermutlich ein Tippfehler */
  C.join = async (code) => {
    let g; try { g = await call('/' + await idOf(code)); } catch (e) { return 'net'; }
    if (g.status === 404) return 'none';
    if (g.status !== 200) return g.status === 429 ? 'busy' : 'net';
    return start(code);
  };
  C.off = () => { delete S.state.cloud; clearTimeout(timer); timer = 0; if (held) held.abort(); C.error = ''; S.flush(true); draw(); };
  C.wipe = async () => {
    if (C.busy) await C.busy;
    const c = mine(); if (!c) return false;
    try { const g = await call('/' + await idOf(c.code), { method: 'DELETE' }); if (g.status !== 204) return false; } catch (e) { return false; }
    C.off(); return true;
  };
  C.WHY = {
    net: 'Der Online-Speicher ist gerade nicht erreichbar. Bist du online?', busy: 'Gerade zu viele Anfragen. Bitte versuche es in einigen Minuten noch einmal.',
    none: 'Zu diesem Code ist nichts gespeichert. Bitte prüfe die Schreibweise.', bad: 'Die Online-Kopie konnte nicht gelesen werden.',
    new: 'Ein anderes Gerät nutzt eine neuere Version der App. Bitte aktualisiere sie hier auch.', big: 'Der Online-Speicher hat dafür keinen Platz mehr.'
  };
  C.start = () => { if (mine()) setTimeout(() => C.sync().then(watch), 1500); };
})();
