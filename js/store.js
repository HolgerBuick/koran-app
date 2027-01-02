/* Persönliche Daten: Einstellungen, Lesezeichen, Notizen, Lernfortschritt (alles lokal im Browser) */
(function () {
  'use strict';
  const Q = window.Q;
  const KEY = 'quran-app/v1';

  const DEFAULT_SETTINGS = {
    theme: 'auto',          // auto | light | dark | sepia
    arSize: 34,             // Schriftgröße Arabisch (px)
    deSize: 16,             // Schriftgröße Übersetzung (px)
    showDe: true,           // Deutsche Übersetzung zeigen
    flow: false,            // Leser: fortlaufender Text wie im gedruckten Koran
    showTr: false,          // Umschrift (Lautschrift) zeigen
    reciter: 'Alafasy_128kbps',
    hifzAuto: false,        // Hifz-Trainer: nach jedem Durchgang mehr verbergen
    hifzGap: '0',           // Hifz-Trainer: Pause nach jedem Vers (Sekunden oder 'verse')
    speed: 1,
    basmala: true,          // Basmala vor jeder Sure mitsprechen
    autoScroll: true,       // beim Hören mitscrollen
    nextSurah: true,        // nach der Sure automatisch die nächste abspielen
    repeatVerse: 1,         // jeden Vers n-mal
    wordMark: true,         // beim Hören das gesprochene Wort markieren
    wordTap: true,          // „Wort für Wort“: angetipptes Wort vorsprechen
    wake: true,             // Bildschirm beim Hören/Lernen anlassen
    storeAsked: false       // beim ersten Download wurde nach dem Speicherort gefragt
  };

  /* Wiederholungsplan: feste Abstände in Tagen, danach immer wieder alle `cycle` Tage (0 = dann ist die Karte fertig).
     Ein eigener Plan steht in state.rhythm, sonst gilt dieser. */
  const RHYTHM = { steps: [1, 3, 7, 14, 30, 60, 120], cycle: 240 };
  const NEVER = 999999;  // „fällig am Tag“ einer fertigen Karte
  const isDays = (n) => Number.isInteger(n) && n >= 1 && n <= 3650;
  const isRhythm = (r) => !!r && Array.isArray(r.steps) && r.steps.length >= 1 && r.steps.length <= 20 && r.steps.every(isDays) && (r.cycle === 0 || isDays(r.cycle));

  let mem = null; // Fallback, falls localStorage nicht erlaubt ist
  let S;

  function fresh() {
    return { v: 1, settings: { ...DEFAULT_SETTINGS }, bookmarks: [], notes: {}, last: null, srs: {}, words: {}, act: {}, quiz: { played: 0, best: 0, correct: 0, total: 0 }, quizKinds: {}, read: '', known: '', hifz: null };
  }
  /* Unpassende Einträge (beschädigter Speicher, fremde oder veränderte Sicherungsdatei) weglassen, statt daran zu scheitern */
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const isVerse = (i) => Number.isInteger(i) && i >= 0 && i < 6236;
  const keep = (o, ok) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([k, v]) => ok(v, k)));
  function clean(o) {
    if (!isObj(o)) return {};
    const c = { ...o };
    const want = (k, ok) => { if (k in c && !ok(c[k])) delete c[k]; };
    for (const k of ['settings', 'notes', 'srs', 'words', 'act', 'quiz', 'quizKinds']) want(k, isObj);
    for (const k of ['bmGroups', 'bmNames', 'plan', 'quizRun', 'cloud']) want(k, (v) => v == null || isObj(v));
    for (const k of ['bookmarks', 'quizLists', 'quizSel', 'quizModes', 'quizKnown', 'recent', 'places']) want(k, Array.isArray);
    for (const k of ['read', 'known']) want(k, (v) => typeof v === 'string');
    want('rhythm', isRhythm);
    const pair = (v) => Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]);
    if (c.bookmarks) c.bookmarks = [...new Set(c.bookmarks.filter(isVerse))];
    if (c.places) c.places = c.places.filter(isVerse);
    if (c.plan && !(Number.isFinite(c.plan.start) && c.plan.days >= 1)) delete c.plan;   // sonst stünde überall „NaN“
    if (c.quizLists) c.quizLists = c.quizLists.filter((l) => isObj(l) && Array.isArray(l.ranges));
    if (c.srs) c.srs = keep(c.srs, (v, k) => isVerse(+k) && pair(v));
    if (c.words) c.words = keep(c.words, pair);
    if (c.notes) c.notes = keep(c.notes, (v, k) => isVerse(+k) && typeof v === 'string');
    if (c.act) c.act = keep(c.act, isObj);
    if (c.quiz) c.quiz = { ...fresh().quiz, ...c.quiz };
    if ('last' in c && c.last !== null && !isVerse(c.last)) delete c.last;
    return c;
  }
  /* gespeicherten Text in die Form der App bringen; wirft, wenn er nicht lesbar ist */
  function parse(raw) {
    const o = clean(JSON.parse(raw));
    const st = { ...DEFAULT_SETTINGS, ...(o.settings || {}) };
    delete st.single;   // alte Einstellung „Nach einem Vers stoppen“ gibt es nicht mehr (dafür der Einzel-Knopf am Vers)
    return Object.assign(fresh(), o, { settings: st });
  }
  let disk = null;       // der Text, den dieses Fenster zuletzt gelesen oder geschrieben hat
  let damaged = false;   // der gespeicherte Stand war nicht lesbar
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return fresh();
      try { const st = parse(raw); disk = raw; return st; }
      catch (e) {   // nicht einfach überschreiben: eine Kopie aufheben
        damaged = true; localStorage.setItem(KEY + '.defekt', raw);
        return fresh();
      }
    } catch (e) { return mem || fresh(); }
  }
  S = load();

  /* Gelesene Verse: eine Bit-Liste für alle 6236 Verse, platzsparend als Text gespeichert (gut 1 KB) */
  const NV = 6236, NB = Math.ceil(NV / 8);
  const POP = new Uint8Array(256); for (let k = 1; k < 256; k++) POP[k] = POP[k >> 1] + (k & 1);
  const unpackBits = (str) => {
    const u = new Uint8Array(NB);
    if (typeof str === 'string' && str) { try { const b = atob(str); for (let k = 0; k < Math.min(b.length, NB); k++) u[k] = b.charCodeAt(k); } catch (e) { /* unlesbar: leer beginnen */ } }
    return u;
  };
  const packBits = (u) => { let str = ''; for (let k = 0; k < u.length; k++) str += String.fromCharCode(u[k]); return btoa(str); };
  let readBits = unpackBits(S.read);
  // Leseplan: eigene Bit-Liste der Verse, die seit dem Start des Plans gelesen wurden
  let planBits = S.plan ? unpackBits(S.plan.bits) : null;
  let knownBits = unpackBits(S.known);   // auswendig gelernte Verse
  const derive = () => { readBits = unpackBits(S.read); knownBits = unpackBits(S.known); planBits = S.plan ? unpackBits(S.plan.bits) : null; };
  const has = (u, i) => !!u && !!(u[i >> 3] & (1 << (i & 7)));

  /* Ist die App in einem zweiten Fenster offen (Browser und installierte App), hat dort vielleicht jemand
     etwas geändert. Dessen Stand wird übernommen und mit dem eigenen, noch nicht gespeicherten zusammengeführt –
     sonst würde das zuletzt speichernde Fenster die Änderungen des anderen löschen. */
  function takeOver(raw) {
    if (!raw || raw === disk) return false;
    let theirs, base;
    try { theirs = parse(raw); base = disk ? parse(disk) : fresh(); } catch (e) { return false; }
    const J = JSON.stringify, C = Q.Cloud, mine = S, next = { ...theirs };
    const changed = (a, b) => J(a) !== J(b);
    if (C && changed(mine, base)) {
      for (const k of new Set([...Object.keys(mine), ...Object.keys(base)])) if (k !== 'settings' && changed(mine[k], base[k])) next[k] = mine[k];
      const merged = C.unpack(C.merge(C.pack(mine), C.pack(theirs), C.pack(base)), mine);
      Object.assign(next, merged);
      if (!next.plan) delete next.plan;
      if (!next.rhythm) delete next.rhythm;
    }
    const st = { ...theirs.settings };
    for (const k in mine.settings) if (changed(mine.settings[k], base.settings[k])) st[k] = mine.settings[k];
    Object.assign(mine.settings, st);   // dasselbe Objekt behalten: offene Ansichten halten es fest
    for (const k of Object.keys(mine)) if (k !== 'settings' && !(k in next)) delete mine[k];
    delete next.settings;
    Object.assign(mine, next);
    disk = raw;
    derive();
    return true;
  }
  function announce() { for (const e of ['bookmarks', 'notes', 'srs', 'known', 'plan']) Q.bus.emit(e); Q.bus.emit('settings', '*'); Q.bus.emit('other-tab'); }

  let timer = null, warned = false;
  function flush(quiet) {   // quiet: eigene Buchführung des Online-Speicherns, kein neuer Lernstand
    clearTimeout(timer); timer = null;
    try {
      takeOver(localStorage.getItem(KEY));
      const raw = JSON.stringify(S);
      localStorage.setItem(KEY, raw); disk = raw;
    } catch (e) {
      mem = S;
      if (!warned && Q.toast) { warned = true; Q.toast('Speichern klappt nicht (Speicher voll oder privater Modus?). Änderungen gehen beim Schließen verloren.', { ms: 9000 }); }
    }
    if (quiet !== true) Q.bus.emit('saved');
  }
  function save() { if (!timer) timer = setTimeout(flush, 400); }
  window.addEventListener('pagehide', () => flush());
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('storage', (e) => { if (e.key === KEY && takeOver(e.newValue)) announce(); });
  // aus dem „Zurück“-Speicher des Browsers wiederhergestellt: dort kam kein Ereignis an
  window.addEventListener('pageshow', (e) => { if (e.persisted && takeOver(localStorage.getItem(KEY))) announce(); });

  Q.BM_NAMES = ['Lesezeichen', 'Zum Nachdenken', 'Bittgebete', 'Trost und Hoffnung', 'Zum Lernen', 'Zum Teilen'];

  const Store = (Q.Store = {
    get settings() { return S.settings; },
    setSetting(k, v) { S.settings[k] = v; save(); Q.bus.emit('settings', k); },
    get state() { return S; },
    flush,
    get damaged() { return damaged; },
    touch: save, // geänderten Stand bald speichern (gebündelt)

    /* ----- Lesezeichen ----- */
    isBookmarked(i) { return S.bookmarks.includes(i); },
    toggleBookmark(i) {
      const p = S.bookmarks.indexOf(i);
      if (p >= 0) { S.bookmarks.splice(p, 1); if (S.bmGroups) delete S.bmGroups[i]; } else S.bookmarks.unshift(i);
      save(); Q.bus.emit('bookmarks', i);
      return p < 0;
    },
    get bookmarks() { return S.bookmarks; },
    /* Farbe eines Lesezeichens (0–5, 0 = Standard) und eigene Namen dafür */
    bmGroup(i) { return (S.bmGroups && S.bmGroups[i]) || 0; },
    setBmGroup(i, g) {
      S.bmGroups = S.bmGroups || {};
      if (g) S.bmGroups[i] = g; else delete S.bmGroups[i];
      if (!S.bookmarks.includes(i)) S.bookmarks.unshift(i);
      save(); Q.bus.emit('bookmarks', i);
    },
    bmName(g) { return (S.bmNames && S.bmNames[g]) || Q.BM_NAMES[g]; },
    setBmName(g, name) { S.bmNames = S.bmNames || {}; if (name && name !== Q.BM_NAMES[g]) S.bmNames[g] = name; else delete S.bmNames[g]; save(); Q.bus.emit('bookmarks'); },
    /* Entfernen; das Ergebnis macht es mit einem Aufruf rückgängig */
    dropBookmark(i) {
      const p = S.bookmarks.indexOf(i), g = Store.bmGroup(i); if (p < 0) return () => {};
      S.bookmarks.splice(p, 1); if (S.bmGroups) delete S.bmGroups[i];
      save(); Q.bus.emit('bookmarks', i);
      return () => { if (S.bookmarks.includes(i)) return; S.bookmarks.splice(Math.min(p, S.bookmarks.length), 0, i); Store.setBmGroup(i, g); };
    },

    /* ----- Notizen ----- */
    getNote(i) { return S.notes[i] || ''; },
    setNote(i, text) {
      text = (text || '').trim();
      if (text) S.notes[i] = text; else delete S.notes[i];
      save(); Q.bus.emit('notes', i);
    },
    get notes() { return S.notes; },

    /* ----- Leseposition ----- */
    get last() { return S.last; },
    setLast(i) { if (S.last !== i) { S.last = i; save(); } },
    /* die zuletzt gelesenen Stellen, je Sure eine (neueste zuerst) – nur auf diesem Gerät */
    get places() { return S.places || []; },
    notePlace(i) {
      const s = Q.Data.sOf[i];
      if (S.places && S.places[0] === i) return;
      S.places = [i, ...(S.places || []).filter((x) => Q.Data.sOf[x] !== s)].slice(0, 4); save();
    },

    /* ----- Lernliste mit Wiederholungsplan (Leitner-System) ----- */
    get srs() { return S.srs; },
    inLearn(i) { return !!S.srs[i]; },
    addToLearn(idxs) {
      let n = 0; const t = Q.dayNum();
      for (const i of idxs) if (!S.srs[i]) { S.srs[i] = [0, t]; n++; }
      if (n) { save(); Q.bus.emit('srs'); }
      return n;
    },
    /* Fehler bei auswendig gelernten Versen: als Karteikarte anlegen oder heute wieder fällig machen */
    recall(idxs) {
      const t = Q.dayNum();
      for (const i of idxs) {
        const e = S.srs[i];
        if (!e) { S.srs[i] = [0, t]; continue; }
        if (e[0] >= this.topBox()) e[0] = 1;   // die festen Abstände lagen schon hinter ihr: wieder von vorn
        e[1] = Math.min(e[1], t);
      }
      save(); Q.bus.emit('srs');
    },
    removeFromLearn(idxs) {
      let n = 0;
      for (const i of idxs) if (S.srs[i]) { delete S.srs[i]; n++; }
      if (n) { save(); Q.bus.emit('srs'); }
      return n;
    },
    dueList(today = Q.dayNum()) {
      return Object.keys(S.srs).map(Number).filter((i) => S.srs[i][1] <= today).sort((a, b) => S.srs[a][1] - S.srs[b][1] || a - b);
    },
    /* ----- Wiederholungsplan ----- */
    get rhythm() { return S.rhythm || RHYTHM; },
    get rhythmDefault() { return RHYTHM; },
    /* Stufe 0 = neu, 1…n = die festen Abstände, n+1 = danach (immer wieder oder fertig) */
    topBox() { return this.rhythm.steps.length + 1; },
    boxDays(box) { const r = this.rhythm; return box <= 0 ? 0 : box <= r.steps.length ? r.steps[box - 1] : r.cycle || NEVER; },
    isDone(due) { return due >= NEVER; },
    /* gefestigt: kommt erst nach zwei Wochen oder später wieder */
    isFirm(box) { return this.boxDays(Math.min(box, this.topBox())) >= 14; },
    /* Neuer Plan (null = Standard). Wo der neue Abstand kürzer ist, rückt der Termin vor – nie nach hinten. */
    setRhythm(r) {
      if (r && isRhythm(r) && JSON.stringify(r) !== JSON.stringify(RHYTHM)) S.rhythm = { steps: r.steps.slice(), cycle: r.cycle };
      else delete S.rhythm;
      const t = Q.dayNum();
      for (const list of [S.srs, S.words || {}]) for (const k in list) {
        const e = list[k]; if (e[0] < 1) continue;
        const d = this.boxDays(Math.min(e[0], this.topBox()));
        if (d < NEVER) e[1] = Math.min(e[1], t + d);
      }
      flush(); Q.bus.emit('srs');
    },

    /* q: 0 = nochmal, 1 = schwer, 2 = gut, 3 = leicht ; lapsed = wurde in dieser Runde schon vergessen */
    nextStep(i, q, lapsed = false) {
      const top = this.topBox();
      let box = Math.min((S.srs[i] || [0])[0], top);
      if (q === 0) box = 1;
      else if (q === 1) box = Math.max(1, box);
      else box = lapsed ? 1 : Math.min(top, box + (q === 2 ? 1 : 2));
      let days = q === 0 ? 0 : this.boxDays(box);
      if (q === 1 && days < NEVER) days = Math.max(1, Math.round(days / 2));
      return { box, days };
    },
    grade(i, q, lapsed = false) {
      const { box, days } = this.nextStep(i, q, lapsed);
      const e = S.srs[i] || (S.srs[i] = [0, Q.dayNum()]);
      e[0] = box; e[1] = days >= NEVER ? NEVER : Q.dayNum() + days;
      save(); Q.bus.emit('srs');
    },
    learnStats() {
      const t = Q.dayNum(); let total = 0, due = 0, solid = 0, fresh = 0;
      for (const k in S.srs) { total++; const e = S.srs[k]; if (e[1] <= t) due++; if (this.isFirm(e[0])) solid++; if (e[0] === 0) fresh++; }
      return { total, due, solid, fresh };
    },

    /* ----- Aktivität / Serie ----- */
    bump(kind, n = 1) {
      const d = Q.dayNum();
      const a = S.act[d] || (S.act[d] = {});
      a[kind] = (a[kind] || 0) + n;
      // alte Tage aufräumen (max. 400)
      const keys = Object.keys(S.act);
      if (keys.length > 400) keys.sort((x, y) => x - y).slice(0, keys.length - 400).forEach((k) => delete S.act[k]);
      save();
    },
    today() { return S.act[Q.dayNum()] || {}; },
    streak() {
      const t = Q.dayNum(); let d = S.act[t] ? t : t - 1, n = 0;
      while (S.act[d]) { n++; d--; }
      return n;
    },
    activeDays() { return Object.keys(S.act).length; },
    totals() {
      const o = { l: 0, r: 0, q: 0, h: 0, v: 0 };
      for (const d in S.act) for (const k in S.act[d]) o[k] = (o[k] || 0) + S.act[d][k];
      return o;
    },

    /* ----- Gelesen ----- */
    isRead(i) { return has(readBits, i); },
    planHas(i) { return has(planBits, i); },
    /* soll der Leser diesen Vers noch als gelesen melden? */
    wantsRead(i) { return !has(readBits, i) || (!!planBits && !has(planBits, i)); },
    /* Vers als gelesen merken (insgesamt und im Leseplan); true, wenn er insgesamt neu dazukam */
    markRead(i) {
      if (!(i >= 0 && i < NV)) return false;
      const m = 1 << (i & 7), k = i >> 3;
      let isNew = false, plan = false;
      if (!(readBits[k] & m)) { readBits[k] |= m; S.read = packBits(readBits); isNew = true; }
      if (planBits && !(planBits[k] & m)) { planBits[k] |= m; S.plan.bits = packBits(planBits); plan = true; }
      if (isNew || plan) { save(); Q.bus.emit('read', { i, plan }); }
      return isNew;
    },
    /* Verse a..b-1 auf einmal als gelesen merken (Leseplan „abhaken“); gibt den vorigen Stand zum Rückgängigmachen zurück */
    markRange(a, b) {
      const snap = { read: S.read, plan: S.plan ? S.plan.bits : null };
      for (let i = Math.max(0, a); i < Math.min(b, NV); i++) { const m = 1 << (i & 7), k = i >> 3; readBits[k] |= m; if (planBits) planBits[k] |= m; }
      S.read = packBits(readBits);
      if (planBits) S.plan.bits = packBits(planBits);
      save(); Q.bus.emit('read', { a, b, plan: !!planBits });
      return snap;
    },
    restoreRead(snap) {
      S.read = snap.read;
      if (S.plan && snap.plan != null) S.plan.bits = snap.plan;
      derive(); save(); Q.bus.emit('read', { a: 0, b: NV, plan: !!S.plan });
    },

    /* ----- Auswendig gelernt ----- */
    get known() { return S.known || ''; },
    isKnown(i) { return has(knownBits, i); },
    setKnown(a, b, on) {
      for (let i = a; i < b; i++) { const m = 1 << (i & 7); if (on) knownBits[i >> 3] |= m; else knownBits[i >> 3] &= ~m; }
      S.known = packBits(knownBits); save(); Q.bus.emit('known');
    },
    restoreKnown(str) { S.known = str; derive(); save(); Q.bus.emit('known'); },
    knownList() { const o = []; for (let i = 0; i < NV; i++) if (has(knownBits, i)) o.push(i); return o; },
    knownCount(a = 0, b = NV) { let n = 0; for (let i = a; i < b; i++) if (has(knownBits, i)) n++; return n; },
    /* zuletzt geübter Abschnitt im Hifz-Trainer: {s, from, to, rv, rb, level, pos, blk, done, day} */
    get hifz() { return S.hifz || null; },
    setHifz(o) { S.hifz = Object.assign({ pos: 0, blk: 0, done: false }, S.hifz, o, { day: Q.dayNum() }); save(); },

    /* ----- Leseplan: den ganzen Koran in einer gewählten Zahl von Tagen lesen ----- */
    get plan() { return S.plan || null; },
    startPlan(days, from = 1) { S.plan = { start: Q.dayNum(), days, from, bits: '' }; planBits = new Uint8Array(NB); flush(); Q.bus.emit('plan'); },
    updatePlan(o) { if (!S.plan) return; Object.assign(S.plan, o); flush(); Q.bus.emit('plan'); },
    stopPlan() { delete S.plan; planBits = null; flush(); Q.bus.emit('plan'); },
    readCount(a = 0, b = NV) {
      let n = 0;
      if (a === 0 && b === NV) { for (let k = 0; k < NB; k++) n += POP[readBits[k]]; return n; }
      for (let i = a; i < b; i++) if (readBits[i >> 3] & (1 << (i & 7))) n++;
      return n;
    },

    /* ----- Arabisch verstehen: gelernte Wörter {Nummer: [Stufe, fällig am Tag]} ----- */
    get words() { return S.words || (S.words = {}); },
    learnWord(k) { if (!this.words[k]) { this.words[k] = [1, Q.dayNum() + this.boxDays(1)]; flush(); } },
    gradeWord(k, ok) {
      const w = this.words[k]; if (!w) return;
      w[0] = ok ? Math.min(this.topBox(), w[0] + 1) : 1;
      const d = this.boxDays(w[0]); w[1] = d >= NEVER ? NEVER : Q.dayNum() + d; flush();
    },
    forgetWord(k) { delete this.words[k]; flush(); },
    wordCount() { return Object.keys(this.words).length; },
    dueWords() { const t = Q.dayNum(); return Object.keys(this.words).filter((k) => this.words[k][1] <= t).sort((a, b) => this.words[a][1] - this.words[b][1]).map(Number); },

    /* ----- Quiz ----- */
    /* eine beantwortete Frage zählen (je Fragenart und je Tag) */
    recordAnswer(kind, ok) {
      const z = S.quizKinds || (S.quizKinds = {});
      const e = z[kind] || (z[kind] = [0, 0]);
      e[1]++; if (ok) e[0]++;
      this.bump('q', 1); if (ok) this.bump('c', 1);
    },
    recordQuiz(correct, total) {
      const z = S.quiz; z.played++; z.correct += correct; z.total += total;
      z.best = Math.max(z.best, Math.round((100 * correct) / Math.max(1, total)));
      save();
    },

    /* ----- Sicherung ----- */
    // der Code fürs Online-Speichern gehört nicht in die Datei: Wer ihn hat, kann den Lernstand lesen
    exportJSON() { flush(); return JSON.stringify({ app: 'koran-app', exportedAt: new Date().toISOString(), data: { ...S, cloud: undefined } }, null, 1); },
    importJSON(text) {
      const o = JSON.parse(text);
      if (!o || o.app !== 'koran-app' || !o.data) throw new Error('Keine gültige Sicherungsdatei.');
      const b = fresh(), cloud = S.cloud, data = clean(o.data); delete data.cloud;
      S = Object.assign(b, data, { settings: { ...DEFAULT_SETTINGS, ...(data.settings || {}) } });
      try { disk = localStorage.getItem(KEY); } catch (e) { /* egal */ }   // die Sicherung gilt: nichts vom alten Stand dazumischen
      if (cloud) S.cloud = { code: cloud.code, ver: '', base: {}, at: cloud.at };   // ohne gemeinsamen Stand: die Datei löscht online nichts, beides wird zusammengeführt
      derive(); flush(); Q.bus.emit('settings', '*'); Q.bus.emit('bookmarks'); Q.bus.emit('srs'); Q.bus.emit('notes'); Q.bus.emit('plan');
    },
    /* Lernstand vom Online-Speicher übernehmen (js/cloud.js meldet die Änderungen selbst) */
    adopt(o) { Object.assign(S, o); if (!S.plan) delete S.plan; if (!S.rhythm) delete S.rhythm; derive(); flush(true); },
    reset() { S = fresh(); derive(); try { disk = localStorage.getItem(KEY); } catch (e) { /* egal */ } flush(); Q.bus.emit('settings', '*'); Q.bus.emit('bookmarks'); Q.bus.emit('srs'); Q.bus.emit('notes'); Q.bus.emit('plan'); }
  });
})();
