/* Auswendig gelernt: Übersicht je Sure, einzelne Verse eintragen, „Weiterlernen“ (auch für Startseite und Hifz-Trainer) */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data, S = Q.Store, ui = Q.ui;
  const V = (Q.Views = Q.Views || {});
  const span = (a, b) => (a === b ? 'Vers ' + a : 'Vers ' + a + '–' + b);

  /* Nächster Abschnitt gleicher Länge in derselben Sure (null am Ende der Sure) */
  Q.hifzNext = (o) => {
    const v = D.S[o.s - 1].v; if (o.to >= v) return null;
    return { s: o.s, from: o.to + 1, to: Math.min(v, o.to + 1 + (o.to - o.from)) };
  };
  /* Erster noch nicht gekonnter Abschnitt einer Sure (höchstens 5 Verse); kann man alles, die ersten Verse zum Auffrischen */
  Q.hifzFirst = (n) => {
    const [a, b] = D.surahRange(n);
    let i = a; while (i < b && S.isKnown(i)) i++;
    if (i === b) i = a;
    let e = i; while (e + 1 < b && e - i < 4 && S.isKnown(e + 1) === S.isKnown(i)) e++;
    return { s: n, from: i - a + 1, to: e - a + 1 };
  };
  const hifzUrl = (o) => '/learn/hifz?s=' + o.s + '&from=' + o.from + '&to=' + o.to + '&go=1';

  /* Karte „Weiterlernen“: angefangener Abschnitt, sonst der nächste; null, wenn es nichts gibt */
  Q.hifzCard = (maxDays = 1e6) => {
    const l = S.hifz; if (!l || !(l.s >= 1 && l.s <= 114) || Q.dayNum() - l.day > maxDays) return null;
    const nx = l.done ? Q.hifzNext(l) : null; if (l.done && !nx) return null;
    const o = nx || l;
    return h('a.card.resume.hifz-resume', { href: '#' + (nx ? hifzUrl(nx) : '/learn/hifz?weiter=1') },
      h('div.plan-ic', Q.icon('target', 22)),
      h('div.rt.grow', h('small.muted', nx ? 'Auswendig lernen · nächster Abschnitt' : 'Auswendig lernen · weiter'),
        h('div', h('b', D.S[o.s - 1].tr + ' · ' + span(o.from, o.to))),
        h('p', nx ? 'Den Abschnitt davor hast du geschafft.' : 'Du warst bei Vers ' + (l.from + l.pos) + ', Durchgang ' + (l.blk + 1) + ' von ' + l.rb + '.')),
      Q.icon('right', 22));
  };

  /* Verse einer Sure einzeln an- und abwählen */
  function versesSheet(n) {
    const s = D.S[n - 1], [a, b] = D.surahRange(n);
    const info = h('p.muted', { style: { fontSize: '14px', margin: '0 0 12px' }, 'aria-live': 'polite' });
    const grid = h('div.known-grid');
    const draw = () => {
      const c = S.knownCount(a, b);
      info.textContent = c + ' von ' + s.v + ' ' + Q.plural(s.v, 'Vers', 'Versen') + ' auswendig. Tippe auf die Verse, die du kannst.';
      [...grid.children].forEach((x, k) => { const on = S.isKnown(a + k); x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    };
    for (let k = 1; k <= s.v; k++) grid.appendChild(h('button', { type: 'button', 'aria-label': 'Vers ' + k, onclick: () => { S.setKnown(a + k - 1, a + k, !S.isKnown(a + k - 1)); draw(); } }, k));
    draw();
    const cards = h('button.btn', { type: 'button', onclick: () => {
      const l = []; for (let i = a; i < b; i++) if (S.isKnown(i)) l.push(i);
      const c = S.addToLearn(l);
      Q.toast(!l.length ? 'Wähle zuerst Verse aus, die du kannst.' : c ? c + ' ' + Q.plural(c, 'Karteikarte', 'Karteikarten') + ' hinzugefügt – die App erinnert dich ans Wiederholen.' : 'Diese Verse sind schon in deinen Karteikarten.');
    } }, Q.icon('layers', 18), 'Zum Wiederholen vormerken');
    const sh = Q.sheet({
      title: s.n + '. ' + s.tr, focus: null,
      body: [info,
        h('div.chips', { style: { marginBottom: '12px' } },
          h('button.chip', { type: 'button', onclick: () => { S.setKnown(a, b, true); draw(); } }, 'Alle'),
          h('button.chip', { type: 'button', onclick: () => { S.setKnown(a, b, false); draw(); } }, 'Keine')),
        grid],
      footer: [cards, h('button.btn.primary', { type: 'button', onclick: () => { sh.close(); Q.go(hifzUrl(Q.hifzFirst(n))); } }, Q.icon('target', 18), 'Üben')]
    });
  }

  let filter = 'amma';
  V.known = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Auswendig gelernt', sub: 'Welche Suren du schon kannst', back: '/learn' }));
    const head = h('div.card'), list = h('div.card', { style: { padding: '4px 14px' } });
    const test = h('a.btn.block', { href: '#/learn/quiz?auswendig=1' }, Q.icon('help', 18), 'Auswendiges prüfen (Quiz)');
    const { fmtN, pctLabel } = Q.viz;
    const drawHead = () => {
      test.hidden = S.knownCount() < 4;
      const c = S.knownCount(), full = D.S.filter((s) => S.knownCount(s.start, s.start + s.v) === s.v).length;
      head.replaceChildren(
        h('div.hero-num', pctLabel(c, 6236)),
        h('small.muted', fmtN(c) + ' von 6.236 Versen · ' + full + ' ' + Q.plural(full, 'ganze Sure', 'ganze Suren')),
        h('div.meter', { role: 'img', 'aria-label': pctLabel(c, 6236) + ' des Korans auswendig' }, h('i', { style: { width: (c ? Math.max(0.6, (100 * c) / 6236) : 0) + '%' } })));
    };
    const row = (s) => {
      const a = s.start, b = a + s.v;
      const sub = h('small'), bar = h('i');
      const tick = h('button.known-tick', { type: 'button', onclick: () => {
        const was = S.known, on = S.knownCount(a, b) < s.v;
        S.setKnown(a, b, on);
        Q.toast(s.tr + (on ? ' ist eingetragen.' : ' ist ausgetragen.'), { action: { label: 'Rückgängig', fn: () => S.restoreKnown(was) } });
      } }, Q.icon('check', 20));
      const el = h('div.dl-row',
        h('button.tx.known-open', { type: 'button', onclick: () => versesSheet(s.n) }, h('b', s.n + '. ' + s.tr), sub, h('div.bar', bar)),
        h('a.icon-btn', { href: '#', 'aria-label': s.tr + ' üben', title: 'Üben', onclick: (e) => { e.preventDefault(); Q.go(hifzUrl(Q.hifzFirst(s.n))); } }, Q.icon('target')), tick);
      el.draw = () => {
        const c = S.knownCount(a, b), all = c === s.v;
        sub.textContent = all ? 'Ganz auswendig · ' + s.v + ' Verse' : c ? c + ' von ' + s.v + ' Versen' : s.v + ' Verse';
        bar.style.width = (100 * c) / s.v + '%';
        tick.classList.toggle('on', all); tick.setAttribute('aria-pressed', all); tick.setAttribute('aria-label', s.tr + ' kann ich ganz auswendig');
      };
      el.draw(); return el;
    };
    const drawList = () => {
      const l = filter === 'amma' ? [D.S[0], ...D.S.slice(77).reverse()] : filter === 'some' ? D.S.filter((s) => S.knownCount(s.start, s.start + s.v)) : D.S;
      list.replaceChildren(...(l.length ? l.map(row) : [ui.empty('Noch nichts eingetragen. Hake unter „Juz Amma“ oder „Alle“ an, was du schon kannst.', 'target')]));
    };
    drawHead(); drawList();
    const cont = Q.hifzCard();
    root.append(h('div.stack', head, test, ...(cont ? [cont] : []),
      ui.seg([{ v: 'amma', t: 'Juz Amma' }, { v: 'all', t: 'Alle' }, { v: 'some', t: 'Meine' }], filter, (v) => { filter = v; drawList(); }),
      h('p.muted', { style: { fontSize: '13.5px', margin: '8px 2px 0' } }, 'Haken = die ganze Sure kann ich. Für einzelne Verse tippe auf den Namen.'),
      list));
    const off = Q.bus.on('known', () => { drawHead(); [...list.children].forEach((r) => r.draw && r.draw()); });
    return { el: root, title: 'Auswendig gelernt – Koran', destroy: off };
  };
})();
