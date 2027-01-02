/* Suche, Mehr-Menü, Lesezeichen & Notizen, Offline-Audio, Einstellungen, Über die App */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data, S = Q.Store, ui = Q.ui, O = Q.Offline;
  const V = (Q.Views = Q.Views || {});
  Q.VERSION = '1.55.1'; // bei Änderungen zusammen mit VERSION in sw.js erhöhen

  const pad3 = (n) => String(n).padStart(3, '0');
  const rangeOf = (n) => { const [a, b] = D.surahRange(n); const o = []; for (let i = a; i < b; i++) o.push(i); return o; };
  const verseHref = (i) => { const r = D.ref(i); return '#/read/' + r.s + '/' + r.a; };
  const everyName = (i) => { const r = D.ref(i); return pad3(r.s) + pad3(r.a) + '.mp3'; };
  const surahItem = (s) => h('a.item', { href: '#/read/' + s.n }, ui.rosette(s.n),
    h('div.tx', h('b', s.tr), h('small', s.de + ' · ' + s.v + ' ' + Q.plural(s.v, 'Vers', 'Verse') + ' · ' + (s.rev === 'M' ? 'mekkanisch' : 'medinensisch'))),
    h('span.arn', { lang: 'ar' }, s.ar));
  const folderName = (k) => (Q.RECITERS.some((x) => x.id === k) ? Q.reciter(k).name : 'Ordner „' + k + '“ (unbekannt)');
  const verses = (n) => n + ' ' + Q.plural(n, 'Vers', 'Verse');
  const rerender = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  const playOne = (i, ctx) => Q.Player.play([{ i }], { single: true, repeatVerse: 1, ctx });

  /* ====================================================================
     SUCHE
     ==================================================================== */
  let lastSearch = { q: '', scope: 'all', shown: 40 };

  V.search = (qs) => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Suche', sub: 'Arabisch · Deutsch · Umschrift · 2:255' }));
    const inp = h('input.field', { type: 'search', placeholder: 'Wort, Sure oder Vers (z. B. 2:255) …', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Suche', enterkeyhint: 'search' });
    inp.value = qs.get('q') != null ? qs.get('q') : lastSearch.q;
    let scope = lastSearch.scope, shown = inp.value === lastSearch.q ? lastSearch.shown : 40, token = 0;
    const out = h('div');
    const seg = ui.seg([{ v: 'all', t: 'Alles' }, { v: 'ar', t: 'Arabisch' }, { v: 'de', t: 'Deutsch' }, { v: 'tr', t: 'Umschrift' }], scope, (v) => { scope = lastSearch.scope = v; shown = lastSearch.shown = 40; run(); });
    root.append(h('div.search-box', Q.icon('search', 18), inp), h('div', { style: { height: '10px' } }), seg, h('div', { style: { height: '4px' } }), out);

    /* zuletzt gesucht (nur auf diesem Gerät): gemerkt wird, was zu einem Treffer geführt hat oder mit Enter bestätigt wurde */
    const recent = () => (Array.isArray(S.state.recent) ? S.state.recent : []);
    const remember = (t) => {
      t = String(t || '').trim(); if (!t || t.length > 60) return;
      S.state.recent = [t, ...recent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8); S.touch();
    };
    out.addEventListener('click', (e) => { if (e.target.closest('a')) remember(inp.value); });

    const hint = () => {
      const tryIt = (t) => h('button.chip', { type: 'button', onclick: () => { inp.value = t; run(); } }, t);
      const rc = recent();
      out.replaceChildren(
        ...(rc.length ? [ui.sec('Zuletzt gesucht'),
          h('div.chips', ...rc.map((t) => h('button.chip', { type: 'button', onclick: () => { inp.value = t; run(); } }, Q.icon('clock', 14), t)),
            h('button.chip.ghost-chip', { type: 'button', onclick: () => { S.state.recent = []; S.touch(); hint(); } }, Q.icon('x', 14), 'Verlauf löschen'))] : []),
        h('div.card', { style: { marginTop: '10px' } },
          h('h2', 'Was du suchen kannst'),
          h('ul.muted', { style: { margin: '8px 0 0', paddingLeft: '18px', fontSize: '14.5px', lineHeight: 1.7 } },
            h('li', 'Ein Wort auf Deutsch, z. B. „Barmherzigkeit“'),
            h('li', 'Ein arabisches Wort – Vokalzeichen sind egal'),
            h('li', 'Die Lautschrift, z. B. „rahman“'),
            h('li', 'Eine Sure beim Namen („Maryam“) oder Nummer'),
            h('li', 'Einen Vers direkt: „2:255“'))),
        ui.sec('Zum Ausprobieren'),
        h('div.chips', ['Barmherzigkeit', 'Geduld', 'Paradies', 'الرحمن', '2:255', 'Maryam', 'Josef', 'rahman'].map(tryIt)));
    };

    const render = (res, text) => {
      out.replaceChildren();
      const jump = res.jump;
      if (jump) {
        const s = D.S[jump.s - 1];
        out.appendChild(h('div.list', h('a.item.cur', { href: '#/read/' + jump.s + (jump.a ? '/' + jump.a : '') }, ui.rosette(jump.s),
          h('div.tx', h('b', jump.a ? 'Gehe zu ' + s.tr + ' ' + jump.s + ':' + jump.a : 'Gehe zu Sure ' + jump.s + ': ' + s.tr), h('small', s.de)), Q.icon('right', 18))));
      }
      if (res.surahs.length) {
        out.appendChild(ui.sec(res.surahs.length === 1 ? 'Sure' : 'Suren'));
        out.appendChild(h('div.list', res.surahs.map(surahItem)));
      }
      if (res.hits.length) {
        const cap = res.total > res.hits.length;
        out.appendChild(ui.sec(res.total + ' ' + Q.plural(res.total, 'Treffer', 'Treffer') + ' in Versen' + (cap ? ' – die ersten ' + res.hits.length + ' werden angezeigt' : '')));
        const list = h('div.list');
        const mk = (hit) => {
          const i = hit.i, r = D.ref(i), s = D.S[r.s - 1], words = D.words(i);
          const arPart = hit.f === 'ar' ? D.highlightAr(i, res.tokens) : words.slice(0, 9).join(' ') + (words.length > 9 ? ' …' : '');
          return h('a.result', { href: verseHref(i) },
            h('div.rh', h('span', s.tr + ' ' + r.s + ':' + r.a), S.isBookmarked(i) ? ui.bmIcon(i, 14) : null),
            h('p.ar-line', { lang: 'ar', dir: 'rtl' }, arPart),
            h('p.tx-line', hit.f === 'de' ? D.highlight(D.de[i], res.tokens, 'de') : D.de[i]),
            hit.f === 'tr' && D.tr ? h('p.tr-line', D.highlight(D.tr[i], res.ttr || [], 'tr')) : null);
        };
        res.hits.slice(0, shown).forEach((x) => list.appendChild(mk(x)));
        out.appendChild(list);
        if (res.hits.length > shown) out.appendChild(h('button.btn.block', { type: 'button', style: { marginTop: '12px' }, onclick: () => { shown = lastSearch.shown = shown + 40; render(res, text); } }, 'Mehr anzeigen (' + (res.hits.length - shown) + ' weitere)'));
      } else if (!jump && !res.surahs.length) {
        out.appendChild(ui.empty('Nichts gefunden für „' + text.trim() + '“. Probiere ein kürzeres Wort oder einen anderen Suchbereich.', 'search'));
      }
    };

    const run = async () => {
      const text = inp.value; lastSearch.q = text; const my = ++token;
      if (!text.trim()) { hint(); return; }
      if ((scope === 'all' || scope === 'tr') && !/[؀-ۿ]/.test(text) && !D.tr) {
        try { await D.loadTr(); } catch (e) { if (scope === 'tr') Q.toast('Umschrift konnte nicht geladen werden.'); }
        if (my !== token) return;
      }
      if ((scope === 'all' || scope === 'ar') && /[؀-ۿ]/.test(text) && !D.simple) {
        try { await D.loadSimple(); } catch (e) { /* dann nur die Koran-Schreibweise durchsuchen */ }
        if (my !== token) return;
      }
      render(D.search(text, scope), text);
    };
    const runLater = Q.debounce(() => { shown = lastSearch.shown = 40; run(); }, 220);
    inp.addEventListener('input', runLater);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { remember(inp.value); inp.blur(); } });
    run();
    return {
      el: root, title: 'Suche – Koran',
      mounted() { if (!inp.value && window.matchMedia && matchMedia('(hover: hover)').matches) inp.focus(); },
      destroy() { token++; }
    };
  };

  /* ====================================================================
     MEHR
     ==================================================================== */
  V.more = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Mehr' }));
    const body = h('div.stack');
    root.appendChild(body);
    const draw = () => {
      const t = S.totals(), st = S.learnStats();
      body.replaceChildren();
      const rd = S.readCount();
      body.appendChild(h('a.card', { href: '#/stats', style: { display: 'block' } },
        h('div.row.between', h('h2', 'Deine Statistik'), Q.icon('right', 20)),
        h('div.stat-row',
          h('div.stat', h('b', rd ? Math.max(1, Math.round((100 * rd) / 6236)) + ' %' : '0 %'), h('small', 'gelesen')),
          h('div.stat', h('b', Math.round((t.l || 0) / 60)), h('small', 'Minuten gehört')),
          h('div.stat', h('b', st.solid), h('small', 'Verse gefestigt')))));
      if (Q.canInstall()) body.appendChild(h('div.card.row', h('div.grow', h('b', 'Als App installieren'), h('p.muted', { style: { fontSize: '14px' } }, 'Startet wie eine normale App und funktioniert offline.')), h('button.btn.primary', { type: 'button', onclick: () => Q.install() }, Q.icon('download', 18), 'Installieren')));
      else if (Q.isIOS() && !Q.isStandalone()) body.appendChild(h('div.notice', Q.icon('info', 16), ' iPhone/iPad: Teilen-Symbol antippen → „Zum Home-Bildschirm“. Dann läuft die App wie eine normale App – auch ohne Internet.'));
      body.appendChild(h('div.card.row',
        h('div.grow', h('b', 'App teilen'), h('p.muted', { style: { fontSize: '14px' } }, 'Link und QR-Code für Familie und Freunde.')),
        h('button.btn.primary', { type: 'button', onclick: () => Q.share() }, Q.icon('share', 18), 'Teilen'),
        h('button.icon-btn', { type: 'button', 'aria-label': 'QR-Code und Link anzeigen', onclick: () => Q.share({ sheet: true }) }, Q.icon('qr', 22))));
      const nB = S.state.bookmarks.length, nN = Object.keys(S.notes).length;
      const stored = O.totalBytes();
      const item = (href, icon, title, sub) => h('a', { href }, Q.icon(icon, 22), h('div', title, sub ? h('small', sub) : null));
      const planSub = () => { const x = Q.Plan.info(); return !x ? 'Den ganzen Koran in deinem Tempo lesen' : x.complete ? 'Geschafft!' : (x.over ? 'Zeitraum vorbei' : 'Tag ' + x.d + ' von ' + x.days) + ' · ' + x.done + ' von ' + x.total + ' Seiten'; };
      body.appendChild(h('div.card', h('div.menu-list',
        item('#/plan', 'calendar', 'Leseplan', planSub()),
        item('#/bookmarks', 'bookmark', 'Lesezeichen & Notizen', nB + ' ' + Q.plural(nB, 'Lesezeichen', 'Lesezeichen') + ' · ' + nN + ' ' + Q.plural(nN, 'Notiz', 'Notizen')),
        item('#/offline', 'cloud', 'Offline-Audio', (Q.Offline.mode === 'dir' ? 'Ordner „' + Q.Offline.dirName + '“' + (stored ? ' · ' : '') : '') + (stored ? Q.fmtBytes(stored) + ' gespeichert' : (Q.Offline.mode === 'dir' ? '' : 'Rezitationen für unterwegs speichern'))),
        item('#/online', 'refresh', 'Lernstand online speichern', Q.Cloud.on() ? 'Eingeschaltet' : 'Derselbe Stand auf Handy und Tablet'),
        item('#/settings', 'sliders', 'Einstellungen', 'Darstellung, Wiedergabe, Sicherung'),
        item('#/about', 'info', 'Über die App & Quellen', 'Version ' + Q.VERSION))));
      body.appendChild(h('p.muted.keys-hint', { style: { textAlign: 'center', fontSize: '13px', marginTop: '6px' } }, 'Tastenkürzel: Leertaste = Pause · ← → = Vers wechseln · / = Suche'));
    };
    draw();
    const offs = [Q.bus.on('install', draw), Q.bus.on('bookmarks', draw), Q.bus.on('notes', draw), Q.bus.on('srs', draw), Q.bus.on('offline', draw)];
    return { el: root, title: 'Mehr – Koran', destroy: () => offs.forEach((f) => f()) };
  };

  /* ====================================================================
     LESEZEICHEN & NOTIZEN
     ==================================================================== */
  const bmView = { tab: 'bm', group: -1, sorted: false };   // bleibt, wenn man aus dem Leser zurückkommt
  V.bookmarks = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Lesezeichen & Notizen', back: '/more' }));
    let { tab, group, sorted } = bmView;
    const list = h('div');
    const seg = ui.seg([{ v: 'bm', t: 'Lesezeichen' }, { v: 'notes', t: 'Notizen' }], tab, (v) => { tab = v; draw(); });
    // Durchsuchen: Notiztext, Übersetzung, Surenname und Versangabe (z. B. „2:255“)
    let q = '';
    const qIn = h('input.field', { type: 'search', placeholder: 'Durchsuchen …', 'aria-label': 'Lesezeichen und Notizen durchsuchen', autocomplete: 'off' });
    qIn.addEventListener('input', Q.debounce(() => { q = qIn.value.trim(); draw(); }, 150));
    const fold = (t) => D.foldDe(String(t || ''));
    const hit = (i) => {
      if (!q) return true;
      const r = D.ref(i), s = D.S[r.s - 1], f = fold(q);
      return [S.getNote(i), D.de[i], s.tr, s.de, r.s + ':' + r.a].some((t) => fold(t).includes(f));
    };
    root.append(seg, h('div', { style: { height: '8px' } }), qIn, h('div', { style: { height: '8px' } }), list);

    const rename = (g) => {
      const inp = h('input.field', { type: 'text', value: S.bmName(g), maxlength: 30, 'aria-label': 'Name für diese Farbe' });
      const ok = () => { S.setBmName(g, inp.value.trim()); sh.close(); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
      const sh = Q.sheet({ title: 'Farbe umbenennen', cls: 'small', body: [inp],
        footer: [h('button.btn.ghost', { type: 'button', onclick: () => sh.close() }, 'Abbrechen'), h('button.btn.primary', { type: 'button', onclick: ok }, 'Speichern')] });
      setTimeout(() => { inp.focus(); inp.select(); }, 100);
    };
    const row = (i) => {
      const words = D.words(i), note = S.getNote(i);
      const bmBtn = h('button.icon-btn', { type: 'button', 'aria-label': 'Lesezeichen entfernen', title: 'Lesezeichen entfernen', onclick: () => ui.bmTap(i) }, ui.bmIcon(i));
      return h('div.result',
        h('div.rh', h('a', { href: verseHref(i), style: { flex: 1 } }, D.label(i)),
          Q.iconBtn('play', 'Vers anhören', () => playOne(i, 'bm')),
          Q.iconBtn('edit', note ? 'Notiz bearbeiten' : 'Notiz hinzufügen', () => ui.noteSheet(i)),
          tab === 'bm' ? bmBtn : null),
        h('a', { href: verseHref(i), style: { display: 'block' } },
          h('p.ar-line', { lang: 'ar', dir: 'rtl' }, words.slice(0, 12).join(' ') + (words.length > 12 ? ' …' : '')),
          h('p.tx-line', D.shortText(i, 170))),
        note ? h('div.notice', { style: { marginTop: '6px', whiteSpace: 'pre-wrap' } }, note) : null,
        tab === 'bm' ? h('button.bm-tag', { type: 'button', 'aria-label': 'Farbe ändern, jetzt: ' + S.bmName(S.bmGroup(i)), onclick: () => ui.bmSheet(i) }, h('i.bm-dot', { style: { background: 'var(--bm' + S.bmGroup(i) + ')' } }), S.bmName(S.bmGroup(i))) : null);
    };
    const draw = () => {
      Object.assign(bmView, { tab, group, sorted });
      list.replaceChildren();
      if (tab === 'bm') {
        const arr = S.state.bookmarks;
        if (!arr.length) { list.appendChild(ui.empty('Noch keine Lesezeichen. Tippe im Leser auf das Lesezeichen-Symbol neben einem Vers.', 'bookmark')); return; }
        const count = Q.BM_NAMES.map((_, g) => arr.filter((i) => S.bmGroup(i) === g).length);
        if (group >= 0 && !count[group]) group = -1;
        if (count.filter(Boolean).length > 1 || group >= 0) list.appendChild(h('div.chips.bm-filter',
          h('button.chip' + (group < 0 ? '.on' : ''), { type: 'button', 'aria-pressed': group < 0, onclick: () => { group = -1; draw(); } }, 'Alle ' + arr.length),
          count.map((c, g) => (c ? h('button.chip' + (group === g ? '.on' : ''), { type: 'button', 'aria-pressed': group === g, onclick: () => { group = g; draw(); } }, h('i.bm-dot', { style: { background: 'var(--bm' + g + ')' } }), S.bmName(g) + ' ' + c) : null))));
        let shown = arr.filter((i) => hit(i) && (group < 0 || S.bmGroup(i) === group));
        if (sorted) shown = shown.slice().sort((x, y) => x - y);
        if (shown.length) list.appendChild(h('div.row.gap-s.bm-tools',
          h('button.btn.small', { type: 'button', onclick: () => Q.Player.play(shown.map((i) => ({ i })), { repeatVerse: 1, repeatRange: 1, ctx: 'bm' }) }, Q.icon('play', 16), shown.length > 1 ? 'Alle anhören' : 'Anhören'),
          h('button.btn.small', { type: 'button', onclick: () => { sorted = !sorted; draw(); } }, sorted ? 'Reihenfolge: Koran' : 'Reihenfolge: Neueste'),
          group >= 0 ? h('button.btn.small', { type: 'button', onclick: () => rename(group) }, Q.icon('edit', 16), 'Umbenennen') : null));
        list.appendChild(shown.length ? h('div.list', shown.map(row)) : ui.empty('Nichts gefunden für „' + q + '“.', 'search'));
      } else {
        const keys = Object.keys(S.notes).map(Number).sort((a, b) => a - b);
        if (!keys.length) { list.appendChild(ui.empty('Noch keine Notizen. Öffne im Leser das Menü eines Verses und wähle „Notiz hinzufügen“.', 'edit')); return; }
        const shown = keys.filter(hit);
        list.appendChild(shown.length ? h('div.list', shown.map(row)) : ui.empty('Nichts gefunden für „' + q + '“.', 'search'));
      }
    };
    draw();
    const offs = [Q.bus.on('bookmarks', draw), Q.bus.on('notes', draw)];
    return { el: root, title: 'Lesezeichen – Koran', destroy: () => { offs.forEach((f) => f()); if (Q.Player.opts.ctx === 'bm') Q.Player.stop(); } };
  };

  /* ====================================================================
     OFFLINE-AUDIO
     ==================================================================== */
  /* Der Download läuft unabhängig von der Ansicht weiter */
  const DL = { running: false, ctrl: null, folder: '', cur: 0, curDone: 0, curTotal: 0, doneSurahs: 0, totalSurahs: 0, label: '' };
  let dlEmit = null;
  const emitDl = () => { if (!dlEmit) dlEmit = setTimeout(() => { dlEmit = null; Q.bus.emit('dl'); }, 150); };

  /* Unterbrochener Download: wird gemerkt und auf der Seite „Offline-Audio“ zum Fortsetzen angeboten */
  const PKEY = 'koran-dl-pending';
  const savePending = (o) => { try { localStorage.setItem(PKEY, JSON.stringify(o)); } catch (e) { /* egal */ } };
  const clearPending = () => { try { localStorage.removeItem(PKEY); } catch (e) { /* egal */ } };
  const getPending = () => { try { return JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch (e) { return null; } };

  /* Speicherort wählen: Browser oder eigener Ordner (z. B. SD-Karte).
     Wird beim allerersten Download einmal gezeigt und auf der Seite über „Ändern“. Liefert 'db', 'dir' oder null. */
  const foundText = (counts) => {
    const ks = Object.keys(counts).filter((k) => counts[k] > 0);
    if (!ks.length) return 'noch keine Aufnahmen darin.';
    return ks.map((k) => folderName(k) + ': ' + verses(counts[k])).join(' · ');
  };
  const reportScan = (r) => {
    if (!r.total) Q.toast('Im Ordner „' + O.dirName + '“ sind noch keine Aufnahmen. Neue Downloads werden dort gespeichert.', { ms: 6000 });
    else Q.toast('Gefunden: ' + foundText(r.counts) + (r.switched ? '. Rezitator auf „' + Q.reciter(r.switched).name + '“ umgestellt.' : '.'), { ms: 8000 });
  };
  const pickDir = async () => {   // nur direkt nach einem Tippen aufrufen
    try { Q.toast('Ordner wird eingelesen …', { ms: 2000 }); reportScan(await O.chooseDir()); S.setSetting('storeAsked', true); return true; }
    catch (e) { if (!e || e.name !== 'AbortError') Q.toast('Dieser Ordner lässt sich nicht verwenden. Lege auf der SD-Karte einen neuen Ordner an (z. B. „Koran“) und wähle genau diesen.', { ms: 7000 }); return false; }
  };
  const placeSheet = ({ first = false } = {}) => new Promise((resolve) => {
    let chosen = false;
    const dirMode = O.mode === 'dir', can = O.dirSupported;
    const opt = (v, on, icon, title, text) => h('button.place-opt' + (on ? '.on' : ''), { type: 'button', role: 'radio', 'aria-checked': on ? 'true' : 'false', disabled: v === 'dir' && !can,
      onclick: async () => {
        chosen = true;
        const picking = v === 'dir' && !(O.mode === 'dir' && !first) ? pickDir() : null;   // Ordner-Auswahl sofort, solange das Tippen „frisch“ ist
        sh.close();
        if (v === 'db') { S.setSetting('storeAsked', true); if (O.mode === 'dir') { await O.useBrowser(); Q.toast('Aufnahmen werden jetzt im Browser gespeichert.'); } resolve('db'); }
        else resolve(!picking || (await picking) ? 'dir' : null);
      } },
      h('span.radio'), h('span.tx', h('b', Q.icon(icon, 18), ' ', title), h('small', text)));
    const status = dirMode && !first ? h('div.place-status',
      h('p', { style: { fontSize: '14px', margin: 0 } }, 'Ordner „' + O.dirName + '“: ' + (O.needsPermission ? 'Zugriff muss noch erlaubt werden.' : foundText(O.reciterCounts()))),
      h('div.row.gap-s', { style: { flexWrap: 'wrap', marginTop: '10px' } },
        O.needsPermission ? null : h('button.btn.small', { type: 'button', onclick: async () => { sh.close(); Q.toast('Ordner wird eingelesen …', { ms: 1500 }); reportScan(await O.rescan()); } }, 'Neu einlesen'),
        h('button.btn.small', { type: 'button', onclick: async () => { sh.close(); await pickDir(); } }, 'Anderen Ordner wählen'))) : null;
    const howto = can ? h('details.howto', { open: !dirMode },
      h('summary', 'So wählst du die SD-Karte'),
      h('ol',
        h('li', 'Auf „Eigener Ordner / SD-Karte“ tippen.'),
        h('li', 'Oben links auf ', h('b', '☰'), ' tippen und die ', h('b', 'SD-Karte'), ' wählen.'),
        h('li', h('b', '„Neuer Ordner“'), ' antippen, z. B. ', h('b', '„Koran“'), ' nennen und hineingehen. Hast du schon Aufnahmen, gehe in ihren Ordner.'),
        h('li', h('b', '„Diesen Ordner verwenden“'), ' und ', h('b', '„Zulassen“'), ' antippen – fertig.'))) : null;
    const sh = Q.sheet({
      title: 'Wo sollen die Aufnahmen gespeichert werden?',
      body: [h('div.place-opts', { role: 'radiogroup', 'aria-label': 'Speicherort' },
        opt('db', !first && !dirMode, 'cloud', 'Im Browser', 'Einfach, nichts einzustellen. Gut für einzelne Suren.'),
        opt('dir', !first && dirMode, 'folder', 'Eigener Ordner / SD-Karte', can ? 'Für viele Suren oder den ganzen Koran. Die MP3-Dateien bleiben erhalten, auch wenn du die App neu installierst.'
          : 'Geht nur in der installierten App mit Chrome oder Edge (Android oder Computer).')),
        status, howto,
        h('p.muted', { style: { fontSize: '13px', margin: '12px 0 0' } }, first ? 'Du kannst das später jederzeit unter „Mehr → Offline-Audio“ ändern.' : 'Schon gespeicherte Aufnahmen bleiben, wo sie sind.')],
      onClose: () => { if (!chosen) resolve(null); }
    });
  });

  let runId = 0;
  /* Abbrechen: hängt doch einmal etwas, wird der Download nach 5 s trotzdem beendet */
  const abortDl = () => {
    if (!DL.ctrl) return;
    const my = DL.run; DL.ctrl.abort();
    setTimeout(() => { if (DL.running && DL.run === my) { Object.assign(DL, { running: false, ctrl: null, cur: 0, run: 0 }); Q.bus.emit('dl'); Q.bus.emit('offline'); } }, 5000);
  };
  async function runDownloads(folder, surahs, label) {
    if (DL.running) {
      // Läuft schon einer mit demselben Rezitator: einfach hinten anhängen statt abzulehnen
      if (DL.folder === folder && DL.queue) {
        const add = surahs.filter((n) => !DL.queue.includes(n) && O.surahMissing(folder, n) > 0);
        if (!add.length) { Q.toast(DL.queue.some((n) => surahs.includes(n)) ? 'Wird schon geladen.' : label + ' ist schon vollständig gespeichert.'); return; }
        DL.queue.push(...add); DL.totalSurahs = DL.queue.length; DL.label = DL.label.startsWith('Mehrere') ? DL.label : 'Mehrere Downloads';
        savePending({ folder, surahs: DL.queue.slice(), label: DL.label }); emitDl();
        Q.toast(label + ' wird danach geladen.'); return;
      }
      Q.toast('Gerade läuft ein Download für einen anderen Rezitator.', { action: { label: 'Abbrechen', fn: abortDl }, ms: 6000 }); return;
    }
    if (O.dirSupported && O.mode !== 'dir' && !S.settings.storeAsked) {
      const where = await placeSheet({ first: true });
      if (!where) return;
      if (where === 'dir' && S.settings.reciter !== folder) S.setSetting('reciter', folder);   // das Einlesen kann ihn umgestellt haben
    }
    if (O.needsPermission && !(await O.askAccess())) { Q.toast('Bitte tippe oben auf „Zugriff erlauben“, damit die App deinen Ordner wieder benutzen darf.', { ms: 6000 }); return; }
    if (!O.writable) { Q.toast('Der Browser erlaubt hier kein Speichern (privater Modus?).', { ms: 5000 }); return; }
    if (DL.running) return runDownloads(folder, surahs, label);   // während des Wartens wurde einer gestartet
    const my = ++runId;
    Object.assign(DL, { running: true, run: my, ctrl: new AbortController(), folder, cur: 0, curDone: 0, curTotal: 0, doneSurahs: 0, totalSurahs: surahs.length, label, queue: null });
    emitDl();
    // Erst fertig einlesen (eigener Ordner), sonst würden vorhandene Dateien als fehlend gelten
    if (O.scanning) { Q.toast('Ordner wird eingelesen …', { ms: 2500 }); await O.whenScanned(); }
    // Schon vollständige Suren überspringen – es wird nie etwas doppelt geladen
    const needBsm = S.settings.basmala && !O.has(folder + '/0');
    const queue = surahs.filter((n) => O.surahMissing(folder, n) > 0);
    if (needBsm && !queue.length && surahs.some((n) => n !== 1 && n !== 9)) queue.push(1);   // nur die Basmala fehlt
    if (DL.run !== my) return;
    if (!queue.length) { Object.assign(DL, { running: false, ctrl: null, run: 0 }); emitDl(); Q.toast(label + ' ist schon vollständig gespeichert.'); clearPending(); return; }
    Object.assign(DL, { queue, totalSurahs: queue.length });
    savePending({ folder, surahs: queue.slice(), label });
    O.persist();
    let failed = 0, blocked = false, offline = false, aborted = false, portal = false, store = null;
    emitDl();
    for (const n of queue) {   // queue kann während des Ladens wachsen (weitere Suren angetippt)
      if (DL.run !== my) return;   // nach „Abbrechen“ zwangsweise beendet
      if (DL.ctrl.signal.aborted) { aborted = true; break; }
      DL.cur = n; DL.curDone = 0; DL.curTotal = D.S[n - 1].v; emitDl();
      let res;
      // Die Basmala (Al-Fatiha 1:1) wird vor den meisten Suren mitgespielt – deshalb mit speichern
      const idxs = rangeOf(n); if (n !== 1 && n !== 9 && S.settings.basmala) idxs.unshift(0);
      try { res = await O.download(folder, idxs, { signal: DL.ctrl.signal, onProgress: (p) => { DL.curDone = p.done; DL.curTotal = p.total; emitDl(); } }); }
      catch (e) { Q.toast('Download fehlgeschlagen: ' + (e && e.message ? e.message : e), { ms: 5000 }); failed++; break; }
      if (DL.run !== my) return;
      if (res.aborted) { aborted = true; break; }
      failed += res.failed;
      if (res.blocked) { blocked = true; break; }
      if (res.error && res.error.code === 'store') { store = res.error; break; }
      if (res.error && res.error.code === 'offline') { offline = true; break; }
      if (res.error && res.error.code === 'portal') { portal = true; break; }
      DL.doneSurahs++;
    }
    const finished = DL.doneSurahs, total = queue.length;
    if (aborted || (!offline && !blocked && !failed && !portal && !store)) clearPending();   // sonst bleibt „Weiter laden“ angeboten
    else savePending({ folder, surahs: queue.slice(), label: DL.label });
    Object.assign(DL, { running: false, ctrl: null, cur: 0, run: 0, queue: null });
    Q.bus.emit('dl'); Q.bus.emit('offline');
    if (store) Q.toast('Speichern klappt gerade nicht (' + store.message + '). ' + (O.mode === 'dir' ? 'Tippe bei Speicherort auf „Ändern“ und wähle den Ordner neu.' : 'Ist der Speicher voll?'), { ms: 9000 });
    else if (portal) Q.toast('Statt der Aufnahmen kommt eine Webseite zurück – meist muss man sich im WLAN (Hotel, Flughafen) erst im Browser anmelden. Danach unter „Offline-Audio“ auf „Weiter laden“ tippen.', { ms: 9000 });
    else if (blocked) Q.toast('Speichern nicht möglich – siehe Hinweis auf der Seite.', { ms: 7000 });
    else if (offline) Q.toast('Keine Internetverbindung – Download angehalten. Unter „Offline-Audio“ geht es mit „Weiter laden“ weiter.', { ms: 6000 });
    else if (aborted) Q.toast('Download abgebrochen. Bereits geladene Verse bleiben gespeichert.');
    else if (failed) Q.toast(finished + ' von ' + total + ' Suren fertig, ' + failed + ' Verse nicht geladen (schwaches Netz?). Mit „Weiter laden“ werden nur die fehlenden geholt.', { ms: 7000 });
    else Q.toast(label + ' ist jetzt offline verfügbar.');
  }

  V.offline = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Offline-Audio', sub: 'Aufnahmen zum Anhören ohne Internet', back: '/more' }));
    const top = h('div'), rows = h('div'), lower = h('div');
    root.append(top, rows, lower);
    let filter = '';
    const folder = () => S.settings.reciter;
    const amma = []; for (let n = 78; n <= 114; n++) amma.push(n);
    const allS = []; for (let n = 1; n <= 114; n++) allS.push(n);

    /* Nur bei echten Problemen ein Hinweis zur App selbst (sonst steht das unter Einstellungen) */
    const appWarn = () => {
      if (location.protocol === 'file:') return h('div.notice', Q.icon('info', 16), ' Ein-Datei-Version: Die Aufnahmen werden online abgespielt. Zum Speichern die App über ihre Internetadresse öffnen.');
      if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return h('div.notice.warn', Q.icon('info', 16), ' Offline-Betrieb braucht eine Internetadresse (https://…), z. B. über GitHub Pages.');
      return null;
    };

    /* ---- Oben: eine Karte mit allem Wichtigen ---- */
    let topSig = '', topRefs = null;
    const progFrac = () => (DL.totalSurahs ? (DL.doneSurahs + (DL.curTotal ? DL.curDone / DL.curTotal : 0)) / DL.totalSurahs : 0);
    const progText = () => (DL.cur ? D.S[DL.cur - 1].tr + ': ' + DL.curDone + ' / ' + DL.curTotal + ' Verse' : 'Starte …');
    const haveText = (have, mine) => (O.needsPermission ? 'Ordner noch nicht freigegeben – gespeicherte Verse werden danach angezeigt'
      : O.scanning ? 'Ordner wird eingelesen … bisher ' + have + ' Verse gefunden' : have + ' von 6236 Versen gespeichert' + (mine ? ' · ' + Q.fmtBytes(mine) : ''));
    const stageText = () => 'Wird in den Ordner kopiert: noch ' + O.stagedCount + ' ' + Q.plural(O.stagedCount, 'Vers', 'Verse') + '. Anhören geht schon jetzt.';
    /* Während eines Downloads ändern sich nur Zahlen und Balken – die Knöpfe bleiben stehen, damit Antippen sicher ankommt */
    const drawTop = () => {
      const f = folder();
      let have = 0; for (let n = 1; n <= 114; n++) have += O.surahCount(f, n);
      const mine = O.totalBytes(f);
      const pend = getPending();
      const sig = JSON.stringify([f, DL.running, DL.label, O.mode, O.dirName, O.needsPermission, O.scanning, DL.running ? null : pend, O.blocked, DL.running ? 0 : have, DL.running ? 0 : mine, O.dirSupported, O.mode === 'dir' && O.stagedCount > 0, !!O.moveError]);
      if (sig === topSig && topRefs) {
        topRefs.have.textContent = haveText(have, mine);
        topRefs.haveBar.firstChild.style.width = Math.round((have / 6236) * 100) + '%';
        if (topRefs.stage) topRefs.stage.textContent = stageText();
        if (topRefs.count) { topRefs.count.textContent = DL.doneSurahs + ' / ' + DL.totalSurahs + ' Suren'; topRefs.pbar.firstChild.style.width = Math.round(progFrac() * 100) + '%'; topRefs.ptext.textContent = progText(); }
        return;
      }
      topSig = sig; topRefs = {};
      // Schätzung nur für die noch fehlenden Verse
      const est = (list) => list.reduce((a, n) => a + O.estimateBytes(f, n) * O.surahMissing(f, n) / D.S[n - 1].v, 0);
      const missing = (list) => list.reduce((a, n) => a + O.surahMissing(f, n), 0);
      const busy = DL.running, dirMode = O.mode === 'dir';
      const sel = ui.reciterSelect(f, (v) => { S.setSetting('reciter', v); });

      const place = h('div.place-line',
        Q.icon(dirMode ? 'folder' : 'cloud', 18),
        h('span.grow', 'Speicherort: ', h('b', dirMode ? 'Ordner „' + O.dirName + '“' : 'im Browser')),
        O.dirSupported || dirMode ? h('button.btn.small', { type: 'button', 'aria-label': 'Speicherort ändern', onclick: () => placeSheet() }, 'Ändern') : null);
      const perm = O.needsPermission ? h('div.notice.warn', { style: { marginTop: '12px' } }, Q.icon('info', 16), ' Nach einem Neustart fragt das Handy noch einmal, ob die App den Ordner „' + O.dirName + '“ benutzen darf.',
        h('button.btn.small.primary', { type: 'button', style: { marginTop: '8px' }, onclick: async () => { Q.toast(await O.grantDir() ? 'Zugriff erlaubt.' : 'Zugriff nicht erlaubt.'); } }, Q.icon('check', 16), 'Zugriff erlauben')) : null;
      // Zwischenlager: Verse sind schon gespeichert, werden aber noch auf die SD-Karte kopiert
      let stage = null;
      if (dirMode && O.stagedCount > 0) {
        stage = O.moveError
          ? h('div.notice.warn', { style: { marginTop: '12px' } }, Q.icon('info', 16), ' ' + O.stagedCount + ' Verse sind im Browser gespeichert und abspielbar, aber das Kopieren in den Ordner „' + O.dirName + '“ klappt gerade nicht (' + (O.moveError.message || 'Fehler') + ').',
            h('div.row.gap-s', { style: { marginTop: '8px', flexWrap: 'wrap' } },
              h('button.btn.small.primary', { type: 'button', onclick: () => { O.retryMove(); topSig = ''; drawTop(); } }, Q.icon('refresh', 16), 'Nochmal versuchen'),
              h('button.btn.small', { type: 'button', onclick: () => placeSheet() }, 'Anderen Ordner wählen')))
          : h('p.muted', { style: { fontSize: '13px', margin: '10px 0 0' } }, topRefs.stage = h('span', stageText()));
      }
      let prog = null;
      if (busy) {
        topRefs.count = h('small.muted', DL.doneSurahs + ' / ' + DL.totalSurahs + ' Suren'); topRefs.pbar = ui.bar(progFrac()); topRefs.ptext = h('small.muted', progText());
        prog = h('div', { style: { marginTop: '14px' } }, h('div.row.between', h('b', DL.label), topRefs.count), topRefs.pbar,
          h('div.row.between', { style: { marginTop: '8px' } }, topRefs.ptext, h('button.btn.small', { type: 'button', onclick: abortDl }, Q.icon('x', 16), 'Abbrechen')));
      }
      const resume = (() => {   // unterbrochener Download?
        const p = pend;
        if (busy || !p) return null;
        const left = p.surahs.reduce((a, n) => a + O.surahMissing(p.folder, n), 0);
        if (!left) { if (!O.scanning && !O.needsPermission) clearPending(); return null; }
        return h('div.notice', { style: { marginTop: '12px' } }, Q.icon('info', 16), ' Noch nicht fertig: ' + p.label + (p.folder !== f ? ' (' + Q.reciter(p.folder).name + ')' : '') + ' – ' + left + ' ' + Q.plural(left, 'Vers fehlt', 'Verse fehlen') + '.',
          h('div.row.gap-s', { style: { marginTop: '8px' } },
            h('button.btn.small.primary', { type: 'button', onclick: () => runDownloads(p.folder, p.surahs, p.label) }, Q.icon('download', 16), 'Weiter laden'),
            h('button.btn.small', { type: 'button', onclick: () => { clearPending(); topSig = ''; drawTop(); } }, 'Verwerfen')));
      })();
      const blockedNote = O.blocked ? h('div.notice.warn', { style: { marginTop: '12px' } }, Q.icon('info', 16),
        ' Die Aufnahmen ließen sich nicht direkt von everyayah.com speichern (Sperre des Servers oder des Netzwerks). Anhören online geht weiterhin; selbst heruntergeladene Dateien kannst du unter „Weitere Möglichkeiten“ importieren.') : null;
      const bigBtn = (primary, label, list, onclick) => {
        const m = missing(list);
        return h('button.btn.grow.dl-big' + (primary ? '.primary' : ''), { type: 'button', onclick, disabled: !m },
          m ? Q.icon('download', 18) : Q.icon('check', 18), h('span', h('span', label), h('small', m ? 'laden · ca. ' + Q.fmtBytes(est(list)) : 'gespeichert')));
      };
      top.replaceChildren(h('div.stack', appWarn(),
        h('div.card',
          h('label', { style: { fontWeight: 600, fontSize: '14px' } }, 'Rezitator'), sel,
          h('p', { style: { fontSize: '14px', margin: '12px 0 6px', fontWeight: 600 } }, topRefs.have = h('span', haveText(have, mine))),
          topRefs.haveBar = ui.bar(have / 6236),
          place, perm, stage, prog, resume, blockedNote,
          busy ? null : h('div.row.gap-s', { style: { marginTop: '14px' } },
            bigBtn(true, 'Juz Amma', amma, () => runDownloads(f, amma, 'Juz Amma')),
            bigBtn(false, 'Ganzer Koran', allS, async () => {
              if (await Q.confirm('Es fehlen noch ' + missing(allS) + ' Verse – ungefähr ' + Q.fmtBytes(est(allS)) + '. Bitte nur im WLAN. Schon gespeicherte Verse werden übersprungen.', { ok: 'Laden', title: 'Ganzen Koran laden?' })) runDownloads(f, allS, 'Der ganze Koran');
            })),
          busy ? null : h('p.muted', { style: { fontSize: '13px', margin: '10px 0 0' } }, 'Einzelne Suren lädst du unten in der Liste. Schon gespeicherte Verse werden nie doppelt geladen.'))));
    };

    /* ---- Suren-Liste (Kopf mit Suchfeld bleibt stehen, nur die Liste wird ersetzt) ---- */
    const listHolder = h('div');
    const filterIn = h('input.field', { type: 'search', placeholder: 'Sure suchen …', 'aria-label': 'Sure filtern', autocomplete: 'off' });
    filterIn.addEventListener('input', () => { filter = filterIn.value; drawRows(); });
    rows.append(ui.sec('Suren'), h('div.search-box', Q.icon('search', 18), filterIn), h('div', { style: { height: '8px' } }), listHolder);
    const delDone = (failed) => Q.toast(failed ? failed + ' ' + Q.plural(failed, 'Datei', 'Dateien') + ' ' + (failed === 1 ? 'ließ' : 'ließen') + ' sich nicht von der Karte löschen (Zugriff? Ordner neu wählen unter „Ändern“). Nach dem nächsten Einlesen tauchen sie wieder auf.' : 'Gelöscht.', { ms: failed ? 8000 : 2500 });
    const listCard = h('div.card', { style: { padding: '4px 14px' } });
    listHolder.appendChild(listCard);
    let rowCache = new Map(), listKey = '';
    const buildRow = (f, s, have, full, active, bytes) => {
      const size = bytes ? ' · ' + Q.fmtBytes(bytes) : '';   // im eigenen Ordner werden die Größen erst nach und nach gelesen
      const subTxt = full ? 'gespeichert' + size : have ? have + ' / ' + s.v + ' Verse gespeichert' + size : s.v + ' Verse · ca. ' + Q.fmtBytes(O.estimateBytes(f, s.n));
      const sub = h('small', subTxt);
      const bar = active ? ui.bar(DL.curTotal ? DL.curDone / DL.curTotal : 0) : (have && !full ? ui.bar(have / s.v) : null);
      const el = h('div.dl-row',
        h('div.tx', h('b', s.n + '. ' + s.tr), sub, bar),
        h('div.acts',
          full ? h('span.done-ic', { 'aria-label': 'Gespeichert', style: { display: 'grid', placeItems: 'center', width: '40px' } }, Q.icon('check', 20)) : null,
          active ? Q.iconBtn('x', 'Abbrechen', abortDl)
            : (!full ? Q.iconBtn('download', 'Sure ' + s.tr + ' laden', () => runDownloads(folder(), [s.n], s.tr)) : null),
          have && !active ? Q.iconBtn('trash', 'Gespeicherte Verse löschen', async () => {
            const cnt = O.surahCount(folder(), s.n);
            if (await Q.confirm(s.tr + ': ' + cnt + ' gespeicherte Verse von diesem Rezitator löschen?', { ok: 'Löschen', danger: true })) { delDone(await O.del(rangeOf(s.n).map((i) => folder() + '/' + i))); }
          }) : null));
      return { el, sub, bar, subTxt };
    };
    const drawRows = () => {
      const f = folder(), q = filter.trim(), fq = D.foldLa(q), aq = D.foldAr(q);
      const shown = D.S.filter((s) => !q || (fq && (D.foldLa(s.tr).includes(fq) || D.foldLa(s.de).includes(fq))) || String(s.n) === q || (aq && D.foldAr(s.ar).includes(aq)));
      const key = f + '|' + q;
      if (key !== listKey) { listKey = key; rowCache = new Map(); listCard.replaceChildren(); }
      if (!shown.length) { listCard.replaceChildren(h('p.muted', { style: { padding: '14px 0', textAlign: 'center' } }, 'Keine Sure gefunden.')); return; }
      for (const s of shown) {
        const have = O.surahCount(f, s.n), full = have === s.v, active = DL.running && DL.cur === s.n && DL.folder === f;
        const bytes = O.surahBytes(f, s.n);
        const sig = [full, active, have > 0].join();
        const old = rowCache.get(s.n);
        if (old && old.sig === sig) {   // nur Text und Balken auffrischen
          const size = bytes ? ' · ' + Q.fmtBytes(bytes) : '';
          const t = full ? 'gespeichert' + size : have ? have + ' / ' + s.v + ' Verse gespeichert' + size : old.subTxt;
          if (t !== old.sub.textContent) old.sub.textContent = t;
          if (old.bar) old.bar.firstChild.style.width = Math.round((active ? (DL.curTotal ? DL.curDone / DL.curTotal : 0) : have / s.v) * 100) + '%';
          continue;
        }
        const row = buildRow(f, s, have, full, active, bytes); row.sig = sig;
        if (old) old.el.replaceWith(row.el); else listCard.appendChild(row.el);
        rowCache.set(s.n, row);
      }
    };

    /* ---- Unten, zusammengeklappt: Prüfen, Gespeichertes je Rezitator, ZIP, Import ---- */
    const sub3 = (t) => h('h3.more-h', t);
    const txt = (t) => h('p.muted', { style: { fontSize: '14px', margin: '0 0 10px' } }, t);

    // Prüfen
    const chkBtn = h('button.btn', { type: 'button' }, Q.icon('check', 18), 'Alle gespeicherten Verse prüfen');
    const chkBar = ui.bar(0); chkBar.style.marginTop = '12px'; chkBar.style.display = 'none';
    const chkTxt = h('p.muted', { style: { fontSize: '14px', margin: '10px 0 0' }, 'aria-live': 'polite' });
    const chkOut = h('div');
    let chkCtrl = null;
    chkBtn.addEventListener('click', async () => {
      if (chkCtrl) { chkCtrl.abort(); return; }
      if (O.needsPermission) { Q.toast('Bitte erst oben auf „Zugriff erlauben“ tippen.', { ms: 5000 }); return; }
      if (DL.running) { Q.toast('Bitte warte, bis der Download fertig ist.'); return; }
      chkCtrl = new AbortController();
      chkBtn.lastChild.textContent = 'Prüfung abbrechen';
      chkBar.style.display = ''; chkOut.replaceChildren(); chkTxt.textContent = 'Prüfe …';
      let r;
      try {
        r = await O.check({ signal: chkCtrl.signal, onProgress: (p) => {
          chkBar.firstChild.style.width = Math.round((p.done / Math.max(1, p.total)) * 100) + '%';
          chkTxt.textContent = p.done + ' von ' + p.total + ' Versen geprüft' + (p.bad ? ', ' + p.bad + ' beschädigt' : '') + ' …';
        } });
      } catch (e) { r = null; }
      chkCtrl = null; chkBar.style.display = 'none'; chkBtn.lastChild.textContent = 'Alle gespeicherten Verse prüfen';
      if (!r) { chkTxt.textContent = 'Die Prüfung war nicht möglich. Ist der Ordner erlaubt?'; return; }
      if (r.aborted) { chkTxt.textContent = 'Abgebrochen nach ' + r.checked + ' von ' + r.total + ' Versen.'; return; }
      if (!r.total) { chkTxt.textContent = 'Es sind noch keine Aufnahmen gespeichert.'; return; }
      if (!r.bad.length) { chkTxt.textContent = 'Alles in Ordnung: ' + r.checked + ' ' + Q.plural(r.checked, 'Vers', 'Verse') + ' geprüft, keiner beschädigt.'; return; }
      // Beschädigte entfernen (sie lassen sich ohnehin nicht abspielen) und das Neuladen anbieten
      await O.del(r.bad);
      const by = {};
      for (const k of r.bad) {
        const f = k.slice(0, k.lastIndexOf('/')), i = +k.slice(k.lastIndexOf('/') + 1);
        if (!Q.RECITERS.some((x) => x.id === f)) continue;
        (by[f] = by[f] || new Set()).add(D.ref(i).s);
      }
      chkTxt.textContent = r.checked + ' Verse geprüft: ' + r.bad.length + ' ' + Q.plural(r.bad.length, 'war', 'waren') + ' beschädigt und ' + Q.plural(r.bad.length, 'wurde', 'wurden') + ' entfernt.';
      const fs = Object.keys(by);
      if (fs.length) chkOut.replaceChildren(h('button.btn.primary', { type: 'button', style: { marginTop: '10px' }, onclick: async (ev) => {
        ev.currentTarget.disabled = true;
        for (const f of fs) await runDownloads(f, [...by[f]].sort((a, b) => a - b), 'Neu geladene Verse (' + Q.reciter(f).name + ')');
        chkOut.replaceChildren();
      } }, Q.icon('download', 18), 'Beschädigte Verse neu laden'));
    });

    // Gespeichert je Rezitator (wird aktualisiert)
    const perHolder = h('div');
    const meterBox = h('div');
    const drawPer = async () => {
      const per = O.reciterBytes(), cnt = O.reciterCounts(), ks = Object.keys(cnt).filter((k) => cnt[k] > 0);
      perHolder.replaceChildren(...(ks.length ? [h('div', { style: { padding: '0 0 4px' } }, ks.map((k) => h('div.dl-row',
        h('div.tx', h('b', folderName(k)), h('small', verses(cnt[k]) + (per[k] ? ' · ' + Q.fmtBytes(per[k]) : ''))),
        h('div.acts', Q.iconBtn('trash', 'Alles von diesem Rezitator löschen', async () => {
          if (await Q.confirm('Alle gespeicherten Aufnahmen von ' + folderName(k) + ' löschen (' + verses(cnt[k]) + ')?', { ok: 'Alles löschen', danger: true })) {
            const keys = []; for (let i = 0; i < 6236; i++) if (O.has(k + '/' + i)) keys.push(k + '/' + i);
            delDone(await O.del(keys));
          }
        })))))] : [txt('Noch nichts gespeichert.')]));
      const est = O.mode === 'dir' ? null : await O.estimate();
      meterBox.replaceChildren(...(est && est.quota ? [h('div.meter', h('i', { style: { width: Math.max(1, Math.min(100, (est.usage / est.quota) * 100)) + '%' } })),
        h('small.muted', 'Browser-Speicher: ' + Q.fmtBytes(est.usage) + ' belegt von ca. ' + Q.fmtBytes(est.quota))] : []));
    };

    // ZIP und Import
    const zipSel = h('select.field', { 'aria-label': 'Sure für die ZIP-Datei' }, D.S.map((s) => h('option', { value: s.n }, s.n + '. ' + s.tr)));
    const zipBtn = h('button.btn.block', { type: 'button', style: { marginTop: '10px' }, onclick: async () => {
      const f = folder(), n = +zipSel.value, s = D.S[n - 1], idxs = rangeOf(n), ctrl = new AbortController();
      const bar = ui.bar(0), t = h('p.muted', { style: { marginTop: '8px', fontSize: '14px' } }, 'Starte …');
      const sh = Q.sheet({ title: 'ZIP wird erstellt', cls: 'small', body: [h('p', s.tr + ' (' + idxs.length + ' Dateien)'), bar, t], footer: h('button.btn.ghost', { type: 'button', onclick: () => { ctrl.abort(); sh.close(); } }, 'Abbrechen') });
      try {
        const blob = await O.zip(f, idxs, everyName, { signal: ctrl.signal, onProgress: (p) => { bar.firstChild.style.width = Math.round((p.done / p.total) * 100) + '%'; t.textContent = p.done + ' / ' + p.total; } });
        if (blob) { Q.saveBlob(blob, pad3(n) + '-' + s.tr.replace(/[^\w-]+/g, '') + '-' + f.split('_')[0] + '.zip'); Q.toast('ZIP gespeichert (' + Q.fmtBytes(blob.size) + ').'); }
      } catch (e) {
        if (!e || e.code !== 'abort') Q.toast(e && e.code === 'net' ? 'Der Server erlaubt keinen direkten Download in die App.' : 'ZIP konnte nicht erstellt werden.', { ms: 5000 });
      }
      sh.close();
    } }, Q.icon('download', 18), 'Als ZIP-Datei speichern');
    const doImport = async (files) => {
      const f = folder(); let ok = 0, skipped = 0;
      for (const file of Array.from(files)) {
        const m = file.name.match(/(\d{3})(\d{3})\.mp3$/i);
        const s = m && +m[1], a = m && +m[2];
        if (!m || s < 1 || s > 114 || a < 1 || a > D.S[s - 1].v) { skipped++; continue; }
        try { await O.put(f + '/' + D.idx(s, a), new Blob([file], { type: 'audio/mpeg' })); ok++; } catch (e) { skipped++; }
      }
      Q.toast(ok ? ok + ' ' + Q.plural(ok, 'Datei', 'Dateien') + ' für „' + Q.reciter(f).name + '“ importiert.' + (skipped ? ' ' + skipped + ' übersprungen.' : '') : 'Keine passenden Dateien gefunden. Erwartet werden Namen wie 002255.mp3.', { ms: 5000 });
    };
    const fileIn = h('input', { type: 'file', multiple: true, accept: '.mp3,audio/mpeg', style: { display: 'none' } });
    const dirIn = h('input', { type: 'file', multiple: true, webkitdirectory: true, style: { display: 'none' } });
    for (const el of [fileIn, dirIn]) el.addEventListener('change', (e) => { doImport(e.target.files); e.target.value = ''; });

    lower.replaceChildren(h('details.card.more-box',
      h('summary', 'Weitere Möglichkeiten', h('small', 'Prüfen · Gespeichertes · ZIP · Import')),
      sub3('Gespeicherte Verse prüfen'),
      txt('Öffnet jede gespeicherte Aufnahme einmal kurz. Leere oder beschädigte Dateien werden entfernt und können neu geladen werden.'),
      chkBtn, chkBar, chkTxt, chkOut,
      sub3('Gespeichert nach Rezitator'), perHolder, meterBox,
      sub3('Als ZIP-Datei sichern'),
      txt('Eine Sure als Datei herunterladen, z. B. zum Weitergeben (Dateinamen wie 002255.mp3).'), zipSel, zipBtn,
      sub3('Eigene Aufnahmen importieren'),
      txt('MP3-Dateien von everyayah.com (Namen wie 002255.mp3) für den oben gewählten Rezitator übernehmen.'),
      h('div.row.gap-s', h('button.btn.grow', { type: 'button', onclick: () => fileIn.click() }, Q.icon('upload', 18), 'Dateien wählen'), h('button.btn.grow', { type: 'button', onclick: () => dirIn.click() }, 'Ordner wählen')), fileIn, dirIn));

    drawTop(); drawRows(); drawPer();
    let pending = null;
    const later = () => { if (!pending) pending = setTimeout(() => { pending = null; drawTop(); drawRows(); drawPer(); }, 200); };
    const offs = [Q.bus.on('offline', later), Q.bus.on('dl', later), Q.bus.on('settings', (k) => { if (k === 'reciter' || k === '*') later(); })];
    return { el: root, title: 'Offline-Audio – Koran', destroy: () => { offs.forEach((f) => f()); clearTimeout(pending); if (chkCtrl) chkCtrl.abort(); } };
  };

  /* ====================================================================
     ONLINE SPEICHERN
     ==================================================================== */
  V.online = (query) => {
    const C = Q.Cloud, root = h('div'), body = h('div.stack');
    root.append(ui.topbar({ title: 'Online speichern', back: '/more' }), body);
    let link = C.read(query && query.get('code')), working = false, showQr = false, enter = false, typed = '';
    if (query && query.get('code')) { try { history.replaceState(history.state, '', '#/online'); } catch (e) { /* egal */ } }   // der Code soll nicht in der Adresse stehen bleiben
    const say = (why) => Q.toast(C.WHY[why] || C.WHY.net, { ms: 6000 });
    const act = async (fn, done) => {
      if (working) return; working = true; draw();
      let why; try { why = await fn(); } catch (e) { why = 'net'; }
      working = false; if (why) say(why); else if (done) done();
      draw();
    };
    const b = (cls, label, fn, icon) => h('button.btn' + cls, { type: 'button', disabled: working, onclick: fn }, icon ? Q.icon(icon, 18) : null, label);
    const small = (...t) => h('p.muted', { style: { fontSize: '14px', margin: '8px 0 0' } }, ...t);
    const join = (code) => act(() => C.join(code), () => { link = ''; enter = false; typed = ''; Q.toast('Verbunden. Beide Geräte haben jetzt denselben Stand.', { ms: 5000 }); });

    const privacy = () => h('div.card', h('h3', { style: { margin: '0 0 6px' } }, 'Was wird gespeichert?'),
      h('p', { style: { margin: 0, fontSize: '15px' } }, 'Karteikarten, gelernte Wörter, Auswendiggelerntes, Gelesenes, Leseplan, Lesezeichen, Notizen, Statistik und Quizlisten. Einstellungen und Aufnahmen bleiben auf jedem Gerät für sich.'),
      small('Dein Gerät verschlüsselt alles, bevor es auf den Server ' + new URL(C.url).hostname + ' geht. Er gehört dem Betreiber dieser App und bekommt weder Namen noch E-Mail, nur technische Daten wie die Internet-Adresse. Lesen kann den Lernstand nur, wer deinen Code hat. Wird eine Online-Kopie zwei Jahre lang nicht benutzt, wird sie gelöscht.'));

    const linkCard = () => h('div.card', h('h3', { style: { margin: '0 0 6px' } }, 'Dieses Gerät verbinden?'),
      h('p', { style: { margin: '0 0 12px' } }, 'Der Lernstand beider Geräte wird zusammengeführt und bleibt danach gleich. Stimme nur zu, wenn du den Code gerade von deinem eigenen Gerät gescannt hast.' + (C.on() ? ' Die Verbindung mit deinem bisherigen Code endet hier.' : '')),
      h('div.row.gap-s', b('.primary.grow', working ? 'Verbinde …' : 'Verbinden', () => join(link)), b('', 'Nein', () => { link = ''; draw(); })));

    const offView = () => {
      if (!C.possible()) return [h('div.notice.warn', 'Dieser Browser kann den Lernstand hier nicht verschlüsseln. Öffne die App über ihre normale Internet-Adresse.')];
      const inp = h('input.field', { type: 'text', value: typed, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'XXXX-XXXX-XXXX-XXXX', 'aria-label': 'Dein Code', oninput: (e) => { typed = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') go(); } });
      const go = () => { const c = C.read(typed); if (!c) { Q.toast('Der Code hat 16 Zeichen. Bitte prüfe ihn noch einmal.'); inp.focus(); return; } join(c); };
      return [h('div.card', h('p', { style: { margin: '0 0 14px' } }, 'Bisher liegt dein Lernstand nur auf diesem Gerät. Online gespeichert geht er nicht verloren, und Handy und Tablet haben immer denselben Stand.'),
        h('div.stack', { style: { gap: '10px' } },
          b('.primary.block', working && !enter ? 'Einen Moment …' : 'Einschalten', () => { enter = false; act(() => C.create(), () => Q.toast('Eingeschaltet. Schreibe dir jetzt den Code auf.', { ms: 6000 })); }),
          enter ? h('div', inp, h('div', { style: { height: '10px' } }), b('.block', working ? 'Verbinde …' : 'Mit diesem Code verbinden', go))
            : b('.block', 'Ich habe schon einen Code', () => { enter = true; draw(); const f = body.querySelector('input'); if (f) f.focus(); }))),
      privacy()];
    };

    const onView = () => {
      const c = C.state(), t = c.at && new Date(c.at);
      const status = C.busy ? 'Wird abgeglichen …' : C.error ? C.WHY[C.error] || C.WHY.net : t ? 'Gespeichert: ' + (Q.dayNum(t) === Q.dayNum() ? 'heute' : t.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })) + ' um ' + t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr' : 'Noch nicht gespeichert';
      let qr = null;
      if (showQr) { const q = window.qrcode(0, 'M'); q.addData(Q.appUrl() + '#/online?code=' + c.code); q.make(); qr = h('div.qr-box', { role: 'img', 'aria-label': 'QR-Code zum Verbinden eines Geräts' }); qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); }
      return [
        h('div.card.row', Q.icon(C.error ? 'info' : 'check', 24), h('div.grow.cloud-state', { role: 'status' }, h('b', 'Online speichern ist eingeschaltet'), h('p.muted', { style: { margin: '2px 0 0', fontSize: '14px' } }, status)),
          b('.small', 'Jetzt', () => act(async () => (await C.sync() ? '' : C.error || 'net')))),
        h('div.card', { style: { textAlign: 'center' } }, h('h3', { style: { margin: 0 } }, 'Dein Code'), h('p.cloud-code', C.show(c.code)),
          b('.small', 'Kopieren', async () => { await Q.copyText(C.show(c.code)); Q.toast('Code kopiert.'); }, 'copy'),
          small('Schreibe ihn auf und behalte ihn für dich. Ohne den Code kann niemand deinen Lernstand zurückholen, auch der Betreiber nicht.')),
        h('div.card', h('h3', { style: { margin: '0 0 6px' } }, 'Zweites Gerät verbinden'),
          h('p', { style: { margin: '0 0 12px', fontSize: '15px' } }, 'Scanne den QR-Code mit der Kamera des anderen Geräts. Oder öffne dort die App, tippe auf „Mehr“, dann „Lernstand online speichern“, und gib den Code ein. Auf dem iPhone mit installierter App bitte den Code eingeben.'),
          b('.block', showQr ? 'QR-Code verbergen' : 'QR-Code zeigen', () => { showQr = !showQr; draw(); }, 'qr'), qr ? h('div', { style: { textAlign: 'center', marginTop: '14px' } }, qr) : null),
        privacy(),
        h('div.card', { style: { padding: '2px 14px' } },
          h('div.setrow', h('div.lbl', 'Hier ausschalten', h('small', 'Dein Lernstand bleibt auf diesem Gerät, die Online-Kopie auch.')), b('.small', 'Ausschalten', async () => { if (await Q.confirm('Notiere dir vorher den Code, falls du später weitermachen willst: ' + C.show(c.code), { ok: 'Ausschalten', title: 'Online speichern ausschalten?' })) { C.off(); Q.toast('Ausgeschaltet.'); } })),
          h('div.setrow', h('div.lbl', 'Online-Kopie löschen', h('small', 'Schaltet hier auch das Online-Speichern aus.')), b('.small.danger', 'Löschen', async () => { if (await Q.confirm('Der Lernstand auf diesem Gerät bleibt. Schalte das Online-Speichern vorher auf deinen anderen Geräten aus, sonst legen sie die Kopie neu an.', { ok: 'Löschen', danger: true, title: 'Online-Kopie löschen?' })) act(async () => (await C.wipe() ? '' : 'net'), () => Q.toast('Online-Kopie gelöscht.')); })))
      ];
    };
    const draw = () => {
      if (link && C.on() && C.state().code === link && !working) { link = ''; Q.toast('Dieses Gerät ist schon verbunden.'); }
      body.replaceChildren(...(link ? [linkCard()] : C.on() && !(working && !C.state().at) ? onView() : offView()));
    };
    draw();
    const off = Q.bus.on('cloud', draw);
    return { el: root, title: 'Online speichern – Koran', destroy: off };
  };

  /* ====================================================================
     EINSTELLUNGEN
     ==================================================================== */
  V.settings = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Einstellungen', back: '/more' }));
    const st = S.settings;
    const themeSeg = ui.seg([{ v: 'auto', t: 'Auto' }, { v: 'light', t: 'Hell' }, { v: 'sepia', t: 'Sepia' }, { v: 'dark', t: 'Dunkel' }], st.theme, (v) => S.setSetting('theme', v));
    const preview = h('div.card', { style: { textAlign: 'center' } },
      h('p', { lang: 'ar', dir: 'rtl', style: { fontFamily: 'var(--ar-font)', fontSize: 'var(--ar-size)', lineHeight: 2, margin: 0 } }, D.ar[D.idx(1, 2)]),
      h('p.muted', { style: { margin: '2px 0 0', fontSize: 'var(--de-size)' } }, D.de[D.idx(1, 2)]));

    const sec = (title, ...rows) => [ui.sec(title), h('div.card', { style: { padding: '2px 14px' } }, rows)];
    const fileIn = h('input', { type: 'file', accept: 'application/json,.json', style: { display: 'none' }, onchange: async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      if (!(await Q.confirm('Die aktuellen Daten (Lesezeichen, Notizen, Lernfortschritt, Einstellungen) werden durch die Sicherung ersetzt.' + (Q.Cloud.on() ? ' Weil das Online-Speichern eingeschaltet ist, kommt danach der Online-Stand wieder dazu.' : ''), { ok: 'Einspielen', title: 'Sicherung einspielen?' }))) return;
      try { S.importJSON(await f.text()); Q.toast('Sicherung eingespielt.'); rerender(); } catch (err) { Q.toast(err && err.message ? err.message : 'Die Datei konnte nicht gelesen werden.', { ms: 5000 }); }
    } });
    const upd = h('button.btn.small', { type: 'button' }, 'Nach Updates suchen');
    upd.addEventListener('click', async () => {
      upd.disabled = true; const r = await Q.checkUpdate(); upd.disabled = false;
      if (r === 'available') Q.toast('Neue Version gefunden.', { action: { label: 'Aktualisieren', fn: () => Q.applyUpdate() }, ms: 10000 });
      else if (r === 'current') Q.toast('Du hast die neueste Version.');
      else if (r === 'unsupported') Q.toast('Updates werden hier beim Neuladen der Seite geholt.');
      else Q.toast('Prüfung nicht möglich – bist du online?');
    });

    const rep = h('button.btn.small', { type: 'button' }, 'Prüfen');
    rep.addEventListener('click', async () => {
      if (navigator.onLine === false) { Q.toast('Dafür brauchst du Internet.'); return; }
      rep.disabled = true; Q.toast('Prüfe …', { ms: 1500 });
      const r = await Q.repairOffline(); rep.disabled = false;
      if (!r) Q.toast('Prüfung hier nicht möglich. Lade die Seite neu und versuche es noch einmal.', { ms: 5000 });
      else if (r.left > 0) Q.toast(r.left + ' Dateien konnten nicht geladen werden – bitte mit besserer Verbindung noch einmal prüfen.', { ms: 6000 });
      else if (r.fixed > 0) Q.toast('Fehlende Teile (' + r.fixed + ') wurden nachgeladen. Die App funktioniert jetzt offline.', { ms: 5000 });
      else Q.toast('Alles gespeichert – die App funktioniert auch ohne Internet.', { ms: 4000 });
    });

    root.append(
      h('div.stack',
        preview,
        ...sec('Darstellung',
          h('div.setrow', { style: { gap: '12px', flexWrap: 'wrap' } }, h('div.lbl', { style: { flex: '1 0 auto' } }, 'Farbschema'), themeSeg),
          ui.rangeRow('Arabische Schrift', 'arSize', 22, 60, 1, (v) => v + ' px'),
          ui.rangeRow('Übersetzung', 'deSize', 13, 24, 1, (v) => v + ' px'),
          ui.switchRow('Deutsche Übersetzung zeigen', 'Bubenheim & Elyas', 'showDe'),
          ui.switchRow('Umschrift zeigen', 'Arabisch in lateinischen Buchstaben', 'showTr', async (on) => { if (on) { try { await D.loadTr(); } catch (e) { Q.toast('Umschrift konnte nicht geladen werden.'); } Q.bus.emit('settings', 'tr-loaded'); } })),
        ...sec('Wiedergabe',
          h('div.setrow', h('div.lbl', 'Rezitator'), ui.reciterSelect(st.reciter, (v) => S.setSetting('reciter', v))),
          ui.selectRow('Geschwindigkeit', null, 'speed', [0.6, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 2].map((v) => ({ v, t: String(v).replace('.', ',') + '×' })), (v) => Q.Player.setSpeed(+v)),
          ui.selectRow('Jeden Vers wiederholen', null, 'repeatVerse', [1, 2, 3, 5, 10].map((v) => ({ v, t: v + '×' }))),
          ui.switchRow('Basmala vor jeder Sure', 'Spielt Al-Fatiha 1:1 davor ab (außer bei Sure 9)', 'basmala'),
          ui.switchRow('Danach nächste Sure abspielen', null, 'nextSurah'),
          ui.switchRow('Beim Hören mitscrollen', null, 'autoScroll'),
          ui.switchRow('Gesprochenes Wort markieren', 'Für fast alle Rezitatoren', 'wordMark'),
          ui.switchRow('Angetippte Wörter vorsprechen', 'In „Wort für Wort“', 'wordTap'),
          ui.switchRow('Bildschirm anlassen', 'Solange etwas abgespielt wird', 'wake')),
        ...sec('Lernen',
          h('div.setrow', h('div.lbl', 'Wiederholungszeiten', h('small', 'Wann Karten und Wörter wiederkommen')), h('button.btn.small', { type: 'button', onclick: () => ui.rhythmSheet() }, 'Einstellen'))),
        ...sec('Deine Daten',
          h('div.setrow', h('div.lbl', 'Online speichern', h('small', Q.Cloud.on() ? 'Eingeschaltet' : 'Derselbe Stand auf mehreren Geräten')), h('a.btn.small', { href: '#/online' }, Q.Cloud.on() ? 'Ansehen' : 'Einrichten')),
          h('div.setrow', h('div.lbl', 'Sicherung herunterladen', h('small', 'Lesezeichen, Notizen, Lernfortschritt, Einstellungen als Datei')),
            h('button.btn.small', { type: 'button', onclick: () => { Q.saveBlob(new Blob([S.exportJSON()], { type: 'application/json' }), 'koran-sicherung-' + new Date().toISOString().slice(0, 10) + '.json'); Q.toast('Sicherung gespeichert.'); } }, Q.icon('download', 16), 'Sichern')),
          h('div.setrow', h('div.lbl', 'Sicherung einspielen', h('small', 'Auch zum Umzug auf ein anderes Gerät')), h('button.btn.small', { type: 'button', onclick: () => fileIn.click() }, Q.icon('upload', 16), 'Datei wählen')),
          h('div.setrow', h('div.lbl', 'Alles zurücksetzen', h('small', 'Löscht Lesezeichen, Notizen, Lernfortschritt und Einstellungen. Offline-Audio bleibt.')),
            h('button.btn.small.danger', { type: 'button', onclick: async () => { if (await Q.confirm('Wirklich alles zurücksetzen? Das lässt sich nicht rückgängig machen. Tipp: Lade vorher eine Sicherung herunter.' + (Q.Cloud.on() ? ' Das Online-Speichern wird hier ausgeschaltet, die Online-Kopie bleibt. Notiere dir vorher den Code.' : ''), { ok: 'Zurücksetzen', danger: true })) { S.reset(); Q.toast('Zurückgesetzt.'); rerender(); } } }, 'Zurücksetzen')),
          fileIn),
        ...sec('App',
          h('div.setrow', h('div.lbl', 'Offline-Kopie der App', h('small', 'Prüft, ob alles für die Nutzung ohne Internet gespeichert ist, und lädt Fehlendes nach')), rep),
          h('div.setrow', h('div.lbl', 'Version ' + Q.VERSION, h('small', Q.isStandalone() ? 'Läuft als installierte App' : 'Läuft im Browser')), upd),
          Q.canInstall() ? h('div.setrow', h('div.lbl', 'Als App installieren'), h('button.btn.small.primary', { type: 'button', onclick: () => Q.install() }, 'Installieren')) : null)));
    return { el: root, title: 'Einstellungen – Koran' };
  };

  /* ====================================================================
     ÜBER DIE APP
     ==================================================================== */
  V.about = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Über die App', sub: 'Version ' + Q.VERSION, back: '/more' }));
    const ext = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', style: { textDecoration: 'underline', color: 'var(--primary)' } }, text);
    root.appendChild(h('div.stack',
      h('div.card', { style: { textAlign: 'center' } },
        h('div.ar', { lang: 'ar', style: { fontFamily: 'var(--ar-font)', fontSize: '44px', color: 'var(--primary)', lineHeight: 2 } }, 'القرآن الكريم'),
        h('h2', 'Koran – Lesen, Hören, Lernen'),
        h('p.muted', { style: { fontSize: '14.5px', marginTop: '6px' } }, 'Arabischer Text mit deutscher Übersetzung und Umschrift, Rezitationen Vers für Vers, Karteikarten, Hifz-Trainer und Quiz. Läuft ohne Installation im Browser und nach dem ersten Laden auch ohne Internet.')),
      h('div.row.gap-s', h('button.btn.primary.grow', { type: 'button', onclick: () => Q.share() }, Q.icon('share', 18), 'App teilen'), h('button.btn.grow', { type: 'button', onclick: () => Q.share({ sheet: true }) }, Q.icon('qr', 18), 'QR-Code')),
      ui.sec('Was drin ist'),
      h('div.card', h('ul', { style: { margin: 0, paddingLeft: '18px', lineHeight: 1.75, fontSize: '15px' } },
        h('li', 'Alle 114 Suren – nach Sure, Juz und Seite lesbar, Vers für Vers oder wie im gedruckten Koran'),
        h('li', 'Rezitation Vers für Vers mit über 30 Rezitatoren, Wiederholung, Schlaf-Timer, Sperrbildschirm-Steuerung'),
        h('li', 'Offline-Audio: Suren auf dem Gerät speichern'),
        h('li', 'Leseplan: den ganzen Koran in deinem Tempo lesen'),
        h('li', 'Lernen: Karteikarten mit Wiederholungsplan, Hifz-Trainer mit Ausblenden und eigener Aufnahme, Quiz mit zehn Fragearten'),
        h('li', 'Statistik: was du gelesen, gehört und gelernt hast'),
        h('li', 'Suche in Arabisch, Deutsch und Lautschrift'),
        h('li', 'Lesezeichen, Notizen, Sicherung als Datei oder online für mehrere Geräte'),
        h('li', 'Teilen per Link, QR-Code oder als schönes Vers-Bild'))),
      ui.sec('Was ist neu'),
      h('div.card', h('dl.news', ...[
        ['1.55', 'Wiederholungszeiten selbst einstellen (Einstellungen → Lernen): wann und wie oft Karten und Wörter wiederkommen, und ob danach immer wieder.'],
        ['1.54', 'Beim Wörterlernen steht „Weiter“ sofort unten am Bildschirm, ohne Scrollen. Ist eine Lektion geschafft, erscheint jetzt das App-Symbol mit dem Koran.'],
        ['1.53', 'Neues App-Symbol: ein aufgeschlagener Koran auf dem Buchständer. Im Quiz steht „Weiter“ nach jeder Antwort sofort unten am Bildschirm, ohne Scrollen, und richtige Antworten sind jetzt klar grün.'],
        ['1.52', 'Gründlich überarbeitet: „Weiter“ nach einer Wiederholungsrunde funktioniert wieder, auf schmalen Handys wird nichts mehr abgeschnitten, und beim Zurückkommen bleiben Suchtreffer und der Reiter „Notizen“ so, wie du sie verlassen hast.'],
        ['1.51', 'Öffnest du eine Sure, in der du schon weiter warst, führt dich „Weiter bei Vers …“ direkt an die Stelle.'],
      ].flatMap(([v, t]) => [h('dt', 'Version ' + v), h('dd', t)]))),
      ui.sec('Quellen & Lizenzen'),
      h('div.card', { style: { fontSize: '14.5px', lineHeight: 1.65 } },
        h('p', { style: { margin: '0 0 10px' } }, h('b', 'Arabischer Text: '), 'Hafs-Text des King-Fahd-Komplexes, über das Projekt ', ext('https://github.com/fawazahmed0/quran-api', 'quran-api'), ' bezogen.'),
        h('p', { style: { margin: '0 0 10px' } }, h('b', 'Übersetzung & Umschrift: '), 'Bubenheim & Elyas sowie Lautschrift, bereitgestellt von ', ext('https://tanzil.net', 'Tanzil.net'), '.'),
        h('p', { style: { margin: '0 0 10px' } }, h('b', 'Wort für Wort: '), 'Grundformen, Wurzeln und Wortteile aus dem ', ext('http://corpus.quran.com', 'Quranic Arabic Corpus'), ' von Kais Dukes (GNU GPL). Die deutschen Grundbedeutungen wurden mit KI-Hilfe für diese App geschrieben und mit der englischen Wort-für-Wort-Übersetzung von ', ext('https://quran.com', 'quran.com'), ' verglichen. Eine Fachperson hat sie noch nicht geprüft.'),
        h('p', { style: { margin: '0 0 10px' } }, h('b', 'Rezitationen: '), 'Die Aufnahmen werden von ', ext('https://everyayah.com', 'everyayah.com'), ' abgespielt. Sie gehören den jeweiligen Rezitatoren bzw. dem Anbieter und liegen nicht in dieser App.'),
        h('p', { style: { margin: '0 0 10px' } }, h('b', 'Wortzeiten: '), 'Wann welches Wort gesprochen wird, stammt aus ', ext('https://github.com/cpfair/quran-align', 'quran-align'), ' von Colin Fair und ', ext('https://github.com/muslimappuz/quran-word-timings', 'Quran Word Timings'), ' (beide ', ext('https://creativecommons.org/licenses/by/4.0/deed.de', 'CC BY 4.0'), ', für diese App umgerechnet). Die Zeiten hat ein Programm ermittelt, einzelne können ungenau sein.'),
        h('p', { style: { margin: '0 0 10px' } }, h('b', 'QR-Code: '), 'qrcode-generator von Kazuhiko Arase (MIT-Lizenz), ', ext('https://github.com/kazuhikoarase/qrcode-generator', 'kazuhikoarase/qrcode-generator'), '.'),
        h('p', { style: { margin: '0 0 10px' } }, h('b', 'Schrift: '), 'Amiri Quran (SIL Open Font License 1.1), ', ext('https://github.com/aliftype/amiri-quran', 'aliftype/amiri-quran'), '.'),
        h('p.muted', { style: { margin: 0, fontSize: '13px' } }, 'Für Texte und Aufnahmen gelten die Bedingungen der jeweiligen Anbieter. Bitte dort nachlesen, bevor du etwas davon weiterverbreitest.')),
      ui.sec('Hinweis'),
      h('div.notice', Q.icon('info', 16), ' Diese App ist eine Lernhilfe. Die Aussprache und die Regeln der Rezitation (Tadschwid) lernt man am besten bei einer qualifizierten Lehrerin oder einem Lehrer. Die deutsche Übersetzung gibt die Bedeutung nur annähernd wieder.')));
    return { el: root, title: 'Über – Koran' };
  };
})();
