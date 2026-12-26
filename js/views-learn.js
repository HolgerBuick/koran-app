/* Lernen: Übersicht, Wiederholung (Karteikarten), Hifz-Trainer, Quiz, Lernliste */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data, S = Q.Store, ui = Q.ui;
  const V = (Q.Views = Q.Views || {});
  const num = (v, d = 0) => (Number.isFinite(+v) && v !== '' && v != null ? +v : d);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Arabischer Vers mit ausblendbaren Wörtern (Stufe 0 = alles sichtbar, 3 = alles verborgen) */
  const THRESH = [0, 0.34, 0.67, 1.01];
  function maskedArabic(i, level, cls = 'ar-text') {
    const p = h('p.' + cls, { lang: 'ar', dir: 'rtl' });
    D.words(i).forEach((w, k) => {
      const hid = level > 0 && Q.rng(i * 7919 + k * 104729)() < THRESH[level];
      const sp = h('span.w' + (hid ? '.hid' : ''), w);
      if (hid) sp.addEventListener('click', () => sp.classList.remove('hid'));
      p.append(sp, ' ');
    });
    p.appendChild(h('span.end', '۝' + Q.toAI(D.ref(i).a)));
    return p;
  }
  const surahOptions = () => D.S.map((s) => h('option', { value: s.n }, s.n + '. ' + s.tr + ' (' + s.v + ')'));
  const rangeIdx = (s, from, to) => { const out = []; for (let a = from; a <= to; a++) out.push(D.idx(s, a)); return out; };

  /* Zusammenfassung von Indizes als "2:255–257, 2:260" */
  function summarize(idxs) {
    const sorted = idxs.slice().sort((a, b) => a - b); const parts = []; let st = null, prev = null;
    const flush = () => { if (st == null) return; const a = D.ref(st), b = D.ref(prev); parts.push(a.s + ':' + a.a + (prev !== st ? '–' + b.a : '')); };
    for (const i of sorted) { if (st != null && i === prev + 1 && D.sOf[i] === D.sOf[prev]) { prev = i; continue; } flush(); st = prev = i; }
    flush(); return parts.join(', ');
  }

  /* ====================================================================
     ÜBERSICHT
     ==================================================================== */
  V.learn = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Lernen', sub: 'Auswendig lernen · Arabisch · Quiz' }));
    const wrap = h('div.stack');
    root.appendChild(wrap);
    const draw = () => {
      const st = S.learnStats();
      wrap.replaceChildren();
      wrap.appendChild(h('div.learn-cards',
        h('a.lcard', { href: '#/learn/list' }, h('div.ico', Q.icon('layers', 24)), h('div', h('b', 'Karteikarten'),
          h('small', st.total ? st.total + ' ' + Q.plural(st.total, 'Karte', 'Karten') + ' · Verse hinzufügen, verwalten und nach Plan wiederholen' : 'Verse sammeln und nach Plan wiederholen – hier geht es los.'),
          st.due ? h('span.pill', st.due + ' fällig') : null)),
        h('a.lcard', { href: '#/learn/hifz' }, h('div.ico', Q.icon('target', 24)), h('div', h('b', 'Hifz-Trainer'), h('small', 'Verse anhören, wiederholen lassen und nach und nach ausblenden – zum Auswendiglernen.'))),
        h('a.lcard', { href: '#/learn/known' }, h('div.ico', Q.icon('check', 24)), h('div', h('b', 'Auswendig gelernt'), h('small', S.knownCount() ? Q.viz.fmtN(S.knownCount()) + ' ' + Q.plural(S.knownCount(), 'Vers', 'Verse') + ' – sieh, welche Suren du kannst und was als Nächstes kommt.' : 'Trage ein, welche Suren du schon kannst, und sieh deinen Fortschritt.'),
          S.knownCount() ? h('div.bar', { style: { marginTop: '8px' } }, h('i', { style: { width: Math.max(1, (100 * S.knownCount()) / 6236) + '%' } })) : null)),
        h('a.lcard', { href: '#/learn/arabic' }, h('div.ico', Q.icon('type', 24)), h('div', h('b', 'Arabisch verstehen'),
          h('small', S.wordCount() ? S.wordCount() + ' ' + Q.plural(S.wordCount(), 'Wort', 'Wörter') + ' gelernt – weiter mit der nächsten Lektion oder einer kurzen Sure' : 'Die häufigsten Wörter im Koran lernen und kurze Suren Wort für Wort verstehen.'),
          S.dueWords().length ? h('span.pill', S.dueWords().length + ' fällig') : null)),
        h('a.lcard', { href: '#/learn/quiz' }, h('div.ico', Q.icon('help', 24)), h('div', h('b', 'Quiz'), h('small', 'Wörter und Verse ordnen, Wort ergänzen, Übersetzung zuordnen, Sure erkennen, Hörquiz.'))),
        h('a.lcard', { href: '#/stats' }, h('div.ico', Q.icon('chart', 24)), h('div', h('b', 'Statistik'), h('small', 'Wie viel vom Koran du gelesen hast, deine Aktivität, Karteikarten und Quiz-Ergebnisse.')))));
    };
    draw();
    const off = Q.bus.on('srs', draw);
    return { el: root, title: 'Lernen – Koran', destroy: off };
  };

  /* ====================================================================
     WIEDERHOLUNG (Karteikarten)
     ==================================================================== */
  V.review = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Wiederholen', back: '/learn/list' }));
    const area = h('div');
    root.appendChild(area);

    const due = S.dueList();
    if (!due.length) {
      const st = S.learnStats();
      area.appendChild(h('div.empty', Q.icon('check', 36), h('p', st.total ? 'Heute ist nichts fällig – für heute bist du fertig.' : 'Du hast noch keine Karteikarten.'),
        h('a.btn.primary', { href: '#/learn/list', style: { marginTop: '14px' } }, st.total ? 'Zu meinen Karteikarten' : 'Verse hinzufügen')));
      return { el: root, title: 'Wiederholen – Koran' };
    }
    const MAX = 30;
    let queue = due.slice(0, MAX).map((i) => ({ i, lapsed: false }));
    const total = queue.length; let done = 0, good = 0, hard = 0, again = 0, revealed = false;
    let back = null;   // Stand vor der letzten Bewertung (vertippt?)

    const nextLabel = (i, q, lapsed) => {
      const e = S.srs[i] || [0]; let box = e[0];
      if (q === 0) return 'gleich wieder';
      if (q === 1) box = Math.max(1, box); else if (q === 2) box = lapsed ? 1 : Math.min(8, box + 1); else box = lapsed ? 1 : Math.min(8, box + 2);
      let d = Q.INTERVALS[box]; if (q === 1) d = Math.max(1, Math.round(d / 2));
      return d === 1 ? 'in 1 Tag' : 'in ' + d + ' Tagen';
    };

    const undo = () => {
      const b = back; if (!b) return;
      back = null;
      S.srs[b.card.i] = b.entry; S.touch(); Q.bus.emit('srs');
      if (b.counted) S.bump('r', -1);
      ({ done, good, hard, again } = b); queue = b.queue; b.card.lapsed = b.lapsed;
      Q.Player.stop(); draw();
    };
    const undoBtn = () => (back ? h('button.btn.small.ghost', { type: 'button', onclick: undo }, Q.icon('refresh', 16), 'Letzte Bewertung zurücknehmen') : null);

    const finish = () => {
      Q.Player.stop();
      const left = S.dueList().length;
      area.replaceChildren(h('div.card', { style: { textAlign: 'center' } },
        h('div.big-num', total), h('p.muted', Q.plural(total, 'Karte', 'Karten') + ' wiederholt'),
        h('div.stat-row', h('div.stat', h('b', good), h('small', 'gewusst')), h('div.stat', h('b', hard), h('small', 'schwer')), h('div.stat', h('b', again), h('small', 'nochmal'))),
        h('div.row.gap-s', { style: { marginTop: '16px' } }, left ? h('a.btn.primary.grow', { href: '#/learn/review' }, 'Weiter (' + left + ' fällig)') : null, h('a.btn.grow', { href: '#/learn/list' }, 'Zu meinen Karteikarten')),
        back ? h('div', { style: { marginTop: '10px' } }, undoBtn()) : null));
    };

    const draw = () => {
      Q.Player.stop();   // die Aufnahme der vorigen Karte nicht in die nächste hineinsprechen lassen
      if (!queue.length) return finish();
      const card = queue[0], i = card.i, r = D.ref(i), s = D.S[r.s - 1];
      revealed = false;
      const head = h('div.session-head', ui.bar(done / total), h('small', done + ' / ' + total));
      const front = h('div.card.fc');
      front.appendChild(h('div.ref', 'Sure ' + s.n + ' · ' + s.tr + ' · Vers ' + r.a));
      if (r.a > 1) front.appendChild(h('p.ar-big.ctx', { lang: 'ar', dir: 'rtl' }, D.ar[i - 1]));
      else front.appendChild(h('p.hint', r.s === 1 ? 'Beginn der Sure' : 'Beginn der Sure – nach der Basmala'));
      front.appendChild(h('p.hint', '„' + D.de[i] + '“'));
      const reveal = h('button.btn.primary.block', { type: 'button', onclick: () => show() }, Q.icon('eye', 18), 'Aufdecken');
      const hintBtn = h('button.btn.ghost.block', { type: 'button', onclick: () => { hintBtn.replaceWith(h('p.ar-big.ctx', { lang: 'ar', dir: 'rtl', style: { textAlign: 'center' } }, D.words(i).slice(0, 2).join(' ') + ' …')); } }, 'Hinweis: Anfang zeigen');
      const act = h('div.stack', { style: { marginTop: '12px' } }, reveal, hintBtn);
      area.replaceChildren(...[head, front, act, back ? h('div', { style: { textAlign: 'center', marginTop: '12px' } }, undoBtn()) : null].filter(Boolean));

      function show() {
        revealed = true;
        front.replaceChildren(
          h('div.ref', 'Sure ' + s.n + ' · ' + s.tr + ' · Vers ' + r.a),
          h('p.ar-big', { lang: 'ar', dir: 'rtl' }, D.ar[i] + ' ', h('span.end', { style: { color: 'var(--accent-text)', fontSize: '.78em' } }, '۝' + Q.toAI(r.a))),
          h('p.hint', D.de[i]),
          h('div.row.gap-s', { style: { justifyContent: 'center' } }, h('button.btn.small', { type: 'button', onclick: () => play() }, Q.icon('play', 16), 'Anhören'), h('a.btn.small.ghost', { href: '#/read/' + r.s + '/' + r.a }, 'In der Sure')));
        const g = (q, label, cls) => h('button.' + cls, { type: 'button', onclick: () => grade(q) }, label, h('small', nextLabel(i, q, card.lapsed)));
        act.replaceChildren(h('div.grade', g(0, 'Nochmal', 'g0'), g(1, 'Schwer', 'g1'), g(2, 'Gut', 'g2'), g(3, 'Leicht', 'g3')));
        play();
      }
      function play() { Q.Player.play(Q.Player.items(i, i + 1, { bsmFirst: false }), { single: true, repeatVerse: 1, ctx: 'review' }); }
      function grade(q) {
        back = { card, lapsed: card.lapsed, entry: (S.srs[i] || [0, Q.dayNum()]).slice(), queue: queue.slice(), done, good, hard, again, counted: q !== 0 };
        S.grade(i, q, card.lapsed);
        if (q !== 0) S.bump('r', 1);   // gleich zählen – auch wenn man die Runde nicht zu Ende bringt
        queue.shift();
        if (q === 0) { card.lapsed = true; again++; queue.splice(Math.min(queue.length, 3), 0, card); }
        else { done++; if (q === 1) hard++; else good++; }
        draw();
      }
    };
    draw();
    return { el: root, title: 'Wiederholen – Koran', destroy: () => { if (Q.Player.opts.ctx === 'review') Q.Player.stop(); } };
  };

  /* ====================================================================
     HIFZ-TRAINER
     ==================================================================== */
  /* Selbst aufsagen: eigene Rezitation aufnehmen, anhören und mit dem Rezitator vergleichen.
     Die Aufnahme bleibt nur im Speicher dieser Seite (nichts wird hochgeladen oder dauerhaft gespeichert). */
  function recorderCard(idxs, label) {
    const box = h('div.card.rec-card', h('b', 'Selbst aufsagen'),
      h('p.muted', { style: { fontSize: '13.5px', margin: '2px 0 12px' } }, 'Sprich den Abschnitt aus dem Gedächtnis und vergleiche dich danach mit dem Rezitator.'));
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) {
      box.appendChild(h('p.muted', { style: { fontSize: '13.5px', margin: 0 } }, 'Dieser Browser kann leider keine Aufnahmen machen.'));
      return { el: box, destroy() {} };
    }
    const body = h('div');
    box.append(body, h('p.muted', { style: { fontSize: '12.5px', margin: '10px 0 0' } }, 'Die Aufnahme bleibt nur auf diesem Gerät und ist weg, sobald du den Trainer verlässt.'));
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find((m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
    const fmt = (sec) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
    let rec = null, stream = null, chunks = [], url = null, blob = null, audio = null, dur = 0, t0 = 0, timer = null, cmp = false, dead = false;
    const releaseMic = () => { if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; };
    const stopMine = () => { if (audio && !audio.paused) audio.pause(); };
    const playMine = (fromStart) => {
      if (!audio) return;
      if (Q.Player.active && Q.Player.state === 'playing') Q.Player.pause();
      if (fromStart || audio.ended) audio.currentTime = 0;
      audio.play().catch(() => Q.toast('Die Aufnahme lässt sich nicht abspielen.'));
    };
    const start = async () => {
      if (Q.Player.active) Q.Player.stop();
      stopMine(); cmp = false;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
      catch (e) { Q.toast(e && e.name === 'NotFoundError' ? 'Kein Mikrofon gefunden.' : 'Kein Zugriff auf das Mikrofon – bitte in den Einstellungen des Browsers erlauben.'); return; }
      if (dead) { releaseMic(); return; }
      chunks = [];
      try { rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); }
      catch (e) { releaseMic(); Q.toast('Aufnehmen ist hier leider nicht möglich.'); return; }
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        releaseMic(); clearInterval(timer);
        const type = (rec && rec.mimeType) || mime || 'audio/webm';
        rec = null;
        if (dead) return;
        if (chunks.length) {
          if (url) URL.revokeObjectURL(url);
          dur = (Date.now() - t0) / 1000;
          blob = new Blob(chunks, { type }); url = URL.createObjectURL(blob);
          if (audio) audio.pause();
          audio = new Audio(url);
          audio.onplay = audio.onpause = draw;
          audio.onended = () => { cmp = false; draw(); };
        } else Q.toast('Die Aufnahme ist leer geblieben.');
        draw();
      };
      rec.start(250); t0 = Date.now();
      timer = setInterval(() => {
        const l = box.querySelector('.rec-time'); if (l) l.textContent = fmt((Date.now() - t0) / 1000);
        if (Date.now() - t0 > 20 * 60 * 1000) stop(); // höchstens 20 Minuten
      }, 250);
      draw();
    };
    const stop = () => { if (rec && rec.state !== 'inactive') rec.stop(); };
    // erst der Rezitator (jeder Vers einmal), danach automatisch die eigene Aufnahme
    const compare = () => { stopMine(); cmp = true; Q.Player.play(idxs.map((i) => ({ i })), { repeatVerse: 1, repeatRange: 1, ctx: 'hifz-cmp' }); };
    const save = () => { if (blob) Q.saveBlob(blob, 'Meine-Rezitation-' + label + '.' + (/mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm')); };
    const del = () => { stopMine(); if (url) URL.revokeObjectURL(url); audio = blob = url = null; cmp = false; draw(); };
    function draw() {
      if (rec) {
        body.replaceChildren(h('div.rec-live', h('span.rec-dot', { 'aria-hidden': 'true' }), h('span', 'Aufnahme läuft · ', h('span.rec-time', fmt((Date.now() - t0) / 1000))),
          h('button.btn.danger', { type: 'button', onclick: stop }, Q.icon('stop', 18), 'Stopp')));
        return;
      }
      if (!audio) { body.replaceChildren(h('button.btn.block', { type: 'button', onclick: start }, Q.icon('mic', 18), 'Aufnahme starten')); return; }
      const playing = !audio.paused;
      body.replaceChildren(
        h('div.rec-info', Q.icon('mic', 16), h('span.grow', 'Deine Aufnahme · ' + fmt(dur)),
          h('button.icon-btn', { type: 'button', onclick: del, 'aria-label': 'Aufnahme löschen', title: 'Aufnahme löschen' }, Q.icon('trash', 18))),
        h('div.row.gap-s',
          h('button.btn.grow', { type: 'button', onclick: () => (playing ? stopMine() : playMine()) }, Q.icon(playing ? 'pause' : 'play', 18), playing ? 'Pause' : 'Anhören'),
          h('button.btn.primary.grow', { type: 'button', onclick: compare }, Q.icon('repeat', 18), 'Vergleichen')),
        h('p.muted', { style: { fontSize: '12.5px', margin: '8px 0 0' } }, cmp ? 'Erst spricht der Rezitator, danach hörst du deine Aufnahme …' : 'Vergleichen: erst der Rezitator, danach deine Aufnahme.'),
        h('div.row.gap-s.rec-tools', { style: { marginTop: '8px' } },
          h('button.btn.small.ghost.grow', { type: 'button', onclick: start }, Q.icon('mic', 16), 'Neu aufnehmen'),
          h('button.btn.small.ghost.grow', { type: 'button', onclick: save }, Q.icon('download', 16), 'Speichern')));
    }
    draw();
    const offs = [
      Q.bus.on('player:done', () => { if (cmp && Q.Player.opts.ctx === 'hifz-cmp') playMine(true); }),
      Q.bus.on('player', () => {
        if (Q.Player.opts.ctx !== 'hifz-cmp' && cmp && Q.Player.state === 'playing') { cmp = false; draw(); } // etwas anderes wird abgespielt
        if (Q.Player.state === 'playing' && audio && !audio.paused) audio.pause();
      })
    ];
    return {
      el: box,
      destroy() {
        dead = true; offs.forEach((f) => f());
        clearInterval(timer); stop(); releaseMic(); stopMine();
        if (url) URL.revokeObjectURL(url);
      }
    };
  }

  V.hifz = (q) => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Hifz-Trainer', sub: 'Auswendig lernen', back: '/learn' }));
    const area = h('div');
    root.appendChild(area);
    const lastS = S.last != null ? D.sOf[S.last] : 1;
    // ohne Angaben in der Adresse: beim letzten Abschnitt weitermachen (oder beim nächsten, wenn er geschafft ist)
    const prev = S.hifz, sugg = q.get('s') || !prev ? null : (prev.done && Q.hifzNext(prev)) || prev;
    const cfg = {
      s: clamp(num(q.get('s'), sugg ? sugg.s : lastS || 1), 1, 114), from: num(q.get('from'), sugg ? sugg.from : 1), to: num(q.get('to'), sugg ? sugg.to : 5),
      rv: 3, rb: 2, level: 0, showDe: true, pos: 0, blk: 0
    };
    if (prev) { cfg.rv = prev.rv || 3; cfg.rb = prev.rb || 2; cfg.level = clamp(num(prev.level, 0), 0, 3); }
    const fit = () => { const n = D.S[cfg.s - 1].v; cfg.from = clamp(cfg.from, 1, n); cfg.to = clamp(cfg.to, cfg.from, Math.min(n, cfg.from + 79)); };
    fit();
    let offs = [];
    const GAPS = [['0', 'Keine Pause'], ['1', '1 Sekunde'], ['2', '2 Sekunden'], ['3', '3 Sekunden'], ['5', '5 Sekunden'], ['8', '8 Sekunden'], ['verse', 'So lang wie der Vers (zum Nachsprechen)']];
    const gapOf = () => { const g = String(S.settings.hifzGap || '0'); return g === 'verse' ? 'verse' : +g || 0; };

    const setup = () => {
      offs.forEach((f) => f()); offs = [];
      const sSel = h('select.field', surahOptions()); sSel.value = cfg.s;
      const from = h('input.field', { type: 'number', min: 1, inputmode: 'numeric' }); from.value = cfg.from;
      const to = h('input.field', { type: 'number', min: 1, inputmode: 'numeric' }); to.value = cfg.to;
      const sel = (opts, cur) => { const e = h('select.field', opts.map((v) => h('option', { value: v }, v + '×'))); e.value = cur; return e; };
      const rv = sel([1, 2, 3, 5, 7, 10, 20], cfg.rv), rb = sel([1, 2, 3, 5, 10], cfg.rb);
      const lvl = h('select.field', ['Alles sichtbar', 'Ein Drittel der Wörter verbergen', 'Zwei Drittel der Wörter verbergen', 'Alles verbergen (nur Hören)'].map((t, k) => h('option', { value: k }, t))); lvl.value = cfg.level;
      const gapSel = h('select.field', GAPS.map(([v, t]) => h('option', { value: v }, t))); gapSel.value = String(S.settings.hifzGap || '0');
      const auto = h('input.switch', { type: 'checkbox', role: 'switch', checked: !!S.settings.hifzAuto });
      const cont = S.hifz && !S.hifz.done ? Q.hifzCard() : null;
      const sync = () => { const n = D.S[+sSel.value - 1].v; from.max = to.max = n; if (+to.value > n) to.value = n; if (+from.value > n) from.value = 1; };
      sSel.addEventListener('change', () => { const f = Q.hifzFirst(+sSel.value); from.value = f.from; to.value = f.to; sync(); });   // gleich der erste Abschnitt, den man noch nicht kann
      sync();
      const go = () => {
        const n = D.S[+sSel.value - 1].v;
        cfg.s = +sSel.value; cfg.from = clamp(num(from.value, 1), 1, n); cfg.to = clamp(num(to.value, cfg.from), cfg.from, n);
        cfg.rv = +rv.value; cfg.rb = +rb.value; cfg.level = +lvl.value; cfg.pos = cfg.blk = 0; S.setSetting('hifzGap', gapSel.value); S.setSetting('hifzAuto', auto.checked);
        if (cfg.to - cfg.from > 79) { Q.toast('Bitte höchstens 80 Verse auf einmal wählen.'); return; }
        session();
      };
      area.replaceChildren(
        ...(cont ? [cont, h('div', { style: { height: '14px' } })] : []),
        h('div.card',
          h('p.muted', { style: { marginBottom: '12px', fontSize: '14.5px' } }, 'Wähle einen Abschnitt. Die App spielt jeden Vers mehrmals vor, dann den ganzen Block – du sprichst mit. Blende dabei nach und nach mehr Text aus.'),
          h('div.form-grid',
            h('div.full', h('label', 'Sure'), sSel),
            h('div', h('label', 'von Vers'), from), h('div', h('label', 'bis Vers'), to),
            h('div', h('label', 'Jeder Vers'), rv), h('div', h('label', 'Ganzer Abschnitt'), rb),
            h('div.full', h('label', 'Pause nach jedem Vers'), gapSel),
            h('div.full', h('label', 'Text'), lvl),
            h('div.full', h('label', 'Rezitator'), ui.reciterSelect(S.settings.reciter, (v) => S.setSetting('reciter', v)))),
          h('label.setrow', { style: { marginTop: '6px', paddingBottom: 0 } }, h('div.lbl', 'Schritt für Schritt verbergen', h('small', 'Nach jedem Durchgang des Abschnitts verschwinden mehr Wörter')), auto)),
        h('div.row.gap-s', { style: { marginTop: '14px' } },
          h('button.btn.primary.grow', { type: 'button', onclick: go }, Q.icon('play', 18), 'Training starten')),
        h('p.muted', { style: { fontSize: '13px', marginTop: '10px', textAlign: 'center' } }, 'Tipp: Der Rezitator „Al-Husary (Lehrmodus)“ spricht langsam und wiederholt – ideal zum Lernen.'),
        h('a.btn.block', { href: '#/learn/known', style: { marginTop: '14px' } }, Q.icon('check', 18), 'Was ich schon kann'));
    };

    const session = () => {
      const { s, from, to } = cfg;
      const a = D.idx(s, from), b = D.idx(s, to) + 1;
      const idxs = []; for (let i = a; i < b; i++) idxs.push(i);
      const els = {};
      const list = h('div.verses');
      const stat = h('div.hifz-status');
      let level = cfg.level, showDe = cfg.showDe;
      const buildVerse = (i) => {
        const r = D.ref(i);
        const el = h('article.verse', { id: 'h' + i },
          h('div.v-head', h('span.v-num', String(r.a)), h('div.v-actions', Q.iconBtn('play', 'Nur diesen Vers', () => Q.Player.play(Q.Player.items(i, i + 1, { bsmFirst: false }), { single: true, repeatVerse: 1, ctx: 'hifz-one' })))),
          maskedArabic(i, level), h('p.de-text', D.de[i]));
        els[i] = el; return el;
      };
      const drawList = () => { list.replaceChildren(...idxs.map(buildVerse)); list.classList.toggle('hide-de', !showDe); sync(); };
      const LV = ['Alles sichtbar', '1/3 verborgen', '2/3 verborgen', 'Alles verborgen'];
      const lvlLabel = h('b', LV[level]);
      const setLevel = (l) => { level = clamp(l, 0, 3); lvlLabel.textContent = LV[level]; drawList(); };

      // Steuerung als schwebende Leiste unten (wie der Mini-Player im Leser): bleibt beim Scrollen erreichbar
      const floatTitle = h('b', 'Hifz-Training'), floatSub = h('small', '');
      const ppBtn = h('button.icon-btn.play', { type: 'button', 'aria-label': 'Play/Pause', onclick: () => { if (Q.Player.active && Q.Player.opts.ctx === 'hifz') Q.Player.toggle(); else start(); } });
      const start = () => { Q.Player.play(idxs.map((i) => ({ i })), { start: cfg.pos, block: cfg.blk, repeatVerse: cfg.rv, repeatRange: cfg.rb, ctx: 'hifz', gap: gapOf() }); };
      const autoLevel = (blk) => { const l = clamp(cfg.level + blk, 0, 3); if (S.settings.hifzAuto && l > level) setLevel(l); };
      const knownBtn = h('button.chip', { type: 'button' }), a0 = a, b0 = b;
      const drawKnown = () => { const on = S.knownCount(a0, b0) === b0 - a0; knownBtn.classList.toggle('on', on); knownBtn.setAttribute('aria-pressed', on); knownBtn.replaceChildren(Q.icon('check', 16), 'Kann ich auswendig'); };
      knownBtn.addEventListener('click', () => S.setKnown(a0, b0, S.knownCount(a0, b0) < b0 - a0));
      drawKnown(); offs.push(Q.bus.on('known', drawKnown));
      let hl = null;
      function sync() {
        const P = Q.Player, mine = P.active && P.opts.ctx === 'hifz';
        const playing = mine && (P.state === 'playing' || P.state === 'loading');
        ppBtn.replaceChildren(Q.icon(playing ? 'pause' : 'play', 24)); ppBtn.classList.toggle('busy', mine && P.state === 'loading');
        if (hl) { hl.classList.remove('playing'); hl = null; }
        if (P.active && P.opts.ctx === 'hifz-cmp' && P.item) { // Vergleich mit der eigenen Aufnahme
          hl = els[P.item.i]; if (hl) hl.classList.add('playing');
          stat.textContent = 'Vergleich: Vers ' + D.ref(P.item.i).a + ' vom Rezitator – danach deine Aufnahme';
          return;
        }
        if (!mine || !P.item) { stat.textContent = 'Bereit: ' + idxs.length + ' ' + Q.plural(idxs.length, 'Vers', 'Verse') + ' · jeder ' + cfg.rv + '× · Abschnitt ' + cfg.rb + '×'; floatTitle.textContent = D.S[s - 1].tr + ' ' + s + ':' + from + (to > from ? '–' + to : ''); floatSub.textContent = cfg.pos || cfg.blk ? 'Weiter bei Vers ' + (from + cfg.pos) + ', Durchgang ' + (cfg.blk + 1) : 'Tippe auf Play zum Starten'; return; }
        const i = P.item.i; hl = els[i]; if (hl) hl.classList.add('playing');
        floatTitle.textContent = 'Vers ' + D.ref(i).a + ' (' + (P.pos + 1) + '/' + P.length + ')'; floatSub.textContent = 'Wiederholung ' + (P.rep + 1) + '/' + cfg.rv + ' · Abschnitt ' + (P.blk + 1) + '/' + cfg.rb;
        stat.replaceChildren(h('span', 'Vers ' + D.ref(i).a + ' (' + (P.pos + 1) + '/' + P.length + ')'), h('span', 'Wiederholung ' + (P.rep + 1) + '/' + cfg.rv), h('span', 'Abschnitt ' + (P.blk + 1) + '/' + cfg.rb));
      }
      offs.push(Q.bus.on('player', sync));
      offs.push(Q.bus.on('player:item', ({ item }) => {
        const P = Q.Player;
        if (item && P.opts.ctx === 'hifz') {   // Stand merken: später geht es genau hier weiter
          autoLevel(P.blk); cfg.pos = P.pos; cfg.blk = P.blk;
          S.setHifz({ s, from, to, rv: cfg.rv, rb: cfg.rb, level: cfg.level, pos: P.pos, blk: P.blk, done: false });
        }
      }));
      offs.push(Q.bus.on('player:item', ({ item }) => { sync(); if (item && els[item.i] && /^hifz(-cmp)?$/.test(Q.Player.opts.ctx) && S.settings.autoScroll) els[item.i].scrollIntoView({ block: 'center', behavior: 'smooth' }); }));
      offs.push(Q.bus.on('player:done', () => {
        if (Q.Player.opts.ctx !== 'hifz') return;
        S.bump('h', idxs.length);
        cfg.pos = cfg.blk = 0; S.setHifz({ pos: 0, blk: 0, done: true });
        const nx = Q.hifzNext(cfg), full = S.knownCount(a, b) === idxs.length;
        const once = (label, icon, fn) => { const x = h('button.btn.block', { type: 'button', onclick: () => { x.disabled = true; x.replaceChildren(Q.icon('check', 18), fn()); } }, Q.icon(icon, 18), label); return x; };
        const sh = Q.sheet({
          title: 'Abschnitt geschafft', cls: 'small',
          body: h('div.stack',
            h('p.confirm-text', D.S[s - 1].tr + ' ' + s + ':' + from + (to > from ? '–' + to : '') + ' ist ' + cfg.rb + '× komplett durchgelaufen.' + (full ? ' Du hast ihn schon als auswendig eingetragen.' : '')),
            full ? null : once('Kann ich auswendig', 'check', () => { S.setKnown(a, b, true); return 'Als auswendig eingetragen'; }),
            idxs.some((i) => !S.inLearn(i)) ? once('Zum Wiederholen vormerken', 'layers', () => { S.addToLearn(idxs); return 'In deinen Karteikarten'; }) : null),
          footer: [h('button.btn.ghost', { type: 'button', onclick: () => sh.close() }, 'Schließen'),
            nx ? h('button.btn.primary', { type: 'button', onclick: () => { sh.close(); Object.assign(cfg, nx, { pos: 0, blk: 0 }); offs.forEach((f) => f()); offs = []; session(); window.scrollTo(0, 0); } }, 'Weiter mit ' + nx.from + (nx.to > nx.from ? '–' + nx.to : ''))
              : h('button.btn.primary', { type: 'button', onclick: () => { sh.close(); Q.go('/learn/known'); } }, 'Zur Übersicht')]
        });
      }));

      const recCard = recorderCard(idxs, s + '-' + from + (to > from ? '-' + to : ''));
      offs.push(() => recCard.destroy());
      area.replaceChildren(
        h('div.card',
          h('div.row.between', h('div', h('b', D.S[s - 1].tr + ' · Vers ' + from + (to > from ? '–' + to : '')), h('div.muted', { style: { fontSize: '13px' } }, D.S[s - 1].de)),
            h('button.btn.small', { type: 'button', onclick: () => { Q.Player.stop(); setup(); } }, 'Ändern')),
          stat, h('div.chips', { style: { justifyContent: 'center', marginTop: '10px' } }, knownBtn),
          h('div.row.gap-s.lvl-row', { style: { marginTop: '14px', alignItems: 'center' } },
            h('button.btn.small', { type: 'button', 'aria-label': 'Weniger verbergen', onclick: () => setLevel(level - 1) }, Q.icon('eye', 16), 'Weniger'),
            h('div.grow', { style: { textAlign: 'center', fontSize: '14px' } }, lvlLabel),
            h('button.btn.small', { type: 'button', 'aria-label': 'Mehr verbergen', onclick: () => setLevel(level + 1) }, Q.icon('eye-off', 16), 'Mehr')),
          h('div.setrow', h('label.lbl', { for: 'hifz-gap' }, 'Pause nach jedem Vers'), (() => {
            const g = h('select.field', { id: 'hifz-gap', style: { maxWidth: '58%' } }, GAPS.map(([v, t]) => h('option', { value: v }, t))); g.value = String(S.settings.hifzGap || '0');
            g.addEventListener('change', () => { S.setSetting('hifzGap', g.value); if (Q.Player.opts.ctx === 'hifz') Q.Player.opts.gap = gapOf(); }); return g;
          })()),
          h('label.setrow', { style: { borderBottom: 0, paddingBottom: 0 } }, h('div.lbl', 'Übersetzung zeigen'), (() => { const i = h('input.switch', { type: 'checkbox', checked: showDe }); i.addEventListener('change', () => { showDe = i.checked; cfg.showDe = showDe; list.classList.toggle('hide-de', !showDe); }); return i; })()),
          h('p.muted', { style: { fontSize: '12.5px' } }, 'Tippe auf ein unscharfes Wort, um es kurz aufzudecken.')),
        h('div', { style: { height: '10px' } }), list,
        h('div', { style: { height: '14px' } }), recCard.el, h('div', { style: { height: '90px' } }));
      const bar = h('div.hifz-float', h('div.mini',
        h('div.mini-main', floatTitle, floatSub),
        Q.iconBtn('prev', 'Vorheriger Vers', () => Q.Player.prev()), ppBtn, Q.iconBtn('next', 'Nächster Vers', () => Q.Player.next())));
      document.body.appendChild(bar); offs.push(() => bar.remove());
      drawList();
    };
    setup();
    if (q.get('weiter') === '1' && prev && !prev.done) { cfg.pos = clamp(num(prev.pos, 0), 0, cfg.to - cfg.from); cfg.blk = clamp(num(prev.blk, 0), 0, cfg.rb - 1); session(); }
    else if (q.get('go') === '1') session();
    return { el: root, title: 'Hifz-Trainer – Koran', destroy: () => { offs.forEach((f) => f()); if (/^hifz/.test(Q.Player.opts.ctx)) Q.Player.stop(); } };
  };

  /* ====================================================================
     QUIZ
     ==================================================================== */
  /* Bereiche: {t:'s',a,b} Suren a–b · {t:'j',a,b} Juz a–b · {t:'v',s,a,b} Verse a–b einer Sure · {t:'l'} Lernliste */
  function poolFor(ranges) {
    const set = new Set();
    const add = (x, y) => { for (let i = x; i < y; i++) set.add(i); };
    for (const r of ranges) {
      if (r.t === 'l') Object.keys(S.srs).forEach((k) => set.add(+k));
      else if (r.t === 'k') S.knownList().forEach((i) => set.add(i));
      else if (r.t === 's') { for (let n = r.a; n <= r.b; n++) add(...D.surahRange(n)); }
      else if (r.t === 'j') { for (let n = r.a; n <= r.b; n++) add(...D.juzRange(n)); }
      else if (r.t === 'v') { const st = D.S[r.s - 1].start; add(st + r.a - 1, st + r.b); }
    }
    return Array.from(set);
  }
  /* Vers-Auswahl platzsparend speichern: [[Start, Anzahl], …] */
  const packPool = (pool) => {
    const out = [];
    for (const i of pool.slice().sort((a, b) => a - b)) { const l = out[out.length - 1]; if (l && l[0] + l[1] === i) l[1]++; else if (!l || l[0] + l[1] < i) out.push([i, 1]); }
    return out;
  };
  const unpackPool = (runs) => { const o = []; for (const [a, k] of runs) for (let j = 0; j < k; j++) if (a + j >= 0 && a + j < 6236) o.push(a + j); return o; };
  const dropRun = () => { if (S.state.quizRun) { delete S.state.quizRun; S.touch(); } };
  function rangeLabel(r) {
    if (r.t === 'l') return 'Meine Karteikarten';
    if (r.t === 'k') return 'Auswendig gelernt';
    if (r.t === 's') return r.a === r.b ? 'Sure ' + r.a + ' ' + D.S[r.a - 1].tr : 'Sure ' + r.a + '–' + r.b;
    if (r.t === 'j') return r.a === r.b ? 'Juz ' + r.a : 'Juz ' + r.a + '–' + r.b;
    return D.S[r.s - 1].tr + ' ' + r.s + ':' + r.a + (r.b > r.a ? '–' + r.b : '');
  }
  function nearest(correct, pool, n, keyFn, exclude = []) {
    const base = keyFn(correct);
    const ex = new Set([correct, ...exclude]);
    let c = pool.filter((i) => !ex.has(i));
    if (c.length < n + 3) c = c.concat(Q.shuffle(Array.from({ length: 6236 }, (_, k) => k)).slice(0, 80).filter((i) => !ex.has(i) && !c.includes(i)));
    c.sort((x, y) => Math.abs(keyFn(x) - base) - Math.abs(keyFn(y) - base) || 0);
    const top = Q.shuffle(c.slice(0, Math.max(n * 4, 12)));
    const out = [], seen = new Set([D.ar[correct]]); // kein falscher Vorschlag mit genau demselben Wortlaut wie die richtige Antwort
    for (const i of top) { const f = D.ar[i]; if (seen.has(f)) continue; seen.add(f); out.push(i); if (out.length === n) break; }
    return out;
  }
  /* Verse, deren Wortlaut im Koran mehrfach vorkommt (z. B. „فبأي آلاء ربكما تكذبان“), wären bei manchen Fragen mehrdeutig */
  let textCount = null, textSurahs = null;
  const countTexts = () => {
    textCount = new Map(); textSurahs = new Map();
    D.ar.forEach((t, i) => { textCount.set(t, (textCount.get(t) || 0) + 1); if (!textSurahs.has(t)) textSurahs.set(t, new Set()); textSurahs.get(t).add(D.sOf[i]); });
  };
  const unique = (i) => { if (!textCount) countTexts(); return textCount.get(D.ar[i]) === 1; };
  const inOneSurah = (i) => { if (!textSurahs) countTexts(); return textSurahs.get(D.ar[i]).size === 1; }; // Wortlaut steht nur in einer Sure

  function makeQuestion(kind, pool) {
    const short = pool.filter((i) => D.ar[i].length <= 170);
    const P = short.length >= 8 ? short : pool;
    // Vers für die Frage wählen: erst unter den kürzeren, dann im ganzen Bereich – null, wenn keiner passt
    const pickI = (filter, all) => {
      for (const src of all ? [pool] : [P, pool]) { const c = filter ? src.filter(filter) : src; if (c.length) return Q.pick(c); }
      return null;
    };
    if (kind === 'words') {
      const i = pickI((x) => D.words(x).length >= 3, true); // keine Obergrenze für die Länge des Verses
      if (i == null) return makeQuestion('trans', pool);
      const words = D.words(i);
      let sh = Q.shuffle(words.map((w, k) => k)); for (let t = 0; t < 10 && sh.every((x, j) => words[x] === words[j]); t++) sh = Q.shuffle(words.map((w, k) => k));
      return { kind, i, words, options: sh };
    }
    if (kind === 'order') {
      // 4 (bei kurzen Suren 3) Verse, die direkt aufeinander folgen und alle im Bereich liegen
      const inPool = new Set(pool);
      const ok = (st, k, maxLen) => { for (let j = 0; j < k; j++) { const x = st + j; if (!inPool.has(x) || D.sOf[x] !== D.sOf[st] || D.ar[x].length > maxLen) return false; } return true; };
      for (const [k, maxLen] of [[4, 110], [4, 200], [3, 200], [3, 400]]) {
        const starts = pool.filter((x) => ok(x, k, maxLen) && new Set(Array.from({ length: k }, (_, j) => D.foldAr(D.ar[x + j]))).size === k); // keine gleich lautenden Verse
        if (!starts.length) continue;
        const st = Q.pick(starts), ids = Array.from({ length: k }, (_, j) => st + j);
        let sh = Q.shuffle(ids.slice()); for (let t = 0; t < 10 && sh.every((x, j) => x === ids[j]); t++) sh = Q.shuffle(ids.slice());
        return { kind, i: st, ids, options: sh };
      }
      return makeQuestion('trans', pool); // Bereich zu klein für diese Frageart
    }
    if (kind === 'cloze') {
      const i = pickI((x) => D.words(x).length >= 4 && D.words(x).length <= 22);
      if (i == null) return makeQuestion('trans', pool); // nur ganz kurze Verse im Bereich
      const words = D.words(i); const cand = words.map((w, k) => k).filter((k) => D.foldAr(words[k]).length >= 3);
      const k = Q.pick(cand.length ? cand : words.map((w, kk) => kk));
      const answer = words[k], fa = D.foldAr(answer);
      const bag = []; for (const x of Q.shuffle(P).slice(0, 60)) for (const w of D.words(x)) { const f = D.foldAr(w); if (f !== fa && f.length >= 2 && Math.abs(f.length - fa.length) <= 2) bag.push(w); }
      const opts = [answer], seen = new Set([fa]);
      for (const w of Q.shuffle(bag)) { const f = D.foldAr(w); if (seen.has(f)) continue; seen.add(f); opts.push(w); if (opts.length === 4) break; }
      // sehr kleiner Bereich: Wörter aus dem ganzen Koran dazunehmen, nie zweimal dasselbe
      for (let t = 0; opts.length < 4 && t < 500; t++) { const w = Q.pick(D.words(Math.floor(Math.random() * 6236))), f = D.foldAr(w); if (f.length >= 2 && !seen.has(f)) { seen.add(f); opts.push(w); } }
      return { kind, i, words, k, options: Q.shuffle(opts), correct: answer, ar: true };
    }
    if (kind === 'next') {
      // nicht der letzte Vers einer Sure, und kein Vers, der wortgleich noch anderswo steht (sonst wäre die Antwort mehrdeutig)
      const hasNext = (x) => { const r = D.ref(x); return r.a < D.S[r.s - 1].v; };
      const i = pickI((x) => hasNext(x) && unique(x) && D.ar[x + 1].length <= 190) ?? pickI((x) => hasNext(x) && unique(x)) ?? pickI(hasNext);
      if (i == null) return makeQuestion('trans', pool); // Bereich enthält nur Schlussverse
      const opts = [i + 1, ...nearest(i + 1, P, 3, (x) => D.ar[x].length, [i])];
      return { kind, i, options: Q.shuffle(opts), correct: i + 1, ar: true, idxOpts: true };
    }
    if (kind === 'prev') {
      // nicht der erste Vers einer Sure, und ein Vers mit eindeutigem Wortlaut (sonst gäbe es mehrere richtige Vorgänger)
      const hasPrev = (x) => D.ref(x).a > 1;
      const i = pickI((x) => hasPrev(x) && unique(x) && D.ar[x - 1].length <= 190) ?? pickI((x) => hasPrev(x) && unique(x)) ?? pickI(hasPrev);
      if (i == null) return makeQuestion('trans', pool); // Bereich enthält nur Anfangsverse
      const opts = [i - 1, ...nearest(i - 1, P, 3, (x) => D.ar[x].length, [i])];
      return { kind, i, options: Q.shuffle(opts), correct: i - 1, ar: true, idxOpts: true };
    }
    if (kind === 'end') {
      // Vers in der Mitte teilen: Anfang zeigen, das passende Ende aussuchen
      const i = pickI((x) => D.words(x).length >= 6 && D.words(x).length <= 26) ?? pickI((x) => D.words(x).length >= 4, true);
      if (i == null) return makeQuestion('trans', pool);
      const half = (x) => Math.ceil(D.words(x).length / 2);
      const words = D.words(i), k = half(i);
      const answer = words.slice(k).join(' '), headF = D.foldAr(words.slice(0, k).join(' '));
      const opts = [answer], seen = new Set([D.foldAr(answer)]);
      const take = (cands) => {
        for (const x of cands) {
          if (opts.length === 4) return;
          const w = D.words(x); if (x === i || w.length < 4) continue;
          if (D.foldAr(w.slice(0, half(x)).join(' ')) === headF) continue; // gleicher Anfang → wäre auch richtig
          const e = w.slice(half(x)).join(' '), f = D.foldAr(e);
          if (seen.has(f) || Math.abs(w.length - half(x) - (words.length - k)) > 3) continue;
          seen.add(f); opts.push(e);
        }
      };
      take(Q.shuffle(P.slice()).slice(0, 200));
      take(Q.shuffle(Array.from({ length: 6236 }, (_, x) => x)).slice(0, 400));
      return { kind, i, head: words.slice(0, k).join(' '), options: Q.shuffle(opts), correct: answer, ar: true };
    }
    if (kind === 'meaning') {
      // umgekehrt zu „Übersetzung zuordnen“: arabischer Vers → welche deutsche Bedeutung?
      const i = pickI((x) => D.de[x].length < 200) ?? pickI(null);
      const opts = [i], seen = new Set([D.de[i]]);
      for (const x of nearest(i, P.filter((y) => D.de[y].length < 260), 8, (y) => D.de[y].length)) { if (seen.has(D.de[x])) continue; seen.add(D.de[x]); opts.push(x); if (opts.length === 4) break; }
      return { kind, i, options: Q.shuffle(opts), correct: i, idxOpts: true, deOpts: true };
    }
    if (kind === 'trans') {
      const i = pickI((x) => D.de[x].length < 240) ?? pickI(null);
      const opts = [i, ...nearest(i, P, 3, (x) => D.ar[x].length)];
      return { kind, i, options: Q.shuffle(opts), correct: i, ar: true, idxOpts: true };
    }
    // Sure erkennen / Hörquiz
    const i = pickI((x) => (D.ref(x).a > 1 || D.S[D.sOf[x] - 1].v < 8) && inOneSurah(x)) ?? pickI(null);
    const s = D.sOf[i];
    let sPool = Array.from(new Set(P.map((x) => D.sOf[x])));
    if (sPool.length < 4) sPool = sPool.concat(Q.shuffle(Array.from({ length: 114 }, (_, k) => k + 1)).slice(0, 8));
    const opts = [s]; for (const x of Q.shuffle(sPool)) { if (!opts.includes(x)) opts.push(x); if (opts.length === 4) break; }
    return { kind, i, options: Q.shuffle(opts), correct: s, surahOpts: true };
  }

  V.quiz = (query) => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Quiz', sub: 'Teste dein Wissen', back: '/learn' }));
    const area = h('div');
    root.appendChild(area);
    const KINDS = [['cloze', 'Wort ergänzen'], ['end', 'Vers weiterführen'], ['next', 'Nächster Vers'], ['prev', 'Vers davor'], ['trans', 'Übersetzung'], ['meaning', 'Bedeutung erkennen'], ['surah', 'Sure erkennen'], ['order', 'Verse ordnen'], ['words', 'Wörter ordnen'], ['listen', 'Hörquiz (mit Ton)']];
    const DEFAULT_MODES = ['cloze', 'end', 'next', 'prev', 'trans', 'meaning', 'surah', 'order', 'words'];
    // Neue Fragearten bei bestehender Auswahl einmal mit einschalten (quizKnown = Arten, die es beim letzten Speichern schon gab)
    if (Array.isArray(S.state.quizModes) && S.state.quizModes.length) {
      const known = Array.isArray(S.state.quizKnown) ? S.state.quizKnown : ['cloze', 'next', 'trans', 'surah', 'order', 'words', 'listen'];
      const fresh = DEFAULT_MODES.filter((m) => !known.includes(m) && !S.state.quizModes.includes(m));
      if (fresh.length) S.state.quizModes = KINDS.map((k) => k[0]).filter((m) => S.state.quizModes.includes(m) || fresh.includes(m));
    }
    if (!Array.isArray(S.state.quizKnown) || S.state.quizKnown.length !== KINDS.length) { S.state.quizKnown = KINDS.map((k) => k[0]); S.touch(); }
    const cfg = { modes: (Array.isArray(S.state.quizModes) && S.state.quizModes.length ? S.state.quizModes : DEFAULT_MODES).filter((m) => KINDS.some((k) => k[0] === m)), count: 10 };
    const draft = { type: 'v', a: 1, b: 1, surah: 2, va: 1, vb: 5 };
    /* Quizlisten: Alles, was man hinzufügt, landet in der gewählten Liste und bleibt dort gespeichert */
    const lists = () => (S.state.quizLists = S.state.quizLists || []);
    const newId = () => 'l' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36);
    lists().forEach((l) => { if (!l.id) l.id = newId(); });
    if (Array.isArray(S.state.quizSel) && S.state.quizSel.length) { // frühere „aktuelle Auswahl“ als eigene Liste übernehmen
      lists().unshift({ id: newId(), name: 'Meine Auswahl', ranges: S.state.quizSel }); S.state.quizActive = lists()[0].id;
    }
    S.state.quizSel = [];
    if (!lists().length) lists().push({ id: newId(), name: 'Meine Quizliste', ranges: [{ t: 's', a: 78, b: 114 }] });
    if (!lists().some((l) => l.id === S.state.quizActive)) S.state.quizActive = lists()[0].id;
    const active = () => lists().find((l) => l.id === S.state.quizActive);
    const keep = () => S.flush();
    const askName = (title, initial, done) => {
      const inp = h('input.field', { type: 'text', value: initial || '', placeholder: 'z. B. Meine Prüfung', maxlength: 40, 'aria-label': 'Name der Quizliste' });
      const ok = () => { const name = inp.value.trim(); if (!name) { inp.focus(); return; } sh.close(); done(name); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
      const sh = Q.sheet({ title, cls: 'small', body: [h('p', 'Wie soll die Liste heißen?'), inp],
        footer: [h('button.btn.ghost', { type: 'button', onclick: () => sh.close() }, 'Abbrechen'), h('button.btn.primary', { type: 'button', onclick: ok }, 'Speichern')] });
      setTimeout(() => inp.focus(), 100);
    };
    const numOpts = (max, pre) => Array.from({ length: max }, (_, k) => h('option', { value: k + 1 }, (pre || '') + (k + 1)));

    const setup = () => {
      const ranges = active().ranges; // die gewählte Quizliste – alles Folgende ändert sie direkt
      const chips = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', margin: '4px 0 12px' } },
        ranges.length ? ranges.map((r, k) => h('span.chip', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 6px 6px 12px', borderRadius: '999px', background: 'var(--surface-2, rgba(128,128,128,.15))', fontSize: '14px' } },
          rangeLabel(r), h('button.icon-btn', { type: 'button', 'aria-label': rangeLabel(r) + ' entfernen', style: { width: '28px', height: '28px' }, onclick: () => { ranges.splice(k, 1); keep(); setup(); } }, Q.icon('x', 14))))
          : h('span.muted', { style: { fontSize: '14px' } }, 'Noch nichts ausgewählt.'));
      const poolSize = poolFor(ranges).length;

      const quick = (label, r) => h('button.btn.small', { type: 'button', onclick: () => { ranges.push(r); keep(); setup(); } }, '+ ' + label);

      const type = h('select.field', [['v', 'Teil einer Sure (von Vers – bis Vers)'], ['s', 'Ganze Suren (von – bis)'], ['j', 'Ganze Juz (von – bis)']].map(([v, t]) => h('option', { value: v }, t))); type.value = draft.type;
      type.addEventListener('change', () => { draft.type = type.value; setup(); });
      const mk = (opts, key) => { const e = h('select.field', opts); e.value = draft[key]; e.addEventListener('change', () => { draft[key] = +e.value; if (draft.type !== 'v') { if (draft.b < draft.a && key === 'a') draft.b = draft.a; if (draft.b < draft.a && key === 'b') draft.a = draft.b; } if (key === 'surah') { draft.va = 1; draft.vb = D.S[draft.surah - 1].v; } setup(); }); return e; };
      let form;
      if (draft.type === 's') form = h('div.form-grid', h('div', h('label', 'von Sure'), mk(surahOptions(), 'a')), h('div', h('label', 'bis Sure'), mk(surahOptions(), 'b')));
      else if (draft.type === 'j') form = h('div.form-grid', h('div', h('label', 'von Juz'), mk(numOpts(30), 'a')), h('div', h('label', 'bis Juz'), mk(numOpts(30), 'b')));
      else {
        const v = D.S[draft.surah - 1].v; draft.vb = Math.min(draft.vb, v); draft.va = Math.min(draft.va, v);
        form = h('div.form-grid', h('div.full', h('label', 'Sure'), mk(surahOptions(), 'surah')), h('div', h('label', 'von Vers'), mk(numOpts(v), 'va')), h('div', h('label', 'bis Vers'), mk(numOpts(v), 'vb')));
      }
      const addBtn = h('button.btn.block', { type: 'button', style: { marginTop: '10px' }, onclick: () => {
        if (draft.type === 'v') { const a = Math.min(draft.va, draft.vb), b = Math.max(draft.va, draft.vb); ranges.push({ t: 'v', s: draft.surah, a, b }); }
        else ranges.push({ t: draft.type, a: Math.min(draft.a, draft.b), b: Math.max(draft.a, draft.b) });
        keep(); setup();
      } }, Q.icon('plus', 18), 'Zur Liste hinzufügen');

      // Listenverwaltung
      const sel = h('select.field', { 'aria-label': 'Quizliste wählen' }, lists().map((l) => h('option', { value: l.id }, l.name + ' (' + poolFor(l.ranges).length + ' ' + Q.plural(poolFor(l.ranges).length, 'Vers', 'Verse') + ')')));
      sel.value = S.state.quizActive;
      sel.addEventListener('change', () => { S.state.quizActive = sel.value; keep(); setup(); });
      const listBtns = h('div.row.gap-s', { style: { flexWrap: 'wrap', marginTop: '8px' } },
        h('button.btn.small', { type: 'button', onclick: () => askName('Neue Quizliste', '', (name) => { const l = { id: newId(), name, ranges: [] }; lists().push(l); S.state.quizActive = l.id; keep(); setup(); }) }, Q.icon('plus', 14), 'Neue Liste'),
        h('button.btn.small', { type: 'button', onclick: () => askName('Liste umbenennen', active().name, (name) => { active().name = name; keep(); setup(); }) }, Q.icon('edit', 14), 'Umbenennen'),
        lists().length > 1 ? h('button.btn.small.ghost', { type: 'button', onclick: async () => {
          const l = active(); if (!(await Q.confirm('Quizliste „' + l.name + '“ mit ihren ' + l.ranges.length + ' Bereichen löschen?', { ok: 'Löschen', danger: true }))) return;
          lists().splice(lists().indexOf(l), 1); S.state.quizActive = lists()[0].id; keep(); setup();
        } }, Q.icon('trash', 14), 'Liste löschen') : null);
      const modeBoxes = KINDS.map(([v, t]) => {
        const b = h('button.chip', { type: 'button' });
        const draw = () => { const on = cfg.modes.includes(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.replaceChildren(Q.icon(on ? 'check' : 'plus', 15), t); };
        b.addEventListener('click', () => { const on = cfg.modes.includes(v); cfg.modes = KINDS.map((k) => k[0]).filter((m) => (m === v ? !on : cfg.modes.includes(m))); S.state.quizModes = cfg.modes; S.flush(); draw(); });
        draw(); return b;
      });
      const cnt = h('select.field', [5, 10, 20, 30, 50].map((v) => h('option', { value: v }, v + ' Fragen'))); cnt.value = cfg.count;
      const go = () => {
        cfg.count = +cnt.value;
        const pool = poolFor(ranges);
        if (pool.length < (cfg.modes.length && cfg.modes.every((m) => m === 'words') ? 1 : 4)) { Q.toast(ranges.some((r) => r.t === 'l' || r.t === 'k') && pool.length ? 'Zu wenige Verse – wähle einen größeren Bereich.' : 'Bitte wähle einen Bereich mit mehr Versen.'); return; }
        if (!cfg.modes.length) { Q.toast('Wähle mindestens eine Fragenart aus.'); return; }
        if (new Set(pool.map((x) => D.sOf[x])).size === 1 && !cfg.modes.some((m) => m !== 'surah' && m !== 'listen')) { Q.toast('Dein Bereich liegt nur in einer Sure – „Sure erkennen“ ergibt hier keinen Sinn. Wähle eine andere Fragenart oder mehr Suren.', { ms: 6000 }); return; }
        play(pool);
      };
      area.replaceChildren(
        h('div.card.quiz-start',
          h('div.form-grid', h('div', h('label', 'Anzahl'), cnt), h('div', h('label', 'Quizliste'), sel)),
          h('button.btn.primary.block', { type: 'button', style: { marginTop: '14px' }, onclick: go }, Q.icon('play', 18), 'Quiz starten')),
        knownCard(),
        ...(S.state.quiz.played ? [h('p.muted', { style: { textAlign: 'center', fontSize: '13px', marginTop: '12px' } }, S.state.quiz.played + ' Quizze gespielt · Bestleistung ' + S.state.quiz.best + ' % · Trefferquote ' + Math.round((100 * S.state.quiz.correct) / Math.max(1, S.state.quiz.total)) + ' %')] : []),
        ui.sec('Fragenarten'),
        h('div.card', h('p.muted', { style: { fontSize: '13px', margin: '2px 0 10px' } }, 'Tippe an, was drankommen soll – alles mit Haken wird gemischt.'), h('div.chips.mode-chips', ...modeBoxes)),
        ui.sec('Quizliste'),
        h('div.card', h('b', { style: { fontSize: '17px' } }, active().name), h('p.muted', { style: { fontSize: '13px', margin: '2px 0 8px' } }, 'Alles, was du auswählst, wird automatisch in dieser Liste gespeichert. Du kannst mehrere Listen anlegen und jederzeit oben wechseln.'), listBtns,
          h('div', { style: { height: '14px' } }), h('b', { style: { fontSize: '14px' } }, 'Inhalt der Liste'), h('div', { style: { height: '6px' } }), chips,
          h('small.muted', poolSize + ' ' + Q.plural(poolSize, 'Vers', 'Verse') + ' in der Auswahl'),
          h('div.row.gap-s', { style: { flexWrap: 'wrap', margin: '10px 0' } }, quick('Juz Amma', { t: 's', a: 78, b: 114 }), quick('Kurze Suren', { t: 's', a: 100, b: 114 }), quick('Karteikarten', { t: 'l' }), S.knownCount() ? quick('Auswendig gelernt', { t: 'k' }) : null, quick('Ganzer Koran', { t: 's', a: 1, b: 114 }),
            ranges.length ? h('button.btn.small.ghost', { type: 'button', onclick: () => { ranges.length = 0; keep(); setup(); } }, 'Leeren') : null)),
        ui.sec('Zur Liste hinzufügen'),
        h('div.card', h('div.form-grid', h('div.full', h('label', 'Art'), type), h('div.full', form)), addBtn));
    };

    /* Auswendig Gelerntes prüfen: eigene Auswahl, Fehler kommen von selbst in die Karteikarten */
    const testKnown = () => {
      const pool = S.knownList();
      if (pool.length < 4) { Q.toast('Trage zuerst mindestens 4 Verse unter „Auswendig gelernt“ ein.'); return false; }
      if (!cfg.modes.length) cfg.modes = DEFAULT_MODES.slice();
      play(pool, null, true); return true;
    };
    const knownCard = () => {
      const c = S.knownCount();
      return h('div.card.known-quiz', h('div.row', { style: { gap: '14px' } }, h('div.plan-ic', Q.icon('check', 22)),
        h('div.grow', h('b', 'Sitzt es noch?'), h('p.muted', c >= 4 ? 'Fragen nur aus deinen ' + Q.viz.fmtN(c) + ' auswendig gelernten Versen. Fehler kommen in die Karteikarten.' : 'Trage ein, was du auswendig kannst – dann fragt dich die App gezielt ab.'))),
        c >= 4 ? h('button.btn.block', { type: 'button', style: { marginTop: '12px' }, onclick: testKnown }, Q.icon('target', 18), 'Auswendiges prüfen')
          : h('a.btn.block', { href: '#/learn/known', style: { marginTop: '12px' } }, 'Verse eintragen'));
    };

    const play = (pool, rs, onlyKnown) => { // rs: gemerkter Stand, wenn man aus dem Leser zum Quiz zurückkommt
      const oneSurah = new Set(pool.map((x) => D.sOf[x])).size === 1; // bei nur einer Sure wäre „Sure erkennen“ sinnlos
      let kinds = rs ? rs.kinds : cfg.modes.filter((m) => !(oneSurah && (m === 'surah' || m === 'listen')));
      if (!kinds.length) kinds = ['trans', 'meaning'];   // z. B. „Falsche nochmal üben“ mit nur einer Sure und nur „Sure erkennen“
      let n = rs ? rs.n : 0, score = rs ? rs.score : 0, bonus = rs ? rs.bonus : 0; const wrong = rs ? rs.wrong.slice() : [];
      const known = rs ? !!rs.known : !!onlyKnown;
      const miss = (ids) => { wrong.push(...ids); if (known) S.recall(ids); };
      let cur = null; // aktuelle Frage samt Antwort – für „Zurück aus dem Leser“
      const order = rs ? rs.order : Q.shuffle(kinds.map((_, k) => k)).concat(Q.shuffle(kinds.map((_, k) => k)), Q.shuffle(kinds.map((_, k) => k)), Q.shuffle(kinds.map((_, k) => k)), Q.shuffle(kinds.map((_, k) => k)));
      const nextQ = () => {
        if (n >= cfg.count) return result();
        const kind = kinds[order[n % order.length]];
        const qn = makeQuestion(kind === 'listen' ? 'surah' : kind, pool); if (kind === 'listen') qn.kind = 'listen';
        n++; show(qn);
        window.scrollTo(0, 0); // neue Frage immer von oben
      };
      /* Vers/Verse im Quiz anhören (bei Bedarf) */
      // zweites Antippen beendet das Abspielen wieder
      const playToggle = (idxs) => {
        const P = Q.Player;
        if (P.state === 'playing' && !P.el.paused && P.opts.ctx === 'quiz' && P.item && P.item.i === idxs[0] && !P.item.bsm) { P.stop(); return; } // nur während des Abspielens beendet das Antippen (beim Laden startet es neu – sonst wirkt ein zweites Tippen wie „geht nicht“)
        P.play(idxs.map((i) => ({ i })), { single: idxs.length === 1, repeatVerse: 1, ctx: 'quiz' });
      };
      // Stand merken: beim Wiederöffnen des Quiz (über das Menü unten, Zurück oder nach einem Neustart der App) geht es genau hier weiter
      const packed = packPool(pool);
      const save = () => {
        if (!cur) return;
        S.state.quizRun = { v: 1, pool: packed, count: cfg.count, kinds, order, n, score, bonus, wrong: wrong.slice(), known, qn: cur.qn, view: cur.view };
        S.touch();
      };
      const restartBtn = () => h('div', { style: { textAlign: 'center', marginTop: '16px' } },
        h('button.btn.small.ghost', { type: 'button', onclick: async () => {
          if (!(await Q.confirm('Das laufende Quiz beenden und neu beginnen? Dein bisheriger Stand geht verloren.', { ok: 'Neu beginnen', title: 'Quiz neu beginnen?' }))) return;
          dropRun(); if (Q.Player.opts.ctx === 'quiz') Q.Player.stop(); setup();
        } }, Q.icon('refresh', 16), 'Quiz beenden / neu beginnen'));
      const refLink = (idxs, text) => h('a', { href: '#/read/' + D.ref(idxs[0]).s + '/' + D.ref(idxs[0]).a, style: { textDecoration: 'underline' }, onclick: save }, text);
      // Verse, die man nicht gut kann, gleich in die Karteikarten übernehmen (nochmal tippen = wieder entfernen)
      const cardBtn = (idxs) => {
        const b = h('button.btn.small', { type: 'button', style: { marginTop: '10px' } });
        const draw = () => { const all = idxs.every((x) => S.inLearn(x)); b.replaceChildren(Q.icon(all ? 'check' : 'layers', 16), all ? 'In den Karteikarten' : 'Zu den Karteikarten'); b.classList.toggle('primary', all); };
        b.addEventListener('click', () => {
          if (idxs.every((x) => S.inLearn(x))) { S.removeFromLearn(idxs); Q.toast('Aus den Karteikarten entfernt.'); }
          else { const k = S.addToLearn(idxs); Q.toast(k + ' ' + Q.plural(k, 'Vers', 'Verse') + ' zu den Karteikarten hinzugefügt.'); }
          draw();
        });
        draw(); return b;
      };
      const listen = (idxs, label) => h('button.btn.small', { type: 'button', style: { marginTop: '10px' }, onclick: () => playToggle(idxs) }, Q.icon('headphones', 16), label || 'Anhören');
      const showOrder = (qn, rs2) => {
        const isWords = qn.kind === 'words';
        const ids = isWords ? qn.words.map((w, k) => k) : qn.ids, r = D.ref(qn.i), su = D.S[r.s - 1];
        const textOf = (key) => (isWords ? qn.words[key] : D.ar[key]);
        const right = (key, k) => textOf(key) === textOf(ids[k]); // gleiche Wörter dürfen vertauscht stehen
        let mistakes = 0, done = false, hintShown = false;
        let lastDropped = null; // zuletzt eingefügtes Wort (dahinter steht ein schwacher Strich: hier geht es weiter)
        const cursor = h('div', { 'aria-hidden': 'true', style: { position: 'absolute', width: '5px', borderRadius: '3px', background: 'var(--primary)', boxShadow: '0 0 0 2px color-mix(in srgb, var(--primary) 25%, transparent)', pointerEvents: 'none', display: 'none', opacity: '.4' } }); // gleiche Form wie der Strich beim Ziehen, aber schwächer gefärbt
        const placeCursor = () => {
          if (!lastDropped || !lastDropped.isConnected) { cursor.style.display = 'none'; return; }
          // offset*-Werte ignorieren laufende Gleit-Animationen – so sitzt der Strich immer exakt an der Layout-Position
          const w = lastDropped;
          Object.assign(cursor.style, { display: '', left: w.offsetLeft - 2.5 + 'px', top: w.offsetTop + 'px', height: w.offsetHeight + 'px' }); // Wörter laufen nach links weiter
        };
        const hintBox = h('div', { style: { marginTop: '8px' } });
        if (isWords) {
          const showHint = () => { hintShown = true; hintBox.replaceChildren(h('p', { style: { fontSize: '15px', margin: '0' } }, '„' + D.de[qn.i] + '“')); };
          hintBox.appendChild(h('button.btn.small', { type: 'button', onclick: showHint }, Q.icon('eye', 16), 'Übersetzung anzeigen (dann kein Bonuspunkt)'));
        }
        const head = h('div.session-head', ui.bar((n - 1) / cfg.count), h('small', n + ' / ' + cfg.count));
        const prompt = h('div.q-prompt', h('small', isWords ? 'Bringe die Wörter dieses Verses in die richtige Reihenfolge: Ziehe sie mit dem Finger nach oben oder unten und tippe dann auf „Prüfen“.' : 'Bringe die Verse in die richtige Reihenfolge: Ziehe sie mit dem Finger nach oben oder unten – oder genau auf einen anderen Vers, dann tauschen beide die Plätze. Tippe dann auf „Prüfen“.'),
          h('p.muted', { style: { fontSize: '13px', margin: '4px 0 0' } }, isWords ? 'Aus ' + su.tr + ' (' + su.n + '), Vers ' + r.a : 'Aus ' + su.tr + ' (' + su.n + ')'), isWords ? hintBox : null);
        const list = h('div.opts', isWords ? { style: { display: 'flex', flexWrap: 'wrap', direction: 'rtl', gap: '0', alignItems: 'stretch', position: 'relative' } } : null), fb = h('div'), actions = h('div');
        if (isWords) { list.appendChild(cursor); if (window.ResizeObserver) new ResizeObserver(placeCursor).observe(list); }
        const items = () => Array.from(list.children).filter((x) => x.dataset && x.dataset.v !== undefined);
        const clearMarks = () => items().forEach((e) => e.classList.remove('ok', 'bad'));
        
        qn.options.forEach((o) => {
          const hear = h('button', { type: 'button', 'aria-label': 'Vers anhören', style: { background: 'none', border: 0, padding: '12px 14px', margin: '-12px -6px -12px 0', color: 'var(--primary)', display: 'inline-flex', verticalAlign: 'middle' }, onclick: () => playToggle([o]) }, Q.icon('headphones', 20));
          const row = h('div.opt.ar-opt', { dataset: { v: o }, style: { cursor: 'grab', touchAction: 'none', userSelect: 'none', direction: 'ltr', justifyContent: isWords ? 'center' : 'space-between', gap: '8px', padding: isWords ? '2px 16px' : '12px 14px', lineHeight: 2.1, flex: isWords ? '0 0 auto' : undefined } },
            h('span', { lang: 'ar', dir: 'rtl', style: { flex: isWords ? '0 1 auto' : '1 1 0', minWidth: 0, textAlign: isWords ? 'center' : 'right', overflowWrap: 'anywhere' } }, textOf(o), isWords ? null : hear)); // Kopfhörer direkt hinter dem letzten Wort
          row.addEventListener('pointerdown', (e) => {
            if (done || e.button > 0 || e.target.closest('button')) return;
            e.preventDefault(); clearMarks();
            list.setPointerCapture(e.pointerId); // die Liste bleibt stehen, auch wenn das Element im Dokument verschoben wird
            const rb0 = row.getBoundingClientRect(), grab = e.clientY - rb0.top, gx = e.clientX - rb0.left; // wo der Finger auf der Karte liegt
            let lastY = e.clientY, lastX = e.clientX, raf = 0, drop = null;
            row.style.boxShadow = '0 8px 22px rgba(0,0,0,.25)'; row.style.borderColor = 'var(--primary)'; row.style.position = 'relative'; row.style.zIndex = 2; row.style.cursor = 'grabbing'; row.style.opacity = '.82';
            // Die anderen bleiben beim Ziehen ruhig stehen; ein Strich zeigt, wohin die Karte fällt
            const mark = h('div', { 'aria-hidden': 'true', style: { position: 'absolute', borderRadius: '3px', background: 'var(--primary)', boxShadow: '0 0 0 2px color-mix(in srgb, var(--primary) 25%, transparent)', pointerEvents: 'none', zIndex: 3, transition: 'left .08s, top .08s, height .08s, width .08s' } });
            list.style.position = 'relative'; list.appendChild(mark);
            const place = () => { // Karte folgt dem Finger stufenlos
              row.style.transform = '';
              const b = row.getBoundingClientRect();
              row.style.transform = 'translate(' + (isWords ? lastX - gx - b.left : 0) + 'px,' + (lastY - grab - b.top) + 'px)';
            };
            const target = () => {
              const cx = lastX - gx + row.offsetWidth / 2, cy = lastY - grab + row.offsetHeight / 2;
              let best = null, bd = Infinity;
              for (const sib of items()) {
                if (sib === row) continue;
                const b = sib.getBoundingClientRect(), d = Math.hypot(isWords ? cx - (b.left + b.right) / 2 : 0, (cy - (b.top + b.bottom) / 2) * (isWords ? 2.5 : 1));
                if (d < bd) { bd = d; best = sib; }
              }
              if (!best) { drop = null; return; }
              const b = best.getBoundingClientRect(), lr = list.getBoundingClientRect();
              const before = isWords ? cx > (b.left + b.right) / 2 : cy < (b.top + b.bottom) / 2; // Wörter laufen von rechts nach links: „davor“ = rechts vom Nachbarn
              // Wort genau auf ein anderes gezogen (Mitte auf Mitte)? Dann werden beide vertauscht – der Rahmen mit ⇄ zeigt das an
              // Verse: Karte mittig auf eine andere gezogen (mittlere Hälfte der Höhe) – ebenfalls tauschen
              const swap = isWords ? Math.abs(cx - (b.left + b.right) / 2) < b.width * 0.28 && Math.abs(cy - (b.top + b.bottom) / 2) < b.height * 0.35
                : Math.abs(cy - (b.top + b.bottom) / 2) < b.height * 0.25;
              drop = { sib: best, before, swap };
              Object.assign(mark.style, swap ? { background: 'color-mix(in srgb, var(--primary) 20%, transparent)', border: '3px solid var(--primary)', borderRadius: isWords ? '18px' : '14px', boxShadow: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', fontSize: '26px', fontWeight: 700, boxSizing: 'border-box' }
                : { background: 'var(--primary)', border: '0', borderRadius: '3px', boxShadow: '0 0 0 2px color-mix(in srgb, var(--primary) 25%, transparent)', display: 'block', color: '' });
              mark.textContent = swap ? '⇄' : '';
              if (swap) { mark.style.width = b.width + 'px'; mark.style.height = b.height + 'px'; mark.style.left = b.left - lr.left + 'px'; mark.style.top = b.top - lr.top + 'px'; }
              else if (isWords) { mark.style.width = '5px'; mark.style.height = b.height + 'px'; mark.style.top = b.top - lr.top + 'px'; mark.style.left = (before ? b.right : b.left) - lr.left - 2.5 + 'px'; }
              else { mark.style.height = '5px'; mark.style.width = b.width + 'px'; mark.style.left = b.left - lr.left + 'px'; mark.style.top = (before ? b.top - 5 : b.bottom + 5) - lr.top - 2.5 + 'px'; }
            };
            const update = () => { place(); target(); };
            const edge = () => { // am Bildschirmrand: Seite mitscrollen
              const zone = 110, top = zone, bottom = window.innerHeight - zone;
              let v = 0;
              if (lastY < top) v = -Math.min(22, (top - lastY) / 4 + 2); else if (lastY > bottom) v = Math.min(22, (lastY - bottom) / 4 + 2);
              if (v) { const before = window.scrollY; window.scrollBy(0, v); if (window.scrollY !== before) update(); }
              raf = requestAnimationFrame(edge);
            };
            const onMove = (ev) => { lastY = ev.clientY; lastX = ev.clientX; update(); };
            const end = () => {
              cancelAnimationFrame(raf);
              list.removeEventListener('pointermove', onMove); list.removeEventListener('pointerup', end); list.removeEventListener('pointercancel', end);
              // jetzt fällt die Karte an die markierte Stelle, die übrigen rücken gleitend nach
              const sibs = items().filter((x) => x !== row), old = new Map(sibs.map((x) => [x, x.getBoundingClientRect()]));
              const from = row.getBoundingClientRect(); row.style.transform = '';
              const order0 = items();
              if (drop && drop.swap) { // beide Wörter bzw. Verse tauschen ihre Plätze
                const ord = order0.slice(), a = ord.indexOf(row), c = ord.indexOf(drop.sib);
                ord[a] = drop.sib; ord[c] = row; ord.forEach((x) => list.appendChild(x));
              } else if (drop) list.insertBefore(row, drop.before ? drop.sib : drop.sib.nextElementSibling);
              if (isWords && items().some((x, k) => x !== order0[k])) lastDropped = row; // Strich nur, wenn das Wort wirklich verschoben wurde
              mark.remove(); if (!isWords) list.style.position = '';
              if (isWords) placeCursor();
              const glide = (el, o) => { const n2 = el.getBoundingClientRect(), dx = o.left - n2.left, dy = o.top - n2.top; if (dx || dy) el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' }); };
              sibs.forEach((x) => glide(x, old.get(x))); glide(row, from);
              row.style.boxShadow = ''; row.style.borderColor = ''; row.style.position = ''; row.style.zIndex = ''; row.style.cursor = 'grab'; row.style.opacity = '';
            };
            list.addEventListener('pointermove', onMove); list.addEventListener('pointerup', end); list.addEventListener('pointercancel', end);
            raf = requestAnimationFrame(edge);
          });
          list.appendChild(row);
        });

        const finish = (solved, replay) => {
          done = true; lastDropped = null; cursor.style.display = 'none';
          items().forEach((e) => { e.style.touchAction = 'auto'; e.style.cursor = 'default'; }); // gelöst: nichts bewegt sich mehr, also darf die Seite überall scrollen
          const bonusNow = isWords && solved && !mistakes && !hintShown;
          if (!replay) { if (solved && !mistakes) score++; else miss(isWords ? [qn.i] : ids); if (bonusNow) bonus++; }
          cur = { qn, view: { keys: items().map((e) => +e.dataset.v), solved, mistakes, hintShown } }; save();
          if (isWords) hintBox.replaceChildren(h('p', { style: { fontSize: '15px', margin: '0' } }, '„' + D.de[qn.i] + '“'));
          if (!replay) S.recordAnswer(qn.kind, solved && !mistakes);
          actions.replaceChildren();
          fb.className = 'q-done' + (solved ? '' : ' wrong');
          fb.replaceChildren(
            h('div.notice' + (solved ? '.good' : '.warn'),
              bonusNow ? h('b', '⭐ Bonuspunkt – ohne Übersetzung gelöst! ') : null,
              h('b', !solved ? (isWords ? 'So lautet der Vers. ' : 'Hier die richtige Reihenfolge. ') : mistakes ? 'Geschafft – mit ' + mistakes + ' ' + Q.plural(mistakes, 'Fehlversuch', 'Fehlversuchen') + '. ' : 'Richtig! '),
              refLink(isWords ? [qn.i] : ids, su.tr + ' ' + r.s + ':' + r.a + (isWords ? '' : '–' + (r.a + ids.length - 1)))),
            h('div.row.gap-s', { style: { flexWrap: 'wrap' } }, listen(isWords ? [qn.i] : ids), cardBtn(isWords ? [qn.i] : ids)),
            h('button.btn.primary.block', { type: 'button', onclick: nextQ }, n >= cfg.count ? 'Ergebnis ansehen' : 'Weiter', Q.icon('right', 18)));
        };
        const check = () => {
          const cur = items().map((e) => +e.dataset.v);
          items().forEach((e, k) => e.classList.add(right(+e.dataset.v, k) ? 'ok' : 'bad'));
          if (cur.every((x, k) => right(x, k))) return finish(true);
          mistakes++;
          fb.replaceChildren(h('div.notice.warn', { style: { marginTop: '12px' } }, 'Noch nicht ganz – die roten Zeilen stehen an der falschen Stelle. Verschiebe sie und prüfe nochmal.'));
          if (mistakes >= 2 && !actions.querySelector('.show-sol')) actions.appendChild(h('button.btn.block.ghost.show-sol', { type: 'button', style: { marginTop: '8px' }, onclick: () => {
            ids.forEach((id) => list.appendChild(items().find((e) => +e.dataset.v === id)));
            clearMarks(); items().forEach((e) => e.classList.add('ok')); finish(false); // die Lösung ist grün, nicht rot
          } }, 'Lösung zeigen'));
        };
        actions.appendChild(h('button.btn.primary.block', { type: 'button', style: { marginTop: '12px' }, onclick: check }, Q.icon('check', 18), 'Prüfen'));
        area.replaceChildren(head, h('div.card', prompt, list), actions, fb, restartBtn());
        if (rs2) { // Rückkehr aus dem Leser: gelösten Zustand wiederherstellen (ohne erneut zu werten)
          rs2.keys.forEach((k) => list.appendChild(items().find((e) => +e.dataset.v === k)));
          mistakes = rs2.mistakes; hintShown = rs2.hintShown;
          items().forEach((e, k) => e.classList.add(right(+e.dataset.v, k) ? 'ok' : 'bad'));
          finish(rs2.solved, true);
        }
      };
      const show = (qn, view) => {
        if (!view || view.chosen === undefined) cur = { qn, view: null }; save();
        if (qn.kind === 'order' || qn.kind === 'words') return showOrder(qn, view);
        const i = qn.i, r = D.ref(i), s = D.S[r.s - 1];
        const head = h('div.session-head', ui.bar((n - 1) / cfg.count), h('small', n + ' / ' + cfg.count));
        let prompt;
        if (qn.kind === 'cloze') {
          prompt = h('div.q-prompt', h('small', 'Welches Wort fehlt?'), h('p.ar-big', { lang: 'ar', dir: 'rtl' }, qn.words.map((w, k) => (k === qn.k ? h('span.gap', w) : w)).flatMap((x) => [x, ' '])));
        } else if (qn.kind === 'next') {
          prompt = h('div.q-prompt', h('small', 'Welcher Vers folgt auf diesen?'), h('p.ar-big', { lang: 'ar', dir: 'rtl' }, D.ar[i]));
        } else if (qn.kind === 'prev') {
          prompt = h('div.q-prompt', h('small', 'Welcher Vers steht direkt vor diesem?'), h('p.ar-big', { lang: 'ar', dir: 'rtl' }, D.ar[i]));
        } else if (qn.kind === 'end') {
          prompt = h('div.q-prompt', h('small', 'Wie geht der Vers weiter?'), h('p.ar-big', { lang: 'ar', dir: 'rtl' }, qn.head + ' …'));
        } else if (qn.kind === 'meaning') {
          prompt = h('div.q-prompt', h('small', 'Was bedeutet dieser Vers?'), h('p.ar-big', { lang: 'ar', dir: 'rtl' }, D.ar[i]));
        } else if (qn.kind === 'trans') {
          prompt = h('div.q-prompt', h('small', 'Welcher Vers hat diese Bedeutung?'), h('p', { style: { fontSize: '19px', lineHeight: 1.5, marginTop: '8px' } }, '„' + D.de[i] + '“'));
        } else if (qn.kind === 'surah') {
          prompt = h('div.q-prompt', h('small', 'Aus welcher Sure stammt dieser Vers?'), h('p.ar-big', { lang: 'ar', dir: 'rtl' }, D.ar[i]));
        } else {
          prompt = h('div.q-prompt', h('small', 'Hör zu – aus welcher Sure stammt dieser Vers?'),
            h('div.ctrl', h('button.btn.primary', { type: 'button', onclick: () => Q.Player.play([{ i }], { single: true, repeatVerse: 1, ctx: 'quiz' }) }, Q.icon('play', 18), 'Abspielen')));
          if (!view) Q.Player.play([{ i }], { single: true, repeatVerse: 1, ctx: 'quiz' }); // direkt im Antippen starten – so erlaubt es auch das iPhone
        }
        if (['cloze', 'next', 'prev', 'surah', 'meaning'].includes(qn.kind)) prompt.appendChild(listen([i]));
        const opts = h('div.opts');
        const fb = h('div');
        let replayAnswer = null;
        qn.options.forEach((o) => {
          const label = qn.surahOpts ? D.S[o - 1].n + '. ' + D.S[o - 1].tr + ' · ' + D.S[o - 1].de : qn.deOpts ? '„' + D.de[o] + '“' : qn.idxOpts ? D.ar[o] : o;
          const b = h('button.opt' + (qn.ar && !qn.surahOpts ? '.ar-opt' : ''), { type: 'button', lang: qn.ar && !qn.surahOpts ? 'ar' : undefined, dataset: { v: o } }, label);
          const answer = (replay) => {
            const ok = o === qn.correct;
            const both = qn.kind === 'next' ? [i, i + 1] : qn.kind === 'prev' ? [i - 1, i] : [i];
            if (!replay) { if (ok) score++; else miss([i]); S.recordAnswer(qn.kind, ok); }
            cur = { qn, view: { chosen: o } }; save();
            Q.Player.opts.ctx === 'quiz' && Q.Player.stop();
            const pBtn = prompt.querySelector('button'); if (pBtn) pBtn.remove(); // nur ein Abspielknopf: unten bei der Antwort
            opts.querySelectorAll('.opt').forEach((x) => { x.disabled = true; if (+x.dataset.v === qn.correct || x.dataset.v === qn.correct) x.classList.add('ok'); });
            if (!ok) b.classList.add('bad');
            fb.className = 'q-done' + (ok ? '' : ' wrong');
            fb.replaceChildren(
              h('div.notice' + (ok ? '.good' : '.warn'), h('b', ok ? 'Richtig! ' : 'Leider nicht. '), qn.kind === 'cloze' ? 'Vers ' : '', refLink([i], s.tr + ' ' + r.s + ':' + r.a), qn.kind === 'trans' || qn.kind === 'next' || qn.kind === 'prev' ? '' : ' – „' + D.shortText(i, 80) + '“'),
              h('div.row.gap-s', { style: { flexWrap: 'wrap' } }, listen(both), cardBtn(both)),
              h('button.btn.primary.block', { type: 'button', onclick: nextQ }, n >= cfg.count ? 'Ergebnis ansehen' : 'Weiter', Q.icon('right', 18)));
            if (!replay && !ok) { // die richtige Antwort soll nicht hinter der Leiste verschwinden
              const good = opts.querySelector('.opt.ok');
              if (good) { good.style.scrollMarginBottom = (innerHeight - fb.getBoundingClientRect().top + 10) + 'px'; good.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
            }
          };
          b.addEventListener('click', () => answer(false));
          if (view && view.chosen === o) replayAnswer = () => answer(true);
          opts.appendChild(b);
        });
        area.replaceChildren(head, h('div.card', prompt, opts), fb, restartBtn());
        if (replayAnswer) replayAnswer();
      };
      const result = () => {
        dropRun(); cur = null;
        S.recordQuiz(score, cfg.count);
        const pct = Math.round((100 * score) / cfg.count);
        const uniq = Array.from(new Set(wrong));
        area.replaceChildren(h('div.card', { style: { textAlign: 'center' } },
          h('div.score-ring', { style: { '--p': pct } }, h('div', pct + '%')),
          h('h2', score + ' von ' + cfg.count + ' richtig'),
          bonus ? h('p', { style: { fontWeight: 600, margin: '0 0 6px' } }, '⭐ ' + bonus + ' ' + Q.plural(bonus, 'Bonuspunkt', 'Bonuspunkte') + ' – Gesamt: ' + (score + bonus) + ' Punkte') : null,
          h('p.muted', pct >= 90 ? 'Ausgezeichnet! Māshā’Allāh.' : pct >= 60 ? 'Gut gemacht – weiter so!' : 'Übung macht den Meister – probier es gleich nochmal.')),
        h('div.stack', { style: { marginTop: '12px' } },
          uniq.length ? h('button.btn.primary.block', { type: 'button', onclick: () => play(uniq, null, known) }, Q.icon('refresh', 18), 'Falsche nochmal üben (' + uniq.length + ' ' + Q.plural(uniq.length, 'Vers', 'Verse') + ')') : null,
          uniq.length && known ? h('div.notice', 'Die Verse mit Fehlern liegen jetzt in deinen Karteikarten und sind heute zum Wiederholen dran.') : null,
          uniq.length && !known ? h('button.btn.block', { type: 'button', onclick: () => { const k = S.addToLearn(uniq); Q.toast(k ? k + ' ' + Q.plural(k, 'Vers', 'Verse') + ' zu den Karteikarten hinzugefügt.' : 'Schon in den Karteikarten.'); } }, Q.icon('layers', 18), 'Falsche Verse zu den Karteikarten (' + uniq.length + ')') : null,
          h('button.btn' + (uniq.length ? '' : '.primary') + '.block', { type: 'button', onclick: () => play(pool, null, known) }, Q.icon('refresh', 18), 'Nochmal spielen'),
          h('button.btn.block.ghost', { type: 'button', onclick: setup }, 'Einstellungen ändern')));
      };
      if (rs) show(rs.qn, rs.view); else nextQ();
    };
    // ein angefangenes Quiz wird immer fortgesetzt (Menü, Zurück, später wieder öffnen – auch nach einem Neustart der App)
    const back = S.state.quizRun;
    let resumed = false;
    if (back && back.v === 1 && Array.isArray(back.pool) && Array.isArray(back.order) && Array.isArray(back.kinds) && back.kinds.length && back.qn) {
      try { cfg.count = back.count; play(unpackPool(back.pool), back); resumed = true; Q.toast('Dein Quiz geht hier weiter.'); }
      catch (e) { console.warn('Quiz-Stand nicht lesbar', e); }
    }
    if (!resumed) { dropRun(); if (!(query && query.get('auswendig') === '1' && testKnown())) setup(); }
    return { el: root, title: 'Quiz – Koran', destroy: () => { if (Q.Player.opts.ctx === 'quiz') Q.Player.stop(); } };
  };

  /* ====================================================================
     LERNLISTE
     ==================================================================== */
  V.learnList = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Karteikarten', sub: 'Verse lernen und wiederholen', back: '/learn' }));
    const statBox = h('div'), addBox = h('div'), listBox = h('div');
    root.append(h('div.stack', statBox, addBox), listBox);

    const drawStats = () => {
      const st = S.learnStats();
      statBox.replaceChildren(h('div.card',
        h('div.stat-row', { style: { marginTop: 0 } },
          h('div.stat', h('b', st.total), h('small', Q.plural(st.total, 'Karte', 'Karten'))),
          h('div.stat', h('b', st.due), h('small', 'heute fällig')),
          h('div.stat', h('b', st.solid), h('small', 'gefestigt'))),
        st.total
          ? (st.due ? h('a.btn.primary.block', { href: '#/learn/review', style: { marginTop: '14px' } }, Q.icon('layers', 18), 'Jetzt wiederholen (' + st.due + ')')
            : h('p.muted', { style: { textAlign: 'center', margin: '12px 0 0', fontSize: '14px' } }, 'Heute ist nichts fällig. Gut gemacht!'))
          : h('p.muted', { style: { textAlign: 'center', margin: '12px 0 0', fontSize: '14px' } }, 'Noch keine Karten. Füge unten Verse hinzu – die App plant dann deine Wiederholungen.')));
    };
    const quick = (label, idxs) => h('button.chip', { type: 'button', onclick: () => { const k = S.addToLearn(idxs); Q.toast(k ? k + ' ' + Q.plural(k, 'Vers', 'Verse') + ' hinzugefügt.' : 'Schon in den Karteikarten.'); } }, Q.icon('plus', 14), label);
    const drawAdd = () => {
      const type = h('select.field', { 'aria-label': 'Was hinzufügen?' }, [['v', 'Verse einer Sure'], ['s', 'Ganze Suren (von – bis)'], ['j', 'Juz (von – bis)']].map(([v, t]) => h('option', { value: v }, t)));
      const fields = h('div', { style: { marginTop: '10px' } });
      const sSel = h('select.field', surahOptions()), s2 = h('select.field', surahOptions());
      const from = h('input.field', { type: 'number', min: 1, inputmode: 'numeric', value: 1 }), to = h('input.field', { type: 'number', min: 1, inputmode: 'numeric', value: 7 });
      const j1 = h('select.field', Array.from({ length: 30 }, (_, k) => h('option', { value: k + 1 }, 'Juz ' + (k + 1)))), j2 = h('select.field', Array.from({ length: 30 }, (_, k) => h('option', { value: k + 1 }, 'Juz ' + (k + 1))));
      sSel.value = 1; s2.value = 1; j1.value = 30; j2.value = 30;
      sSel.addEventListener('change', () => { from.value = 1; to.value = D.S[+sSel.value - 1].v; });
      const show = () => {
        const t = type.value;
        fields.replaceChildren(t === 'v' ? h('div.form-grid', h('div.full', h('label', 'Sure'), sSel), h('div', h('label', 'von Vers'), from), h('div', h('label', 'bis Vers'), to))
          : t === 's' ? h('div.form-grid', h('div', h('label', 'von Sure'), sSel), h('div', h('label', 'bis Sure'), s2))
          : h('div.form-grid', h('div', h('label', 'von Juz'), j1), h('div', h('label', 'bis Juz'), j2)));
      };
      type.addEventListener('change', show); show();
      const add = () => {
        const t = type.value; let idxs = [];
        if (t === 'v') { const s = +sSel.value, n = D.S[s - 1].v, a = clamp(num(from.value, 1), 1, n), b = clamp(num(to.value, n), a, n); idxs = rangeIdx(s, a, b); }
        else if (t === 's') { const a = Math.min(+sSel.value, +s2.value), b = Math.max(+sSel.value, +s2.value); for (let n = a; n <= b; n++) { const [x, y] = D.surahRange(n); for (let i = x; i < y; i++) idxs.push(i); } }
        else { const a = Math.min(+j1.value, +j2.value), b = Math.max(+j1.value, +j2.value); for (let n = a; n <= b; n++) { const [x, y] = D.juzRange(n); for (let i = x; i < y; i++) idxs.push(i); } }
        const k = S.addToLearn(idxs); Q.toast(k ? k + ' ' + Q.plural(k, 'Vers', 'Verse') + ' hinzugefügt.' : 'Diese Verse sind schon in der Liste.');
      };
      addBox.replaceChildren(h('div.card', h('h2', 'Karten hinzufügen'), h('p.muted', { style: { fontSize: '13px', margin: '4px 0 10px' } }, 'Wähle aus, was du lernen willst. Du kannst beliebig oft etwas dazunehmen – einzelne Verse (auch aus dem Leser über das Menü eines Verses), ganze Suren oder ganze Juz.'), type, fields,
        h('button.btn.primary.block', { type: 'button', style: { marginTop: '12px' }, onclick: add }, Q.icon('plus', 18), 'Zu den Karteikarten'),
        h('div', { style: { marginTop: '16px' } }, h('small.muted', 'Oder schnell eine bekannte Sure:'),
          h('div.chips', { style: { marginTop: '6px' } }, ...[['Al-Fatiha', 1], ['Al-Ikhlas', 112], ['Al-Falaq', 113], ['An-Nas', 114], ['Al-Kawthar', 108], ['Al-Kafirun', 109], ['An-Nasr', 110], ['Al-Asr', 103]].map(([t, n]) => quick(t, rangeIdx(n, 1, D.S[n - 1].v))), quick('Ayat al-Kursi', [D.idx(2, 255)])))));
    };
    const draw = () => {
      const keys = Object.keys(S.srs).map(Number).sort((a, b) => a - b);
      listBox.replaceChildren(ui.sec('Deine Karten (' + keys.length + ')'));
      if (!keys.length) { listBox.appendChild(ui.empty('Noch keine Karten. Füge oben Verse hinzu oder nutze im Leser das Menü eines Verses.', 'layers')); return; }
      const groups = new Map();
      for (const i of keys) { const s = D.sOf[i]; if (!groups.has(s)) groups.set(s, []); groups.get(s).push(i); }
      const card = h('div.card');
      for (const [s, idxs] of groups) {
        const su = D.S[s - 1];
        const solid = idxs.filter((i) => S.srs[i][0] >= 4).length, due = idxs.filter((i) => S.srs[i][1] <= Q.dayNum()).length;
        card.appendChild(h('div.learn-group',
          h('div.row.between', h('div', h('b', su.n + '. ' + su.tr), h('div.muted', { style: { fontSize: '13px' } }, summarize(idxs) + ' · ' + idxs.length + ' ' + Q.plural(idxs.length, 'Vers', 'Verse') + (due ? ' · ' + due + ' fällig' : ''))),
            h('div.row.gap-s',
              h('a.btn.small', { href: '#/learn/hifz?s=' + s + '&from=' + D.ref(idxs[0]).a + '&to=' + Math.min(D.ref(idxs[0]).a + 6, D.ref(idxs[idxs.length - 1]).a) }, 'Üben'),
              Q.iconBtn('trash', 'Aus der Liste entfernen', async () => { if (await Q.confirm(su.tr + ': ' + idxs.length + ' ' + Q.plural(idxs.length, 'Vers', 'Verse') + ' aus den Karteikarten entfernen? Der Lernfortschritt dazu geht verloren.', { ok: 'Entfernen', danger: true })) S.removeFromLearn(idxs); }))),
          ui.bar(solid / idxs.length)));
      }
      listBox.appendChild(card);
    };
    // Erklärung unten
    const how = h('div.card', { style: { marginTop: '18px' } }, h('h2', 'So funktioniert die Wiederholung'),
      h('p.muted', { style: { fontSize: '14.5px', marginTop: '4px' } }, 'Jede Karte zeigt dir den vorherigen Vers und die Übersetzung – du sprichst den Vers aus dem Gedächtnis, deckst auf und bewertest dich. Je besser du ihn kannst, desto später kommt er wieder: ' + Q.INTERVALS.slice(1, 7).join(', ') + ' Tage …'));
    root.appendChild(how);
    drawStats(); drawAdd(); draw();
    const off = Q.bus.on('srs', () => { drawStats(); draw(); });
    return { el: root, title: 'Karteikarten – Koran', destroy: off };
  };
})();
