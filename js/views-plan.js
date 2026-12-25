/* Leseplan: den ganzen Koran in einer gewählten Zahl von Tagen lesen (Khatm) */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data, S = Q.Store, ui = Q.ui;
  const V = (Q.Views = Q.Views || {});

  const NP = 604;                               // Seiten der Medina-Ausgabe
  const CHOICES = [7, 15, 30, 60, 120, 365];    // Dauer in Tagen zum Antippen

  const fmtN = (n) => Number(n || 0).toLocaleString('de-DE');
  const pages = (n) => fmtN(n) + ' ' + Q.plural(n, 'Seite', 'Seiten');
  const span = (p1, p2) => (p2 > p1 ? 'Seite ' + p1 + '–' + p2 : 'Seite ' + p1);
  const fmtDay = (d, opt) => new Date(d * 86400000).toLocaleDateString('de-DE', Object.assign({ timeZone: 'UTC' }, opt));
  const perDay = (total, days) => { const n = total / days; return (Number.isInteger(n) ? '' : '≈ ') + pages(Math.max(1, Math.round(n))) + ' am Tag'; };
  const meter = (v, n, label) => h('div.meter', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': n, 'aria-valuenow': v, 'aria-label': label },
    h('i', { style: { width: (v > 0 ? Math.max(1, (100 * v) / n) : 0) + '%' } }));

  /* ====================================================================
     RECHNEN: welche Seiten an welchem Tag, was ist schon gelesen
     ==================================================================== */
  const P = (Q.Plan = {
    from() { const f = S.plan && S.plan.from; return f >= 1 && f <= NP ? f : 1; },
    total() { return NP - this.from() + 1; },
    /* Plan-Tag k (1 = Starttag): erste und letzte Seite */
    dayPages(k) {
      const f = this.from(), n = this.total(), d = S.plan.days;
      return [f + Math.floor((n * (k - 1)) / d), f + Math.floor((n * k) / d) - 1];
    },
    verses(p1, p2) { return [D.pageRange(p1)[0], D.pageRange(p2)[1]]; },
    /* eine Seite ist geschafft, wenn alle ihre Verse seit dem Start des Plans gelesen wurden */
    pageDone(p) { const [a, b] = D.pageRange(p); for (let i = a; i < b; i++) if (!S.planHas(i)) return false; return true; },
    donePages(p1, p2) { let n = 0; for (let p = p1; p <= p2; p++) if (this.pageDone(p)) n++; return n; },
    firstOpen(p1 = this.from(), p2 = NP) { for (let p = p1; p <= p2; p++) if (!this.pageDone(p)) return p; return 0; },
    /* Seite öffnen – gleich beim ersten Vers, der noch fehlt */
    href(p) {
      const [a, b] = D.pageRange(p);
      let i = a; while (i < b && S.planHas(i)) i++;
      return '#/page/' + p + (i > a && i < b ? '/' + (i - a + 1) : '');
    },
    info() {
      const p = S.plan; if (!p) return null;
      const d = Q.dayNum() - p.start + 1, days = p.days, from = this.from(), total = this.total();
      const k = Math.max(1, Math.min(d, days));          // Plan-Tag von heute (nach dem Ende: der letzte)
      const [t1, t2] = this.dayPages(k);
      const done = this.donePages(from, NP);
      return {
        d: Math.max(1, d), days, k, from, total, done, t1, t2,
        todayDone: this.donePages(t1, t2), todayN: t2 - t1 + 1,
        due: d > days ? total : t2 - from + 1,           // bis heute Abend fällig
        dueBefore: d > days ? total : t1 - from,         // bis gestern fällig
        next: this.firstOpen(), complete: done === total, over: d > days
      };
    },
    status(x) {
      if (x.complete) return 'Geschafft – du hast den ganzen Koran gelesen.';
      if (x.over) return 'Der geplante Zeitraum ist vorbei. Noch ' + pages(x.total - x.done) + ' offen – du kannst die Dauer verlängern.';
      if (x.done >= x.due) return 'Tagesziel erreicht' + (x.done > x.due ? ' – ' + pages(x.done - x.due) + ' Vorsprung.' : '. Morgen geht es weiter.');
      if (x.done < x.dueBefore) return 'Du bist im Rückstand: Heute ' + pages(x.due - x.done) + ', um aufzuholen.';
      return 'Heute noch ' + pages(x.due - x.done) + '.';
    }
  });

  /* Rückmeldung beim Lesen: Tagesabschnitt geschafft, ganzer Koran geschafft */
  Q.bus.on('read', (e) => {
    const p = S.plan;
    if (!p || !e || !e.plan) return;
    const all = P.donePages(P.from(), NP) === P.total();
    if (all && !p.done) {
      S.updatePlan({ done: Q.dayNum() });
      Q.toast('Geschafft! Du hast den ganzen Koran gelesen.', { action: { label: 'Ansehen', fn: () => Q.go('/plan') }, ms: 9000 });
      return;
    }
    if (!all && p.done) { S.updatePlan({ done: null }); return; }
    if (e.i == null || all) return;
    const x = P.info();
    if (x.over) return;
    const [a, b] = P.verses(x.t1, x.t2);
    if (e.i >= a && e.i < b && x.todayDone === x.todayN) Q.toast('Leseplan: Dein Abschnitt für heute ist geschafft.', { action: { label: 'Plan', fn: () => Q.go('/plan') } });
  });

  /* Seiten als gelesen abhaken (z. B. im gedruckten Koran gelesen) */
  function tickPages(p1, p2, what) {
    const [a, b] = P.verses(p1, p2);
    const snap = S.markRange(a, b);
    if (S.plan && !S.plan.done) Q.toast(what + ' abgehakt (' + span(p1, p2) + ').', { action: { label: 'Rückgängig', fn: () => S.restoreRead(snap) } });
  }
  const tick = (k) => { const [p1, p2] = P.dayPages(k); tickPages(p1, p2, 'Tag ' + k); };

  /* ====================================================================
     KARTE AUF DER STARTSEITE
     ==================================================================== */
  P.homeCard = () => {
    const x = P.info();
    const entry = (icon, title, text) => h('a.card.row.plan-entry', { href: '#/plan' }, h('span.plan-ic', Q.icon(icon, 22)), h('div.grow', h('b', title), h('p.muted', text)), Q.icon('right', 20));
    if (!x) return entry('calendar', 'Leseplan', 'Den ganzen Koran in 30 Tagen lesen – oder in deinem eigenen Tempo.');
    if (x.complete) return entry('check', 'Leseplan geschafft!', 'Du hast den ganzen Koran gelesen. Einen neuen Plan beginnen?');
    const fin = x.todayDone === x.todayN;
    return h('div.card.plan-home',
      h('div.row.between', h('h2', 'Leseplan'), h('a.chip', { href: '#/plan' }, Q.icon('calendar', 16), x.over ? 'Zeit vorbei' : 'Tag ' + x.d + ' von ' + x.days)),
      h('p.plan-today', h('b', 'Heute: ' + span(x.t1, x.t2)), h('span.muted', fin ? ' · geschafft' : ' · ' + fmtN(x.todayDone) + ' von ' + pages(x.todayN))),
      meter(x.todayDone, x.todayN, 'Heutiger Abschnitt'),
      h('p.muted.plan-status', P.status(x)),
      h('div.row.gap-s', { style: { marginTop: '12px' } },
        x.next ? h('a.btn.primary.grow', { href: P.href(x.next) }, Q.icon('book', 18), (x.done ? 'Weiterlesen' : 'Beginnen') + ' · S. ' + x.next) : null,
        h('a.btn', { href: '#/plan' }, 'Plan')));
  };

  /* ====================================================================
     AUSWAHL DER DAUER
     ==================================================================== */
  function durationPicker(value, onChange, min = 1) {
    let total = NP;
    const box = h('div.plan-opts', { role: 'radiogroup', 'aria-label': 'Dauer in Tagen' });
    const own = h('input.field.num-input', { type: 'number', min, max: NP, inputmode: 'numeric', placeholder: 'Tage', 'aria-label': 'Eigene Dauer in Tagen' });
    const paint = () => box.replaceChildren(...CHOICES.filter((c) => c <= total).map((c) =>
      h('button.plan-opt' + (c === value ? '.on' : ''), { type: 'button', role: 'radio', 'aria-checked': String(c === value), disabled: c < min, onclick: () => { own.value = ''; pickV(c); } },
        h('b', c + ' Tage'), h('small', perDay(total, c).replace(' am Tag', '/Tag')))));
    const pickV = (v) => { value = v; paint(); onChange(v); };
    own.addEventListener('input', () => { const v = Math.round(+own.value); if (v >= min && v <= total) pickV(v); });
    if (!CHOICES.includes(value)) own.value = value;
    paint();
    return {
      el: h('div', box, h('label.row.gap-s.plan-own', h('span', 'Eigene Dauer:'), own, h('span', 'Tage'))),
      setTotal(t) { total = t; own.max = t; if (value > t) { value = t; onChange(t); } paint(); }
    };
  }

  /* ====================================================================
     TÄGLICHE ERINNERUNG IM KALENDER
     Eine Web-App darf sich nicht selbst zu einer Uhrzeit melden – der Kalender des Geräts kann das
     ==================================================================== */
  /* erster und Anzahl der Erinnerungstage: ab heute (ist die Uhrzeit vorbei, ab morgen) bis zum letzten Plan-Tag */
  P.reminder = (time) => {
    const p = S.plan; if (!p) return null;
    const [hh, mm] = time.split(':').map(Number), now = new Date();
    const passed = now.getHours() * 60 + now.getMinutes() >= hh * 60 + mm;
    const first = Math.max(p.start, Q.dayNum() + (passed ? 1 : 0)), count = p.start + p.days - first;
    if (count < 1) return null;
    const two = (n) => String(n).padStart(2, '0');
    const day = new Date(first * 86400000).toISOString().slice(0, 10).replace(/-/g, '');
    const endMin = Math.min(hh * 60 + mm + 15, 1439);
    return {
      count, start: day + 'T' + two(hh) + two(mm) + '00', end: day + 'T' + two(Math.floor(endMin / 60)) + two(endMin % 60) + '00',
      title: 'Koran lesen (Leseplan)', url: location.href.split('#')[0] + '#/plan'
    };
  };
  P.ics = (time) => {
    const r = P.reminder(time); if (!r) return '';
    const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Koran-App//Leseplan//DE', 'BEGIN:VEVENT',
      'UID:leseplan-' + S.plan.start + '@koran-app', 'DTSTAMP:' + stamp,
      'DTSTART:' + r.start, 'DTEND:' + r.end, 'RRULE:FREQ=DAILY;COUNT=' + r.count,
      'SUMMARY:' + r.title, 'DESCRIPTION:Dein Abschnitt für heute: ' + r.url,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + r.title, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  };
  const googleUrl = (r) => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(r.title) +
    '&dates=' + r.start + '/' + r.end + '&recur=' + encodeURIComponent('RRULE:FREQ=DAILY;COUNT=' + r.count) +
    '&details=' + encodeURIComponent('Dein Abschnitt für heute: ' + r.url);

  function remindSheet() {
    const time = h('input.field.num-input', { type: 'time', value: '20:00', style: { width: '150px' } });
    const info = h('p.muted', { 'aria-live': 'polite', style: { fontSize: '14px', margin: '10px 0 14px' } });
    const google = h('a.btn.primary.block', { target: '_blank', rel: 'noopener' }, Q.icon('calendar', 18), 'In Google Kalender eintragen');
    const file = h('button.btn.block', {
      type: 'button', style: { marginTop: '8px' },
      onclick: () => { const t = P.ics(time.value); if (t) Q.saveBlob(new Blob([t], { type: 'text/calendar;charset=utf-8' }), 'leseplan-erinnerung.ics'); }
    }, Q.icon('download', 18), 'Anderer Kalender (z. B. iPhone)');
    const upd = () => {
      const r = time.value ? P.reminder(time.value) : null;
      file.disabled = !r;
      if (r) { google.href = googleUrl(r); google.removeAttribute('aria-disabled'); } else { google.removeAttribute('href'); google.setAttribute('aria-disabled', 'true'); }
      info.textContent = r ? fmtN(r.count) + ' ' + Q.plural(r.count, 'Erinnerung', 'Erinnerungen') + ', jeden Tag bis zum Ende des Plans.' : 'Bitte eine Uhrzeit wählen, die noch vor dem Ende des Plans liegt.';
    };
    time.addEventListener('input', upd);
    upd();
    Q.sheet({
      title: 'Täglich erinnern',
      body: [h('p.muted', { style: { fontSize: '14px', marginBottom: '12px' } }, 'Die Erinnerung kommt von deinem Kalender, auch wenn die App geschlossen ist. Zum Abstellen löschst du dort den Termin.'),
        h('label.row.gap-s.plan-own', h('span', 'Uhrzeit'), time), info, google, file],
      focus: time
    });
  }

  /* ====================================================================
     DIE SEITE „LESEPLAN“
     ==================================================================== */
  V.plan = () => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Leseplan', sub: 'Den ganzen Koran lesen', back: '/' }));
    const body = h('div.stack');
    root.appendChild(body);
    let selK = null; // ausgewählter Tag in der Übersicht

    /* --- noch kein Plan: Dauer wählen --- */
    function setup() {
      let days = 30, from = 1;
      const sum = h('p.plan-sum', { 'aria-live': 'polite' });
      const upd = () => {
        const total = NP - from + 1;
        sum.replaceChildren(h('b', perDay(total, days)), h('br'), 'Heute geht es los, fertig bist du am ' + fmtDay(Q.dayNum() + days - 1, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.');
      };
      const picker = durationPicker(days, (v) => { days = v; upd(); });
      const fromInp = h('input.field.num-input', { type: 'number', min: 1, max: NP, inputmode: 'numeric', placeholder: '1', 'aria-label': 'Ab Seite' });
      fromInp.addEventListener('input', () => { const v = Math.round(+fromInp.value || 1); if (v >= 1 && v <= NP) { from = v; picker.setTotal(NP - from + 1); upd(); } });
      upd();
      return [
        h('div.card',
          h('h2', 'Den ganzen Koran lesen'),
          h('p', 'Wähle, in wie vielen Tagen du den Koran einmal ganz lesen möchtest. Die App verteilt die 604 Seiten gleichmäßig auf die Tage und zeigt dir jeden Tag deinen Abschnitt.'),
          h('p.muted', { style: { fontSize: '14px', marginTop: '8px' } }, 'Gezählt wird, was du in der App liest. Liest du im gedruckten Koran, hakst du den Abschnitt einfach ab.')),
        h('div.card',
          h('h2', 'Dauer'),
          picker.el,
          h('details.plan-more',
            h('summary', 'Nicht bei Seite 1 beginnen'),
            h('label.row.gap-s.plan-own', h('span', 'Ab Seite'), fromInp),
            h('p.muted', { style: { fontSize: '13px' } }, 'Die Seiten davor gehören dann nicht zum Plan.')),
          sum,
          h('button.btn.primary.block', { type: 'button', onclick: () => { S.startPlan(days, from); window.scrollTo(0, 0); Q.toast('Leseplan gestartet. Viel Freude beim Lesen!'); } }, Q.icon('calendar', 18), 'Plan starten'))
      ];
    }

    /* --- Plan läuft: Überblick --- */
    function overview(x) {
      const p = S.plan, end = p.start + p.days - 1;
      return h('div.card',
        h('div.row.between', h('h2', x.over ? 'Zeitraum vorbei' : 'Tag ' + x.d + ' von ' + x.days), h('span.muted', { style: { fontSize: '13px' } }, 'bis ' + fmtDay(end, { day: 'numeric', month: 'long' }))),
        h('div.row.between', { style: { alignItems: 'flex-end', marginTop: '6px' } },
          h('div', h('div.hero-num', fmtN(x.done)), h('small.muted', 'von ' + pages(x.total) + ' gelesen' + (x.from > 1 ? ' (ab Seite ' + x.from + ')' : '')))),
        meter(x.done, x.total, 'Gelesene Seiten im Plan'),
        h('p.plan-status', P.status(x)));
    }

    /* --- der heutige Abschnitt --- */
    function today(x) {
      const [a, b] = P.verses(x.t1, x.t2), fin = x.todayDone === x.todayN;
      return h('div.card',
        h('div.row.between', h('h2', x.over ? 'Letzter Abschnitt' : 'Heute'), h('b', span(x.t1, x.t2))),
        h('p.muted', { style: { fontSize: '14px' } }, D.label(a) + ' bis ' + D.label(b - 1)),
        meter(x.todayDone, x.todayN, 'Heutiger Abschnitt'),
        h('small.muted', fin ? 'Geschafft – alle ' + pages(x.todayN) + ' gelesen.' : fmtN(x.todayDone) + ' von ' + pages(x.todayN) + ' gelesen'),
        x.next ? h('a.btn.primary.block', { href: P.href(x.next), style: { marginTop: '12px' } }, Q.icon('book', 18), (x.done ? 'Weiterlesen bei Seite ' : 'Beginnen bei Seite ') + x.next) : null,
        fin ? null : h('p.muted.plan-tick', 'Im gedruckten Koran gelesen? ',
          h('button.inline-link.link-btn', { type: 'button', onclick: () => tick(x.k) }, 'Abschnitt abhaken'),
          ...(x.done < x.dueBefore ? [' oder ', h('button.inline-link.link-btn', { type: 'button', onclick: () => tickPages(x.from, x.t2, 'Alles') }, 'alles bis Seite ' + x.t2)] : [])));
    }

    /* --- alle Tage als Felder, je dunkler, desto mehr gelesen --- */
    function daysCard(x) {
      const viz = Q.viz, p = S.plan, days = p.days, now = Q.dayNum();
      const cols = days <= 35 ? 7 : days <= 120 ? 10 : 20;
      const list = [];
      for (let k = 1; k <= days; k++) { const [p1, p2] = P.dayPages(k); list.push({ k, p1, p2, n: p2 - p1 + 1, dn: P.donePages(p1, p2) }); }
      const lvl = (u) => (!u.dn ? 0 : u.dn === u.n ? 4 : u.dn / u.n <= 0.25 ? 1 : u.dn / u.n <= 0.5 ? 2 : 3);
      const grid = h('div.mosaic', { tabindex: 0, role: 'group', 'aria-label': 'Tage des Plans: gelesener Anteil. Mit den Pfeiltasten auswählen.', style: { gridTemplateColumns: '28px repeat(' + cols + ', minmax(0, 1fr))' } });
      list.forEach((u, j) => {
        const row = Math.floor(j / cols) + 1, col = (j % cols) + 2;
        if (j % cols === 0) grid.appendChild(h('span.rl', { style: { gridRow: row, gridColumn: 1 }, 'aria-hidden': 'true' }, u.k));
        grid.appendChild(h('i.hc.l' + lvl(u) + (u.k === x.d && !x.over ? '.today' : ''), { dataset: { k: j }, style: { gridRow: row, gridColumn: col }, title: 'Tag ' + u.k }));
      });
      const out = viz.readout();
      const select = (j) => {
        selK = Math.max(0, Math.min(list.length - 1, j));
        grid.querySelectorAll('.hc').forEach((c) => c.classList.toggle('sel', +c.dataset.k === selK));
        const u = list[selK], open = P.firstOpen(u.p1, u.p2);
        out.replaceChildren(h('b', 'Tag ' + u.k), ' · ' + viz.longDay(p.start + u.k - 1, now) + ' · ' + span(u.p1, u.p2) + ' · ' + fmtN(u.dn) + ' von ' + fmtN(u.n) + ' gelesen ',
          h('a.inline-link', { href: open ? P.href(open) : '#/page/' + u.p1 }, open ? (u.dn ? 'Weiterlesen' : 'Lesen') : 'Nochmal lesen'),
          ...(u.dn < u.n ? [' ', h('button.inline-link.link-btn', { type: 'button', onclick: () => tick(u.k) }, 'Abhaken')] : []));
      };
      viz.pickable(grid, select, (key) => {
        const m = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[key];
        if (m == null) return false;
        select(selK == null ? x.k - 1 : selK + m); return true;
      });
      const full = list.filter((u) => u.dn === u.n).length;
      if (selK != null && selK < list.length) select(selK);
      else out.replaceChildren(fmtN(full) + ' von ' + fmtN(days) + ' ' + Q.plural(days, 'Tag', 'Tagen') + ' ganz gelesen. Tippe auf einen Tag für Einzelheiten.');
      return h('div.card',
        h('h2', 'Alle Tage'),
        h('div', { style: { marginTop: '10px' } }, grid),
        h('div.viz-legend', 'nichts', ...[0, 1, 2, 3, 4].map((l) => h('i.hc.l' + l)), 'ganz gelesen', ...(x.over ? [] : [h('i.hc.today', { style: { marginLeft: '12px' } }), 'heute'])),
        out,
        viz.tableView(['Tag', 'Datum', 'Seiten', 'Gelesen'], list.map((u) => ['Tag ' + u.k, fmtDay(p.start + u.k - 1, { day: 'numeric', month: 'numeric' }), u.p1 + (u.p2 > u.p1 ? '–' + u.p2 : ''), u.dn + ' / ' + u.n])));
    }

    /* --- Dauer ändern, Plan beenden --- */
    function actions(x) {
      return h('div.card', h('div.menu-list',
        x.over ? null : h('button', { type: 'button', onclick: remindSheet }, Q.icon('calendar', 22), h('div', 'Täglich erinnern', h('small', 'Uhrzeit wählen und in den Kalender eintragen'))),
        h('button', { type: 'button', onclick: () => changeSheet(x) }, Q.icon('clock', 22), h('div', 'Dauer ändern', h('small', 'Gelesenes bleibt erhalten'))),
        h('button', {
          type: 'button',
          onclick: async () => { if (await Q.confirm('Der Plan und sein Fortschritt werden gelöscht. Was du gelesen hast, bleibt in der Statistik.', { ok: 'Plan beenden', danger: true })) { S.stopPlan(); Q.toast('Leseplan beendet.'); } }
        }, Q.icon('x', 22), h('div', 'Plan beenden', h('small', 'Danach kannst du einen neuen beginnen')))));
    }
    function changeSheet(x) {
      const p = S.plan, min = Math.max(1, Math.min(x.d, x.total));
      let days = p.days;
      const sum = h('p.plan-sum', { 'aria-live': 'polite' });
      const upd = () => sum.replaceChildren(h('b', perDay(x.total, days)), h('br'), 'Fertig am ' + fmtDay(p.start + days - 1, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.');
      const picker = durationPicker(days, (v) => { days = v; upd(); }, min);
      picker.setTotal(x.total);
      upd();
      const ok = h('button.btn.primary', { type: 'button', onclick: () => { sh.close(); if (days !== p.days) { S.updatePlan({ days }); Q.toast('Neue Dauer: ' + days + ' Tage.'); } } }, 'Übernehmen');
      const sh = Q.sheet({
        title: 'Dauer ändern',
        body: [h('p.muted', { style: { fontSize: '14px', marginBottom: '12px' } }, 'Die Seiten werden neu auf die Tage verteilt, gezählt ab dem Starttag. Was du schon gelesen hast, bleibt erhalten.'), picker.el, sum],
        footer: [h('button.btn.ghost', { type: 'button', onclick: () => sh.close() }, 'Abbrechen'), ok],
        focus: ok
      });
    }

    /* --- geschafft --- */
    function doneCard() {
      const p = S.plan, took = (p.done || Q.dayNum()) - p.start + 1;
      return h('div.card.plan-done',
        Q.icon('check', 40),
        h('h2', 'Geschafft!'),
        h('p', 'Du hast den ganzen Koran gelesen – in ' + fmtN(took) + ' ' + Q.plural(took, 'Tag', 'Tagen') + '.'),
        h('div.row.gap-s', { style: { justifyContent: 'center', marginTop: '14px', flexWrap: 'wrap' } },
          h('button.btn.primary', { type: 'button', onclick: () => { S.startPlan(p.days, P.from()); Q.toast('Neuer Leseplan: ' + p.days + ' Tage.'); } }, Q.icon('refresh', 18), 'Nochmal ' + p.days + ' Tage'),
          h('button.btn', { type: 'button', onclick: () => S.stopPlan() }, 'Neuen Plan wählen')));
    }

    const draw = () => {
      const x = P.info();
      body.replaceChildren(...(!x ? setup() : x.complete ? [doneCard()] : [overview(x), today(x), daysCard(x), actions(x)]));
    };
    draw();
    const redraw = Q.debounce(draw, 50);
    const offs = [Q.bus.on('plan', redraw), Q.bus.on('read', redraw)];
    return { el: root, title: 'Leseplan – Koran', destroy: () => offs.forEach((f) => f()) };
  };
})();
