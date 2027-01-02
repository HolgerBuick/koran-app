/* Statistik: Lesefortschritt im Koran, Aktivität der letzten Monate, Karteikarten, Quiz */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data, S = Q.Store, ui = Q.ui;
  const V = (Q.Views = Q.Views || {});

  const fmtN = (n) => Number(n || 0).toLocaleString('de-DE');
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
  // Prozent zum Anzeigen: etwas Gelesenes zeigt nie „0 %“, Unvollständiges nie „100 %“
  const pctLabel = (a, b) => {
    if (!b || !a) return '0 %';
    const p = (100 * a) / b;
    return (p < 1 ? 'unter 1' : a < b && p > 99 ? '99' : String(Math.round(p))) + ' %';
  };
  const fmtDur = (sec, short) => {
    const m = Math.round((sec || 0) / 60);
    if (m < 60) return m + ' Min.';
    if (short && m >= 600) return Math.round(m / 60) + ' Std.'; // große Werte knapp halten
    const hh = Math.floor(m / 60), mm = m % 60;
    return hh + ' Std.' + (mm ? ' ' + mm + ' Min.' : '');
  };
  const dayDate = (d) => new Date(d * 86400000); // Tageszahl wie Q.dayNum (Ortszeit, als UTC-Mitternacht)
  const fmtDay = (d, opt) => dayDate(d).toLocaleDateString('de-DE', Object.assign({ timeZone: 'UTC' }, opt));
  const weekday = (d) => (dayDate(d).getUTCDay() + 6) % 7; // 0 = Montag
  const longDay = (d, today) => (d === today ? 'Heute' : d === today - 1 ? 'Gestern' : d === today + 1 ? 'Morgen' : fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' }));

  /* Aktivität eines Tages als ungefähre Minuten – nur für die Farbstufe im Kalender */
  const minutes = (a) => (a ? Math.max((a.l || 0) / 60, (a.v || 0) * 0.25) + (a.r || 0) * 0.5 + (a.q || 0) * 0.5 : 0);
  const level = (m) => (m <= 0 ? 0 : m <= 5 ? 1 : m <= 15 ? 2 : m <= 30 ? 3 : 4);
  const dayParts = (a) => {
    const p = [];
    if (!a) return p;
    if (a.l) p.push(fmtDur(a.l) + ' gehört');
    if (a.v) p.push(fmtN(a.v) + ' ' + Q.plural(a.v, 'Vers', 'Verse') + ' gelesen');
    if (a.r) p.push(fmtN(a.r) + ' ' + Q.plural(a.r, 'Karte', 'Karten') + ' wiederholt');
    if (a.q) p.push(fmtN(a.q) + ' ' + Q.plural(a.q, 'Quizfrage', 'Quizfragen') + (a.c != null ? ' (' + fmtN(a.c) + ' richtig)' : ''));
    if (a.h) p.push(fmtN(a.h) + ' ' + Q.plural(a.h, 'Vers', 'Verse') + ' im Hifz-Trainer');
    return p;
  };

  const readout = () => h('p.viz-readout', { 'aria-live': 'polite' });
  const tableView = (head, rows) => h('details.viz-table', h('summary', 'Zahlen als Tabelle'),
    h('table', h('thead', h('tr', head.map((t, k) => h('th' + (k ? '.n' : ''), { scope: 'col' }, t)))),
      h('tbody', rows.map((r) => h('tr', r.map((c, k) => (k ? h('td.n', c) : h('th', { scope: 'row' }, c))))))));
  /* Auswahl in einem Diagramm: Antippen, Maus darüber, Pfeiltasten */
  function pickable(box, onPick, onKey) {
    const pick = (e) => { const c = e.target.closest && e.target.closest('[data-k]'); if (c && box.contains(c)) onPick(+c.dataset.k); };
    box.addEventListener('click', pick);
    box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pick(e); });
    box.addEventListener('keydown', (e) => { if (onKey(e.key)) e.preventDefault(); });
  }

  // auch vom Leseplan genutzt
  Q.viz = { fmtN, pctLabel, fmtDay, longDay, readout, tableView, pickable };

  /* ====================================================================
     KENNZAHLEN
     ==================================================================== */
  function kpis() {
    const t = S.totals(), st = S.learnStats(), z = S.state.quiz || {}, read = S.readCount();
    const tile = (label, value, sub) => h('div.kpi', h('small', label), h('b', value), h('span', sub));
    return h('div.kpis',
      tile('Koran gelesen', pctLabel(read, 6236), fmtN(read) + ' von 6.236 Versen'),
      tile('Gehört', fmtDur(t.l, true), 'Rezitation insgesamt'),
      tile('Karteikarten', fmtN(st.total), st.total ? fmtN(st.solid) + ' davon gefestigt' : 'noch keine'),
      tile('Quiz', z.total ? pct(z.correct, z.total) + ' %' : '–', z.total ? 'richtig beantwortet' : 'noch nicht gespielt'));
  }

  /* ====================================================================
     KORAN-FORTSCHRITT: jede Sure (bzw. jeder Juz) als Feld, je dunkler, desto mehr gelesen
     ==================================================================== */
  function progressCard() {
    const read = S.readCount();
    const card = h('div.card');
    let mode = 'surah', selK = null;
    const body = h('div'), out = readout();
    const seg = ui.seg([{ v: 'surah', t: 'Suren' }, { v: 'juz', t: 'Juz' }], mode, (v) => { mode = v; selK = null; draw(); });
    const units = () => (mode === 'surah'
      ? D.S.map((s) => ({ a: s.start, b: s.start + s.v, name: s.n + '. ' + s.tr, sub: s.de, href: '#/read/' + s.n, row: s.n }))
      : Array.from({ length: 30 }, (_, k) => { const [a, b] = D.juzRange(k + 1); return { a, b, name: 'Juz ' + (k + 1), sub: 'ab ' + D.label(a), href: '#/juz/' + (k + 1), row: k + 1 }; }));
    const lvl = (r, n) => (!r ? 0 : r === n ? 4 : r / n <= 0.25 ? 1 : r / n <= 0.5 ? 2 : 3);
    const draw = () => {
      const list = units(), cols = mode === 'surah' ? 12 : 10;
      const grid = h('div.mosaic', { tabindex: 0, role: 'group', 'aria-label': (mode === 'surah' ? 'Suren' : 'Juz') + ': gelesener Anteil. Mit den Pfeiltasten auswählen.', style: { gridTemplateColumns: '28px repeat(' + cols + ', minmax(0, 1fr))' } });
      const counts = list.map((u) => S.readCount(u.a, u.b));
      list.forEach((u, k) => {
        const row = Math.floor(k / cols) + 1, col = (k % cols) + 2;
        if (k % cols === 0) grid.appendChild(h('span.rl', { style: { gridRow: row, gridColumn: 1 }, 'aria-hidden': 'true' }, u.row));
        grid.appendChild(h('i.hc.l' + lvl(counts[k], u.b - u.a), { dataset: { k }, style: { gridRow: row, gridColumn: col }, title: u.name }));
      });
      const select = (k) => {
        selK = Math.max(0, Math.min(list.length - 1, k));
        grid.querySelectorAll('.hc').forEach((c) => c.classList.toggle('sel', +c.dataset.k === selK));
        const u = list[selK], r = counts[selK], n = u.b - u.a;
        out.replaceChildren(h('b', pctLabel(r, n)), ' · ', u.name, ' – ' + fmtN(r) + ' von ' + fmtN(n) + ' ' + Q.plural(n, 'Vers', 'Versen') + ' gelesen ', h('a.inline-link', { href: u.href }, r ? (r === n ? 'Nochmal lesen' : 'Weiterlesen') : 'Lesen'));
      };
      pickable(grid, select, (key) => {
        const k = selK == null ? 0 : selK;
        const m = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[key];
        if (m == null) return false;
        select(selK == null ? 0 : k + m); return true;
      });
      const startCount = counts.filter((c) => c > 0).length, full = counts.filter((c, k) => c === list[k].b - list[k].a).length;
      body.replaceChildren(grid,
        h('div.viz-legend', 'nichts', ...[0, 1, 2, 3, 4].map((l) => h('i.hc.l' + l)), 'ganz gelesen'),
        out,
        tableView([mode === 'surah' ? 'Sure' : 'Juz', 'Gelesen', 'Verse'], list.map((u, k) => [u.name, pctLabel(counts[k], u.b - u.a), fmtN(counts[k]) + ' / ' + fmtN(u.b - u.a)])));
      out.replaceChildren(fmtN(startCount) + ' ' + (mode === 'surah' ? Q.plural(startCount, 'Sure', 'Suren') : 'Juz') + ' angefangen, ' + fmtN(full) + ' ganz gelesen. Tippe auf ein Feld für Einzelheiten.');
    };
    draw();
    card.append(
      h('div.row.between', { style: { alignItems: 'flex-end' } },
        h('div', h('div.hero-num', pctLabel(read, 6236)), h('small.muted', fmtN(read) + ' von 6.236 Versen gelesen'))),
      h('div.meter', { role: 'img', 'aria-label': pctLabel(read, 6236) + ' des Korans gelesen' }, h('i', { style: { width: (read ? Math.max(0.6, (100 * read) / 6236) : 0) + '%' } })),
      h('div', { style: { margin: '14px 0 12px' } }, seg),
      body,
      h('p.muted', { style: { fontSize: '12.5px', margin: '10px 0 0' } }, 'Ein Vers zählt als gelesen, wenn er im Leser etwa anderthalb Sekunden lang auf dem Bildschirm zu sehen war. Gezählt wird ab Version 1.21.'));
    return card;
  }

  /* ====================================================================
     AKTIVITÄT: Kalender der letzten 17 Wochen
     ==================================================================== */
  function activityCard() {
    const today = Q.dayNum(), WEEKS = 17;
    const first = today - weekday(today) - (WEEKS - 1) * 7; // Montag vor 16 Wochen
    const act = S.state.act || {};
    const out = readout();
    const grid = h('div.heat', { tabindex: 0, role: 'group', 'aria-label': 'Kalender der letzten ' + WEEKS + ' Wochen. Mit den Pfeiltasten Tage auswählen.' });
    // Monatsnamen über den Wochen, in denen ein neuer Monat beginnt (zu dicht beieinander: der spätere gewinnt)
    const starts = [];
    for (let w = 0; w < WEEKS; w++) { const m = dayDate(first + w * 7 + 6).getUTCMonth(); if (!starts.length || starts[starts.length - 1].m !== m) starts.push({ w, m }); }
    starts.filter((x, k) => (!starts[k + 1] || starts[k + 1].w - x.w >= 3) && x.w <= WEEKS - 2).forEach(({ w }) =>
      grid.appendChild(h('span.ml', { style: { gridRow: 1, gridColumn: (w + 2) + ' / span 3' }, 'aria-hidden': 'true' }, fmtDay(first + w * 7 + 6, { month: 'short' }).replace('.', ''))));
    [['Mo', 0], ['Mi', 2], ['Fr', 4], ['So', 6]].forEach(([t, r]) => grid.appendChild(h('span.rl', { style: { gridRow: r + 2, gridColumn: 1 }, 'aria-hidden': 'true' }, t)));
    for (let d = first; d <= today; d++) {
      const k = d - first;
      grid.appendChild(h('i.hc.l' + level(minutes(act[d])) + (d === today ? '.today' : ''), { dataset: { k }, style: { gridRow: (k % 7) + 2, gridColumn: Math.floor(k / 7) + 2 } }));
    }
    let sel = today - first;
    const select = (k) => {
      sel = Math.max(0, Math.min(today - first, k));
      grid.querySelectorAll('.hc').forEach((c) => c.classList.toggle('sel', +c.dataset.k === sel));
      const d = first + sel, p = dayParts(act[d]);
      out.replaceChildren(h('b', longDay(d, today)), ': ' + (p.length ? p.join(' · ') : (d === today ? 'noch nichts gemacht' : 'nichts gemacht')));
    };
    pickable(grid, select, (key) => {
      const m = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1, Home: -1e6, End: 1e6 }[key];
      if (m == null) return false;
      select(sel + m); return true;
    });
    select(sel);
    let active = 0;
    for (let d = today - 29; d <= today; d++) if (minutes(act[d]) > 0) active++;
    const rows = [];
    for (let d = today; d > today - 30; d--) {
      const a = act[d] || {};
      rows.push([fmtDay(d, { weekday: 'short', day: 'numeric', month: 'numeric' }), a.l ? fmtDur(a.l) : '–', a.v ? fmtN(a.v) : '–', a.r ? fmtN(a.r) : '–', a.q ? fmtN(a.q) : '–']);
    }
    return h('div.card',
      h('p', { style: { margin: '0 0 12px', fontSize: '15px' } }, ...(active ? ['In den letzten 30 Tagen warst du an ', h('b', fmtN(active) + ' ' + Q.plural(active, 'Tag', 'Tagen')), ' aktiv.'] : ['Hier siehst du, an welchen Tagen du gelesen, gehört oder gelernt hast.'])),
      grid,
      h('div.viz-legend', 'weniger', ...[0, 1, 2, 3, 4].map((l) => h('i.hc.l' + l)), 'mehr'),
      out,
      tableView(['Tag', 'Gehört', 'Gelesen', 'Karten', 'Quiz'], rows));
  }

  /* ====================================================================
     KARTEIKARTEN: Lernstufen und was in den nächsten zwei Wochen fällig wird
     ==================================================================== */
  /* Arabisch: gelernte Wörter und wie viel vom Koran man damit erkennt */
  function wordsCard() {
    const n = S.wordCount(), due = S.dueWords().length;
    if (!n) return h('div.card', h('p.muted', { style: { margin: 0 } }, 'Noch keine Wörter gelernt. ', h('a.inline-link', { href: '#/learn/arabic' }, 'Mit Lektion 1 beginnen')));
    const firm = Object.values(S.words).filter((w) => S.isFirm(w[0])).length, cov = h('p', { style: { margin: '0 0 12px' } });
    Q.Arabic.load().then(() => { cov.append('Du erkennst etwa ', h('b', Math.round(100 * Q.Arabic.coverage()) + '\u00a0%'), ' aller Wörter im Koran.'); }).catch(() => cov.remove());
    return h('div.card.words-card', cov, h('div.stat-row', { style: { marginTop: 0 } }, [[n, 'gelernt'], [firm, 'gefestigt'], [due, 'heute fällig']].map(([x, t]) => h('div.stat', h('b', fmtN(x)), h('small', t)))),
      h('a.btn.block', { href: '#/learn/arabic' + (due ? '/wiederholen' : ''), style: { marginTop: '12px' } }, due ? 'Jetzt wiederholen' : 'Weiterlernen'));
  }

  function cardsCard() {
    const srs = S.srs, keys = Object.keys(srs);
    if (!keys.length) return h('div.card', h('p.muted', { style: { margin: 0 } }, 'Noch keine Karteikarten. ', h('a.inline-link', { href: '#/learn/list' }, 'Verse hinzufügen')));
    const today = Q.dayNum();
    // nach dem Abstand, in dem die Karte nach dem eigenen Wiederholungsplan wiederkommt
    const days = (b) => S.boxDays(Math.min(b, S.topBox()));
    const groups = [
      ['Neu', 'noch nie wiederholt', (b) => b === 0],
      ['Im Lernen', 'kommen innerhalb von 2 Wochen wieder', (b) => b >= 1 && days(b) < 14],
      ['Gefestigt', 'nach 2 Wochen bis 3 Monaten', (b) => b >= 1 && days(b) >= 14 && days(b) <= 90],
      ['Sicher', 'erst nach mehr als 3 Monaten oder fertig', (b) => b >= 1 && days(b) > 90]
    ].map(([name, sub, f]) => ({ name, sub, n: keys.filter((k) => f(srs[k][0])).length }));
    const max = Math.max(...groups.map((g) => g.n), 1);
    const bars = h('div.hbars', groups.flatMap((g) => [
      h('div.lb', g.name, h('small', g.sub)),
      h('div.tr', h('i', { style: { width: 'calc((100% - 4em) * ' + (g.n / max).toFixed(4) + ')' } }), h('span', fmtN(g.n)))]));

    // Fälligkeit: heute (mit Überfälligen) bis in 13 Tagen
    const due = new Array(14).fill(0);
    for (const k of keys) { const d = srs[k][1] - today; if (d < 14) due[Math.max(0, d)]++; }
    const dmax = Math.max(...due, 1), top = due.indexOf(Math.max(...due));
    const out = readout();
    const cols = h('div.cols', { tabindex: 0, role: 'group', 'aria-label': 'Fällige Karten an den nächsten 14 Tagen. Mit den Pfeiltasten auswählen.' },
      due.map((n, k) => h('div.c', { dataset: { k } },
        (k === 0 || k === top) && n ? h('b', fmtN(n)) : null,
        h('i', { style: { height: (n ? Math.max(3, (100 * n) / dmax) : 0) + '%' } }))));
    let sel = 0;
    const select = (k) => {
      sel = Math.max(0, Math.min(13, k));
      cols.querySelectorAll('.c').forEach((c) => c.classList.toggle('sel', +c.dataset.k === sel));
      out.replaceChildren(h('b', longDay(today + sel, today)), ': ' + fmtN(due[sel]) + ' ' + Q.plural(due[sel], 'Karte', 'Karten') + ' fällig' + (sel === 0 && keys.some((k) => srs[k][1] < today) ? ' (mit den überfälligen)' : ''));
    };
    pickable(cols, select, (key) => { const m = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[key]; if (m == null) return false; select(sel + m); return true; });
    select(0);
    const week = due.slice(0, 7).reduce((x, y) => x + y, 0);
    return h('div.card',
      h('h2', 'Wie gut sitzen deine Karten?'),
      h('div', { style: { height: '10px' } }), bars,
      h('div', { style: { height: '20px' } }),
      h('h2', 'Fällig in den nächsten 14 Tagen'),
      h('p.muted', { style: { fontSize: '13.5px', margin: '2px 0 8px' } }, 'Heute ' + fmtN(due[0]) + ', in den nächsten 7 Tagen zusammen ' + fmtN(week) + '.'),
      cols,
      h('div.cols-x', h('span', { style: { gridColumn: '1 / span 4' } }, 'heute'), h('span', { style: { gridColumn: '6 / span 5', textAlign: 'center' } }, 'in 1 Woche'), h('span', { style: { gridColumn: '11 / span 4', textAlign: 'right' } }, 'in 2 Wochen')),
      out,
      due[0] ? h('a.btn.primary.block', { href: '#/learn/review', style: { marginTop: '12px' } }, Q.icon('layers', 18), 'Jetzt wiederholen (' + fmtN(due[0]) + ')') : null,
      tableView(['Stufe', 'Karten'], groups.map((g) => [g.name, fmtN(g.n)]).concat(due.map((n, k) => [longDay(today + k, today) + ' fällig', fmtN(n)]))));
  }

  /* ====================================================================
     QUIZ: Trefferquote je Fragenart
     ==================================================================== */
  const KIND_NAMES = { cloze: 'Wort ergänzen', end: 'Vers weiterführen', next: 'Welcher Vers folgt?', prev: 'Welcher Vers davor?', meaning: 'Bedeutung erkennen', trans: 'Übersetzung zuordnen', surah: 'Sure erkennen', order: 'Verse ordnen', words: 'Wörter sortieren', listen: 'Hörquiz' };
  function quizCard() {
    const z = S.state.quiz || {}, kinds = S.state.quizKinds || {};
    const rows = Object.keys(kinds).filter((k) => kinds[k][1] > 0)
      .map((k) => ({ k, name: KIND_NAMES[k] || k, ok: kinds[k][0], n: kinds[k][1], p: kinds[k][0] / kinds[k][1] }))
      .sort((a, b) => b.p - a.p || b.n - a.n);
    const head = h('div.stat-row', { style: { marginTop: 0 } },
      h('div.stat', h('b', fmtN(z.played || 0)), h('small', Q.plural(z.played || 0, 'Quiz', 'Quizze') + ' gespielt')),
      h('div.stat', h('b', z.played ? (z.best || 0) + ' %' : '–'), h('small', 'Bestleistung')),
      h('div.stat', h('b', z.total ? pct(z.correct, z.total) + ' %' : '–'), h('small', 'Trefferquote')));
    if (!rows.length) return h('div.card', head, h('p.muted', { style: { fontSize: '14px', margin: '12px 0 0' } }, 'Ab jetzt wird für jede Fragenart gezählt, wie oft du richtig liegst. Spiel ein Quiz – dann siehst du hier, was dir leicht fällt und wo sich Üben lohnt.'), h('a.btn.block', { href: '#/learn/quiz', style: { marginTop: '12px' } }, Q.icon('help', 18), 'Zum Quiz'));
    const solid = rows.filter((r) => r.n >= 5);
    const weak = solid.length >= 2 ? solid.slice().sort((a, b) => a.p - b.p)[0] : null;
    return h('div.card', head,
      h('h2', { style: { marginTop: '18px' } }, 'Richtig je Fragenart'),
      h('div', { style: { height: '10px' } }),
      h('div.hbars', rows.flatMap((r) => [
        h('div.lb', r.name, h('small', fmtN(r.ok) + ' von ' + fmtN(r.n) + ' richtig')),
        h('div.tr', h('i', { style: { width: 'calc((100% - 4em) * ' + r.p.toFixed(4) + ')' } }), h('span', Math.round(100 * r.p) + ' %'))])),
      weak && weak.p < 0.95 ? h('p', { style: { fontSize: '14px', margin: '14px 0 0' } }, 'Am meisten Übung lohnt sich bei ', h('b', '„' + weak.name + '“'), '.') : null,
      tableView(['Fragenart', 'Richtig', 'Fragen'], rows.map((r) => [r.name, Math.round(100 * r.p) + ' %', fmtN(r.n)])));
  }

  /* ====================================================================
     SEITE
     ==================================================================== */
  V.stats = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Statistik', sub: 'Lesen · Hören · Lernen', back: '/' }));
    root.append(
      kpis(),
      ui.sec('Koran-Fortschritt'), progressCard(),
      ui.sec('Aktivität'), activityCard(),
      ui.sec('Karteikarten'), cardsCard(),
      ui.sec('Arabisch verstehen'), wordsCard(),
      ui.sec('Quiz'), quizCard());
    return { el: root, title: 'Statistik – Koran' };
  };
})();
