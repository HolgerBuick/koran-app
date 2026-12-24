/* Wortzeiten: welches Wort wird wann gesprochen? Markiert beim Hören das laufende Wort und spielt einzelne Wörter vor.
   data/zeit/<Rezitator>.bin entsteht mit tools/build_timing.py (Aufbau steht dort) und wird erst bei Bedarf geladen;
   der Service Worker behält die Datei für die Nutzung ohne Internet. */
(function () {
  'use strict';
  const Q = window.Q, P = Q.Player, O = Q.Offline;
  const FALLBACK = 'Alafasy_128kbps';                                  // spricht das Wort, wenn es für den gewählten Rezitator keine Zeiten gibt
  const NONE = ['Ibrahim_Akhdar_64kbps', 'Ayman_Sowaid_64kbps'];
  const sets = {};                                                    // Rezitator -> {b, at} oder laufendes Laden
  const set = () => Q.Store.settings;

  const T = (Q.Timing = {
    NONE,
    load(rec = set().reciter) {
      if (NONE.includes(rec)) return Promise.resolve(null);
      if (sets[rec]) return Promise.resolve(sets[rec]);
      const base = location.protocol === 'file:' ? Q.SHARE_URL : '';   // Ein-Datei-Version: aus dem Netz
      const p = fetch(base + 'data/zeit/' + rec + '.bin').then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); }).then((buf) => (sets[rec] = index(new Uint8Array(buf))));
      sets[rec] = p; p.catch(() => { delete sets[rec]; });
      return p;
    },
    /* [[Wort, Anfang, Ende] …] in Millisekunden; leer, wenn (noch) nichts bekannt ist */
    verse(i, rec = set().reciter) {
      const s = sets[rec]; if (!s || !s.at) return [];
      let o = s.at[i], w = -1, e = 0; const out = [];
      const num = () => { let v = 0, k = 0, x; do { x = s.b[o++]; v |= (x & 127) << k; k += 7; } while (x > 127); return v; };
      const zz = () => { const v = num(); return v & 1 ? -(v + 1) / 2 : v / 2; };
      for (let n = num(); n > 0; n--) { w += 1 + zz(); const a = e + zz(); e = a + num(); out.push([w, a * 10, e * 10]); }
      return out;
    }
  });
  function index(b) {
    const at = new Uint32Array(6236); let o = 0;
    const skip = () => { let v = 0, k = 0, x; do { x = b[o++]; v |= (x & 127) << k; k += 7; } while (x > 127); return v; };
    for (let i = 0; i < 6236; i++) { at[i] = o; for (let n = 3 * skip(); n > 0; n--) skip(); }
    if (o !== b.length) throw new Error('Zeiten unvollständig');
    return { b, at };
  }

  /* ---------- laufendes Wort markieren ---------- */
  const marks = window.CSS && CSS.highlights && window.Highlight ? new Highlight() : null;
  if (marks) CSS.highlights.set('wort', marks);
  let shown = '', timer = 0, segs = null, segsOf = '';
  function paint(i, w) {
    const key = i + '/' + w; if (key === shown) return; shown = key;
    if (marks) marks.clear();
    document.querySelectorAll('.wt.now, .w.now').forEach((x) => x.classList.remove('now'));
    if (w < 0) return;
    document.querySelectorAll('.wbw[data-i="' + i + '"]').forEach((b) => { const x = b.querySelectorAll('.wt')[w]; if (x) x.classList.add('now'); });
    const hz = document.getElementById('h' + i), hw = hz && hz.querySelectorAll('.w')[w]; if (hw) hw.classList.add('now');   // Hifz-Trainer: jedes Wort ist dort ein eigenes Element
    const v = marks && document.getElementById('v' + i), el = v && (v.querySelector('.ar-text') || (v.classList.contains('fv') ? v : null)), n = el && el.firstChild;
    if (!n || n.nodeType !== 3) return;
    const m = [...n.data.matchAll(/[^\s\u00a0]+/g)][w]; if (!m) return;
    const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); marks.add(r);
  }
  function tick() {
    const it = P.item; if (!it || it.bsm || P.state === 'loading') { paint(-1, -1); return; }
    const rec = set().reciter, key = rec + '/' + it.i;
    if (key !== segsOf) { segs = T.verse(it.i, rec); if (segs.length) segsOf = key; }
    const t = P.el.currentTime * 1000; let w = -1;
    for (const s of segs) { if (s[1] > t + 40) break; w = t < s[2] + 400 ? s[0] : -1; }
    paint(it.i, w);
  }
  /* im Hintergrund laden; nach einem Fehler eine Minute Ruhe, sonst fragt jeder Vers aufs Neue */
  let pauseTill = 0;
  const warm = () => { if (Date.now() > pauseTill) T.load().then(null, () => { pauseTill = Date.now() + 60000; }); };
  function follow() {
    clearInterval(timer); timer = 0;
    if (!set().wordMark || !P.active) { paint(-1, -1); return; }
    if (P.state !== 'playing') { if (P.state === 'loading') paint(-1, -1); return; }   // angehalten: Markierung bleibt stehen
    warm();
    timer = setInterval(() => { if (!document.hidden) tick(); }, 50);
  }
  Q.bus.on('player', follow);
  Q.bus.on('settings', (k) => { if (k === 'wordMark' || k === 'reciter') { segsOf = ''; follow(); } });
  Q.bus.on('dl', () => { if (navigator.onLine !== false) warm(); });   // wer Suren speichert, soll das auch ohne Internet haben

  /* ---------- ein einzelnes Wort vorspielen ---------- */
  const el = new Audio(); el.preload = 'auto';
  let run = 0, src = '', url = null, watch = 0, done = null;
  const finish = () => { clearInterval(watch); watch = 0; el.pause(); const f = done; done = null; if (f) f(); };
  T.hush = () => { run++; finish(); };
  const unlock = () => { if (!src) { el.src = Q.SILENT; const p = el.play(); if (p) p.catch(() => {}); } };   // iOS: das Tippen gibt den Ton frei
  T.unlock = unlock;
  T.ready = (i) => navigator.onLine !== false || O.has(set().reciter + '/' + i) || O.has(FALLBACK + '/' + i);
  /* spielt Wort w aus Vers i; onEnd wird immer genau einmal gerufen */
  T.say = async (i, w, onEnd) => {
    T.hush(); const my = run; done = onEnd || null;
    if (P.state === 'playing' || P.state === 'loading') P.pause();
    unlock();
    O.askAccess();
    const fail = (text) => { if (my !== run) return; Q.toast(text, { ms: 4000 }); T.hush(); };
    let rec = set().reciter, seg = null;
    for (const r of [rec, FALLBACK]) {
      try { await T.load(r); } catch (e) { /* weiter mit der Ersatzstimme */ }
      if (my !== run) return;
      seg = T.verse(i, r).find((s) => s[0] === w); if (seg) { rec = r; break; }
    }
    if (!seg) { fail(navigator.onLine === false ? 'Dafür brauchst du einmal Internet.' : 'Das Wort lässt sich gerade nicht vorspielen.'); return; }
    const key = rec + '/' + i, from = Math.max(0, seg[1] / 1000 - 0.03), to = seg[2] / 1000 + 0.05;
    if (src !== key) {
      let blob = null; if (O.has(key)) { try { blob = await O.get(key); } catch (e) { /* dann aus dem Netz */ } }
      if (my !== run) return;
      if (url) { URL.revokeObjectURL(url); url = null; }
      if (blob && blob.size >= 300) url = URL.createObjectURL(blob);
      el.src = url || Q.audioUrl(rec, i); src = key;
    }
    el.playbackRate = el.defaultPlaybackRate = set().speed;
    el.muted = true;                                                  // stumm, bis die Stelle erreicht ist – auch wenn der Server kein Springen erlaubt
    const jump = () => { if (my === run) { try { el.currentTime = from; } catch (e) { /* spielt sich stumm bis dorthin vor */ } } };
    if (el.readyState >= 1) jump(); else el.addEventListener('loadedmetadata', jump, { once: true });
    const t0 = Date.now();
    el.play().catch((e) => { if (e && e.name === 'NotAllowedError') { if (my === run) T.hush(); return; }   // ohne Tippen nicht erlaubt: der Knopf bleibt
      if (e && e.name !== 'AbortError') { src = ''; fail(navigator.onLine === false ? 'Du bist offline und dieser Vers ist nicht gespeichert.' : 'Das Wort konnte nicht geladen werden.'); } });
    watch = setInterval(() => {
      if (my !== run) return;
      if (el.readyState >= 2 && !el.seeking && el.currentTime >= from - 0.02) el.muted = false;
      if (el.ended || (!el.seeking && el.currentTime >= to)) finish();
      else if (Date.now() - t0 > 20000) { src = ''; fail('Das Wort konnte nicht geladen werden.'); }
    }, 15);
  };
  Q.bus.on('player', () => { if (done && P.state === 'loading') T.hush(); });
  window.addEventListener('hashchange', T.hush);
})();
