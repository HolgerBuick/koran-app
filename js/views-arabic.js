/* Arabisch verstehen: Übersicht, Lektionen, Wiederholen, Suren Wort für Wort, Erklärung je Vers (ui.wordSheet) */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data, S = Q.Store, A = Q.Arabic, ui = Q.ui;
  const V = (Q.Views = Q.Views || {});
  const arP = (cls, ...c) => h('p.' + cls, { lang: 'ar', dir: 'rtl' }, ...c);
  const pct = (x) => (100 * x).toLocaleString('de-DE', { maximumFractionDigits: x < 0.1 ? 1 : 0 });
  const nWords = (n) => n + ' ' + Q.plural(n, 'Wort', 'Wörter');
  const play = (i) => Q.Player.play([{ i }], { single: true, repeatVerse: 1, ctx: 'quiz-wort' });
  const stopAudio = () => { Q.Timing.hush(); if (Q.Player.opts && Q.Player.opts.ctx === 'quiz-wort') Q.Player.stop(); };
  /* kurze Suren (und der Thronvers), deren Wörter alle erklärt sind: [Sure, von, bis] */
  const SURAS = [[1], [112], [114], [113], [110], [108], [103], [111], [109], [106], [107], [105], [97], [94], [104], [102], [99], [95], [93], [101], [100], [96], [98], [2, 255, 255], [91], [92], [90], [87], [86], [88], [85], [84], [82], [81], [80], [89], [79], [83], [78]];
  const suraOf = (n) => SURAS.find((x) => x[0] === n);
  const range = ([n, a, b]) => (a ? [D.idx(n, a), D.idx(n, b) + 1] : D.surahRange(n));
  const suraName = ([n, a]) => (a ? 'Thronvers (' + n + ':' + a + ')' : D.S[n - 1].tr);

  /* Seite, die erst nach dem Laden der Wörter gezeichnet wird */
  function page(bar, title, draw) {
    const root = h('div', ui.topbar(bar)), area = h('div', h('p.muted', 'Einen Moment …'));
    root.appendChild(area);
    let gone = false, off = null;
    const start = () => A.load().then(() => { if (!gone) off = draw(area); }).catch(() => {
      if (!gone) area.replaceChildren(ui.empty('Die Wörter konnten nicht geladen werden. Bitte prüfe die Internetverbindung.', 'cloud'),
        h('button.btn.primary.block', { type: 'button', onclick: start }, 'Nochmal versuchen'));
    });
    start();
    return { el: root, title: title + ' – Koran', destroy: () => { gone = true; stopAudio(); if (off) off(); } };
  }

  /* Knopf, der ein einzelnes Wort aus dem Vers vorspielt; .say() spielt es ohne Tippen auf den Knopf */
  function sayBtn(i, pos, label) {
    const b = label ? h('button.btn.small', { type: 'button' }, Q.icon('volume', 16), label) : Q.iconBtn('volume', 'Wort anhören', () => {});
    b.say = () => { b.classList.add('saying'); Q.Timing.say(i, pos, () => b.classList.remove('saying')); };
    b.addEventListener('click', b.say);
    return b;
  }
  /* Karte zu einem Wort: Bedeutung, Verwandte, Beispielvers. i = gewünschter Beispielvers */
  function wordCard(k, i) {
    const w = A.voc(k); if (i == null) i = A.example(k);
    const ids = A.ids(i), r = D.ref(i), rel = A.sameRoot(k).slice(0, 4).map(A.voc);
    return h('div.card.fc.word-card',
      arP('ar-big', w.ar), h('p.w-tr', { lang: 'ar-Latn' }, w.tr), h('p.w-de', w.de),
      h('p.w-n', 'Kommt ' + Q.viz.fmtN(w.n) + '-mal im Koran vor' + (w.root ? ' · Wurzel ' : ''), w.root ? h('span', { lang: 'ar', dir: 'rtl' }, [...w.root].join(' ')) : null),
      rel.length ? h('p.w-rel', 'Verwandt: ', ...rel.flatMap((x, n) => [n ? ' · ' : null, h('span', { lang: 'ar', dir: 'rtl' }, x.ar), ' ' + x.de.split(',')[0]])) : null,
      h('div.w-ex', arP('w-verse', ...D.words(i).flatMap((t, n) => [ids[n] === k ? h('mark', t) : t, ' '])),
        h('p', '„' + D.de[i] + '“'),
        h('div.row.gap-s', { style: { justifyContent: 'center' } },
          sayBtn(i, ids.indexOf(k), 'Wort'),
          h('button.btn.small', { type: 'button', onclick: () => play(i) }, Q.icon('play', 16), 'Vers')),
        h('p.muted.small-note', { style: { marginTop: '8px' } }, D.S[r.s - 1].tr + ' ' + r.s + ':' + r.a)));
  }

  /* ---------- Vers Wort für Wort ---------- */
  function wordTiles(i, mark) {
    Q.Timing.load().catch(() => {});   // schon holen, damit das erste Antippen gleich klingt
    const box = h('div.wbw', { dataset: { i } }), info = h('div.wbw-info', { 'aria-live': 'polite', hidden: true });
    let cur = null;
    const tiles = D.words(i).map((_, pos) => {
      const w = A.word(i, pos);
      const b = h('button.wt' + (mark && w.k >= 0 && !S.words[w.k] ? '.new' : ''), { type: 'button', 'aria-pressed': 'false', onclick: () => {
        if (cur) cur.setAttribute('aria-pressed', 'false');
        if (cur === b) { cur = null; info.hidden = true; Q.Timing.hush(); return; }
        cur = b; b.setAttribute('aria-pressed', 'true'); info.hidden = false; const say = sayBtn(i, pos); info.replaceChildren(say, explain(w)); if (S.settings.wordTap) say.say();
      } }, h('span.wa', { lang: 'ar' }, w.ar), h('span.wd', { dir: 'ltr' }, w.short || '–'));
      return b;
    });
    box.append(h('div.wt-row', { dir: 'rtl' }, tiles), info);
    return box;
  }
  function explain(w) {
    if (!w.parts.length) return h('p', 'Dieses Wort ist noch nicht erklärt. Hilf dir mit der Übersetzung.');
    const rel = w.k >= 0 ? A.sameRoot(w.k).slice(0, 4).map(A.voc) : [];
    return h('div',
      h('dl', w.parts.flatMap(([ar, de, note, tr]) => [h('dt', { lang: 'ar', dir: 'rtl' }, ar || w.ar),
        h('dd', de || 'Bedeutung noch nicht eingetragen – hilf dir mit der Übersetzung.', tr ? h('i', ' ' + tr) : null, note ? h('small', note) : null)])),
      h('p.muted', w.root ? ['Wurzel ', h('span', { lang: 'ar', dir: 'rtl' }, [...w.root].join(' ')), ' · '] : null, 'Dieses Grundwort kommt ' + Q.viz.fmtN(w.n) + '-mal im Koran vor.'),
      rel.length ? h('p.muted', 'Verwandt: ', ...rel.flatMap((x, n) => [n ? ' · ' : null, h('span', { lang: 'ar', dir: 'rtl' }, x.ar), ' ' + x.de.split(',')[0]])) : null);
  }
  ui.wordSheet = async (i) => {
    try { await A.load(); } catch (e) { Q.toast('Die Wörter konnten nicht geladen werden.'); return null; }
    const body = h('div'), title = h('b');
    const draw = () => {
      title.textContent = D.label(i);
      body.replaceChildren(
        h('div.row.between.wbw-nav', Q.iconBtn('left', 'Vorheriger Vers', () => { if (i > 0) { stopAudio(); i--; draw(); } }), h('div.row.gap-s', title, Q.iconBtn('play', 'Vers anhören', () => play(i))), Q.iconBtn('right', 'Nächster Vers', () => { if (i < 6235) { stopAudio(); i++; draw(); } })),
        wordTiles(i), h('p.wbw-de', D.de[i]),
        h('p.muted.small-note', 'Lies von rechts nach links. Tippe auf ein Wort, um es zu hören und seine Teile zu sehen.'));
    };
    draw();
    return Q.sheet({ title: 'Wort für Wort', body, onClose: stopAudio });
  };

  /* ---------- Übersicht ---------- */
  /* was man von einer Sure schon versteht: Anteil aller Wörter im Text und die Zahl der noch neuen */
  function grasp(s) {
    const [a, b] = range(s); let all = 0, know = 0; const open = new Set();
    for (let i = a; i < b; i++) for (const k of A.ids(i)) { all++; if (S.words[k]) know++; else if (k >= 0) open.add(k); }
    return { s, part: know / all, open: open.size, all: A.idsIn(a, b).length };
  }
  const lessonDone = (ids) => ids.filter((k) => S.words[k]).length;
  V.arabic = () => page({ title: 'Arabisch verstehen', back: '/learn' }, 'Arabisch verstehen', (area) => {
    const les = A.lessons(), due = S.dueWords().length, cov = A.coverage(), n = S.wordCount();
    const next = les.findIndex((l) => lessonDone(l) < l.length);
    const row = (href, name, sub, done, all) => h('a.item.wrap.ar-row', { href }, h('div.tx', h('b', name), h('small', sub), done && done < all ? ui.bar(done / all) : null),
      done === all ? h('span.ar-ok', { 'aria-label': 'geschafft', role: 'img' }, Q.icon('check', 20)) : Q.icon('right', 20));
    const lesRows = les.map((l, k) => {
      const d = lessonDone(l);
      return row('#/learn/arabic/lektion/' + (k + 1), 'Lektion ' + (k + 1), d === l.length ? 'Geschafft' : l.slice(0, 4).map((x) => A.voc(x).de.split(/,| · /)[0].replace(/ \(.*/, '')).join(', ') + ' …', d, l.length);
    });
    const suras = SURAS.map(grasp), best = n >= 10 ? suras.filter((x) => x.open).sort((x, y) => x.open - y.open || y.part - x.part)[0] : null;
    // erst sechs Suren, an denen noch etwas zu lernen ist; der Rest liegt zusammengeklappt darunter
    const first = suras.filter((x) => x.open).slice(0, 6), others = suras.filter((x) => !first.includes(x)), ready = suras.length - suras.filter((x) => x.open).length, baseDone = les.slice(0, A.baseLessons).filter((l) => lessonDone(l) === l.length).length;
    const suraRow = ({ s, part, open, all }) => {
      const de = s[1] ? 'Der bekannteste Vers' : D.S[s[0] - 1].de;
      return row('#/learn/arabic/sure/' + s[0], suraName(s), !open ? 'Alle ' + nWords(all) + ' gelernt' : de + ' · ' + (part ? pct(part) + ' % verstanden, noch ' + nWords(open) : nWords(open)), all - open, all);
    };
    area.replaceChildren(h('div.stack',
      h('div.card.ar-top',
        n ? h('div', h('div.big-num', pct(cov) + ' %'), h('p', 'der Wörter im Koran erkennst du schon – mit nur ' + n + ' ' + Q.plural(n, 'Wort', 'Wörtern') + '.'), ui.bar(cov))
          : h('div', h('h2', 'Mit 300 Wörtern erkennst du etwa drei Viertel aller Wörter im Koran, mit 600 schon über 80 %.'), h('p.muted', 'Du lernst sie in kleinen Lektionen, die häufigsten zuerst – jedes mit einem Vers als Beispiel.')),
        h('div.row.gap-s.wrap', { style: { marginTop: '14px' } },
          due ? h('a.btn.primary.grow', { href: '#/learn/arabic/wiederholen' }, Q.icon('refresh', 18), nWords(due) + ' wiederholen') : null,
          next >= 0 ? h('a.btn.grow' + (due ? '' : '.primary'), { href: '#/learn/arabic/lektion/' + (next + 1) }, Q.icon('learn', 18), (lessonDone(les[next]) ? 'Weiter mit Lektion ' : 'Lektion ') + (next + 1) + (n ? '' : ' beginnen')) : null)),
      best ? h('a.card.resume.sura-next', { href: '#/learn/arabic/sure/' + best.s[0] }, h('div.plan-ic', Q.icon('book', 22)),
        h('div.rt.grow', h('small.muted', 'Passt jetzt gut zu dir'), h('div', h('b', suraName(best.s))), h('small.muted', 'Du verstehst schon ' + pct(best.part) + ' %, es ' + Q.plural(best.open, 'fehlt', 'fehlen') + ' nur noch ' + nWords(best.open) + '.')), Q.icon('right', 22)) : null,
      h('div', ui.sec('Suren verstehen'), first.length ? h('div.list', first.map(suraRow)) : h('p.notice', 'Du kennst jedes Wort in allen Suren hier.')),
      others.length ? h('details.card.more-box', h('summary', h('span', 'Weitere Suren'), h('small', others.length + ' Stück' + (ready ? ', ' + ready + ' davon geschafft' : ''))), h('div.list', others.map(suraRow))) : null,
      h('details.card.more-box', h('summary', h('span', 'Die häufigsten Wörter'), h('small', baseDone ? baseDone + ' von ' + A.baseLessons + ' Lektionen geschafft' : A.baseLessons + ' Lektionen')), h('div.list', lesRows.slice(0, A.baseLessons))),
      h('details.card.more-box', { open: next >= A.baseLessons }, h('summary', h('span', 'Aufbau: 300 weitere Wörter'), h('small', 'Lektion ' + (A.baseLessons + 1) + ' bis ' + les.length)), h('div.list', lesRows.slice(A.baseLessons))),
      h('button.btn.block', { type: 'button', onclick: () => ui.rhythmSheet() }, Q.icon('refresh', 18), 'Wiederholungszeiten einstellen'),
      h('p.muted.small-note', 'Die Bedeutungen sind kurze Grundbedeutungen, mit KI-Hilfe geschrieben und mit der englischen Wort-für-Wort-Übersetzung von quran.com verglichen. Eine Fachperson hat sie noch nicht geprüft. Sie ersetzen keine Übersetzung. Im Leser findest du jeden Vers so erklärt: Tippe beim Vers auf die drei Punkte und dann auf „Wort für Wort“.')));
  });

  /* ---------- Üben: neue Wörter zeigen und abfragen ---------- */
  const tokens = (s) => s.toLowerCase().replace(/[()…]/g, '').split(/,| · /).map((x) => x.trim()).filter(Boolean);
  const plainAr = (s) => s.normalize('NFD').replace(/[^\u0621-\u064a]/g, '');
  function choices(k, pool) {
    const t = A.voc(k), used = [t], out = [k];
    for (const x of Q.shuffle(pool.slice()).concat(Q.shuffle(A.lessons().slice(0, 6).flat()))) {
      if (out.length === 4) break;
      const w = A.voc(x);
      if (out.includes(x) || used.some((u) => plainAr(u.ar) === plainAr(w.ar) || tokens(u.de).some((a) => tokens(w.de).includes(a)))) continue;
      out.push(x); used.push(w);
    }
    return Q.shuffle(out);
  }
  /* mode: 'new' (zeigen, abfragen, merken) | 'review' (fällige) | 'again' (nur üben) */
  function session(area, { ids, mode, exIn, finish }) {
    let steps = [], done = 0, right = 0, asked = 0, timer = 0; const seen = new Set();
    if (mode === 'new') {
      for (let a = 0; a < ids.length; a += 5) {
        const g = ids.slice(a, a + 5);
        steps.push(...g.map((k) => ({ k, t: 'card' })), ...Q.shuffle(g.slice()).map((k) => ({ k, t: 'de' })));
      }
      steps.push(...Q.shuffle(ids.slice()).map((k, n) => ({ k, t: n % 3 === 2 ? 'ohr' : 'ar' })));
    } else steps = Q.shuffle(ids.slice()).map((k, n) => ({ k, t: ['de', 'ar', 'ohr'][n % 3] }));
    const total = steps.length;
    const ex = (k) => { if (!exIn) return null; for (let i = exIn[0]; i < exIn[1]; i++) if (A.ids(i).includes(k)) return i; return null; };
    const at = (k) => { const e = ex(k), i = e == null ? A.example(k) : e; return [i, A.ids(i).indexOf(k)]; };
    const hear = (k) => h('div', sayBtn(...at(k), 'Anhören'));
    const next = () => { clearTimeout(timer); steps.shift(); draw(); };
    const show = (...c) => { const p = h('div', { tabindex: '-1', class: 'ar-step' }, ...c); area.replaceChildren(h('div.session-head', ui.bar(done / total), h('small', Math.min(done + 1, total) + ' / ' + total)), p); window.scrollTo(0, 0); p.focus({ preventScroll: true }); };
    function draw() {
      stopAudio();
      const s = steps[0];
      if (!s) { area.replaceChildren(finish(right, asked)); window.scrollTo(0, 0); return; }
      const w = A.voc(s.k);
      if (s.t === 'card') { show(wordCard(s.k, ex(s.k)), h('div.ar-next', h('button.btn.primary.block', { type: 'button', onclick: () => { done++; next(); } }, 'Weiter'))); return; }
      if (s.t === 'ohr' && !(S.settings.wordTap && Q.Timing.ready(at(s.k)[0]))) s.t = 'de';   // ohne Ton: dieselbe Frage zum Lesen
      const ohr = s.t === 'ohr', toDe = s.t !== 'ar', foot = h('div', { 'aria-live': 'polite' });
      const btns = choices(s.k, ids.concat(Object.keys(S.words).map(Number))).map((k) => {
        const o = A.voc(k);
        const b = h('button.opt' + (toDe ? '' : '.ar-opt'), Object.assign({ type: 'button', onclick: () => answer(k, b) }, toDe ? {} : { lang: 'ar' }), toDe ? o.de : o.ar);
        b._k = k; return b;
      });
      const answer = (k, b) => {
        Q.Timing.unlock();
        const ok = k === s.k; btns.forEach((x) => { x.disabled = true; if (x._k === s.k) x.classList.add('ok'); });
        if (!s.redo) { done++; asked++; if (ok) right++; }
        if (mode === 'new' && ok) S.learnWord(s.k);
        if (mode === 'review' && !seen.has(s.k)) { S.gradeWord(s.k, ok); S.bump('q', 1); if (ok) S.bump('c', 1); }
        seen.add(s.k);
        foot.className = 'q-done' + (ok ? '' : ' wrong');   // bleibt unten im Bild, ohne Scrollen
        if (ok) { foot.replaceChildren(h('p.ar-res.good', 'Richtig!')); timer = setTimeout(next, 700); return; }
        b.classList.add('bad');
        steps.splice(Math.min(steps.length, 4), 0, { k: s.k, t: s.t, redo: true });
        foot.replaceChildren(h('p.ar-res', h('span', { lang: 'ar', dir: 'rtl' }, w.ar), ' heißt „' + w.de + '“. Das kommt gleich noch einmal.'), h('button.btn.primary.block', { type: 'button', onclick: next }, 'Weiter'));
        foot.lastChild.focus({ preventScroll: true });
      };
      if (ohr) {
        const [i, pos] = at(s.k), say = sayBtn(i, pos, 'Anhören'), word = h('div.ohr-w', h('button.btn.small.ghost', { type: 'button', onclick: () => { word.replaceChildren(arP('ar-big', D.words(i)[pos])); } }, 'Wort zeigen'));
        say.className = 'btn primary ohr'; say.dataset.k = s.k;
        show(h('div.card.q-prompt', h('small', 'Was bedeutet das Wort, das du hörst?'), h('div', say), word), h('div.opts', btns), foot);
        say.say(); return;
      }
      show(h('div.card.q-prompt', toDe ? h('div', h('small', 'Was bedeutet dieses Wort?'), arP('ar-big', w.ar), h('small', { lang: 'ar-Latn' }, w.tr), hear(s.k)) : h('div', h('small', 'Welches Wort bedeutet …'), h('p.w-de', w.de))),
        h('div.opts', btns), foot);
    }
    draw();
    return () => clearTimeout(timer);
  }
  /* Abschluss einer Lektion: das App-Symbol (Koran auf dem Buchständer) */
  const star = () => h('div.done-icon', { role: 'img', 'aria-label': 'Geschafft' });
  const result = (head, text, ...btns) => h('div.card', { style: { textAlign: 'center' } }, h('div.big-num', head), h('p', text), h('div.stack', { style: { marginTop: '16px' } }, ...btns));
  const toOverview = () => h('a.btn.block', { href: '#/learn/arabic' }, 'Zur Übersicht');
  const covText = () => 'Du erkennst jetzt etwa ' + pct(A.coverage()) + '\u00a0% der Wörter im Koran.';

  const wordList = (ids) => h('div.list', ids.map((k) => { const w = A.voc(k); return h('button.item.ar-w', { type: 'button', onclick: () => Q.sheet({ title: w.tr, body: wordCard(k), onClose: stopAudio }) }, h('span.grow', w.de), h('span.wa', { lang: 'ar', dir: 'rtl' }, w.ar)); }));

  V.arabicLesson = (n) => page({ title: 'Lektion ' + n, back: '/learn/arabic' }, 'Lektion ' + n, (area) => {
    const les = A.lessons(), l = les[n - 1];
    if (!l) { area.replaceChildren(ui.empty('Diese Lektion gibt es nicht.'), toOverview()); return null; }
    const open = l.filter((k) => !S.words[k]); let stop = null;
    if (open.length) return session(area, { ids: open, mode: 'new', finish: () => result(star(), nWords(open.length) + ' gelernt. ' + covText() + (S.boxDays(1) === 1 ? ' Morgen' : ' In ' + S.boxDays(1) + ' Tagen') + ' fragen wir sie noch einmal ab.',
      n < les.length ? h('a.btn.primary.block', { href: '#/learn/arabic/lektion/' + (n + 1) }, 'Nächste Lektion') : null, toOverview()) });
    const list = () => area.replaceChildren(h('div.stack', h('button.btn.primary.block', { type: 'button', onclick: () => {
      stop = session(area, { ids: l, mode: 'again', finish: (r, a) => result(r + ' / ' + a, 'richtig beim ersten Mal', h('button.btn.primary.block', { type: 'button', onclick: list }, 'Zur Wörterliste'), toOverview()) });
    } }, Q.icon('refresh', 18), 'Nochmal üben'), wordList(l)));
    list();
    return () => stop && stop();
  });

  V.arabicReview = () => page({ title: 'Wörter wiederholen', back: '/learn/arabic' }, 'Wörter wiederholen', (area) => {
    const ids = S.dueWords().filter((k) => k < A.size).slice(0, 20);
    if (!ids.length) { area.replaceChildren(ui.empty(S.wordCount() ? 'Heute ist nichts fällig. Du kannst aber ein paar neue Wörter lernen.' : 'Du hast noch keine Wörter gelernt.', 'check'), toOverview()); return null; }
    return session(area, { ids, mode: 'review', finish: (r, a) => {
      const left = S.dueWords().length;
      return result(r + ' / ' + a, 'richtig beim ersten Mal. Schwierige Wörter kommen bald wieder, die anderen später.',
        left ? h('button.btn.primary.block', { type: 'button', onclick: () => Q.rerender() }, 'Weiter (' + left + ' fällig)') : null, toOverview());
    } });
  });

  V.arabicSura = (n, learn) => {
    const s = suraOf(n), name = s ? suraName(s) : 'Suren verstehen';
    return page({ title: name, sub: learn ? 'Neue Wörter' : 'Wort für Wort', back: learn ? '/learn/arabic/sure/' + n : '/learn/arabic' }, name, (area) => {
      if (!s) { area.replaceChildren(ui.empty('Diese Sure ist noch nicht dabei.'), toOverview()); return null; }
      const [a, b] = range(s), open = A.idsIn(a, b).filter((k) => !S.words[k]);
      if (learn && open.length) {
        const ids = open.slice(0, 8);
        return session(area, { ids, mode: 'new', exIn: [a, b], finish: () => {
          const left = open.length - ids.length;
          return result(star(), left ? 'Noch ' + nWords(left) + ', dann kennst du alles in ' + name + '.' : 'Jetzt kennst du jedes Wort in ' + name + '. ' + covText(),
            left ? h('button.btn.primary.block', { type: 'button', onclick: () => Q.rerender() }, 'Weiter mit den nächsten') : null,
            h('a.btn.block' + (left ? '' : '.primary'), { href: '#/learn/arabic/sure/' + n }, 'Wort für Wort lesen'));
        } });
      }
      const P = Q.Player, mine = () => P.active && P.opts.ctx === 'quiz-wort' && P.length > 1;
      const all = h('button.btn.block', { type: 'button', onclick: () => { if (mine()) P.toggle(); else P.play(Array.from({ length: b - a }, (_, x) => ({ i: a + x })), { repeatVerse: 1, ctx: 'quiz-wort' }); } });
      const sync = () => { const on = mine() && (P.state === 'playing' || P.state === 'loading'); all.replaceChildren(Q.icon(on ? 'pause' : 'play', 18), on ? 'Pause' : mine() ? 'Weiter hören' : 'Ganze Sure hören'); };
      const offs = [Q.bus.on('player', sync), Q.bus.on('player:item', ({ item }) => {
        sync(); const c = item && mine() && S.settings.autoScroll && area.querySelector('.wbw[data-i="' + item.i + '"]');
        if (c) c.closest('.wbw-card').scrollIntoView({ block: 'center', behavior: 'smooth' });
      })];
      sync();
      area.replaceChildren(h('div.stack',
        b - a > 1 ? all : null,
        open.length ? h('a.btn.primary.block', { href: '#/learn/arabic/sure/' + n + '/lernen' }, Q.icon('learn', 18), 'Neue Wörter lernen (' + open.length + ')')
          : h('p.notice', 'Du kennst alle Wörter dieser ' + (s[1] ? 'Stelle' : 'Sure') + '.'),
        h('p.muted.small-note', 'Lies von rechts nach links. Tippe auf ein Wort, um es zu hören und seine Teile zu sehen.' + (open.length ? ' Neue Wörter sind unterstrichen.' : '')),
        ...Array.from({ length: b - a }, (_, x) => a + x).map((i) => h('div.card.wbw-card',
          h('div.row.between', h('b', 'Vers ' + D.ref(i).a), Q.iconBtn('play', 'Vers ' + D.ref(i).a + ' anhören', () => play(i))),
          wordTiles(i, true), h('p.wbw-de', D.de[i])))));
      return () => offs.forEach((f) => f());
    });
  };

  /* Startseite: nur, wenn Wörter fällig sind */
  Q.arabicCard = () => {
    const n = S.dueWords().length; if (!n) return null;
    return h('a.card.resume.hifz-resume', { href: '#/learn/arabic/wiederholen' }, h('div.plan-ic', Q.icon('type', 22)),
      h('div.rt.grow', h('small.muted', 'Arabisch verstehen'), h('div', h('b', nWords(n) + ' wiederholen'))), Q.icon('right', 22));
  };
})();
