/* Bildschirme: Start, Koran-Liste (Suren/Juz/Seiten) und der Leser */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data, S = Q.Store, ui = Q.ui;
  const V = (Q.Views = Q.Views || {});

  const revLabel = (s) => (s.rev === 'M' ? 'Mekka' : 'Medina');

  /* ====================================================================
     START
     ==================================================================== */
  /* ausgesuchte Verse, die auch für sich allein verständlich sind; alle kommen einmal dran, bevor sich einer wiederholt */
  const VOTD = '2:45 2:152 2:153 2:155 2:186 2:201 2:261 2:263 2:269 3:8 3:92 3:134 3:190 3:191 4:36 4:58 4:86 4:110 5:8 6:59 6:160 6:162 7:23 7:31 7:55 7:56 7:204 8:2 9:71 9:119 9:129 10:57 10:62 11:6 11:115 12:86 12:87 13:28 14:7 14:24 14:40 14:41 15:49 16:18 16:90 16:97 16:128 17:9 17:23 17:24 17:36 17:37 17:70 17:80 17:82 18:10 18:46 18:109 19:96 20:46 20:114 21:35 21:83 21:87 21:107 23:118 25:63 25:70 25:74 27:19 27:62 28:77 29:69 30:21 30:22 31:17 31:18 31:27 33:41 33:56 33:70 35:3 35:15 35:34 39:10 39:53 40:44 40:60 41:30 41:34 42:19 42:25 42:43 49:10 49:13 50:16 51:56 55:60 57:4 59:18 59:22 59:23 62:10 63:9 64:11 64:16 65:3 67:2 67:15 73:8 76:9 93:5 94:5 94:6 95:4 99:7'.split(' ');
  function verseOfDay() {
    const day = Q.dayNum(), n = VOTD.length;   // 47 ist teilerfremd zur Anzahl: jeder Vers genau einmal je Runde, benachbarte Tage weit auseinander
    const [s, a] = VOTD[(day * 47) % n].split(':').map(Number);
    return D.idx(s, a);
  }

  /* Datum, dazu das islamische Datum (nach dem Umm-al-Qura-Kalender berechnet), wenn der Browser es kennt */
  function dateLine() {
    const d = new Date(), out = [d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })];
    try {
      const f = new Intl.DateTimeFormat('de-DE-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' });
      if (/^islamic/.test(f.resolvedOptions().calendar)) { const p = {}; f.formatToParts(d).forEach((x) => { p[x.type] = x.value; }); if (p.day && p.month && p.year) out.push(p.day + '. ' + p.month + ' ' + p.year); }
    } catch (e) { /* dann nur das gewöhnliche Datum */ }
    return out.join('  ·  ');
  }

  V.home = () => {
    const root = h('div');
    const last = S.last;
    const st = S.learnStats();
    const today = S.today();

    root.appendChild(h('section.hero',
      h('div.row',
        h('div', h('h1', 'Koran'), h('p', 'Lesen · Hören · Lernen')),
        h('div.ar', { lang: 'ar' }, 'القرآن الكريم')),
      h('p.hero-date', dateLine())));

    const stack = h('div.stack', { style: { marginTop: '14px' } });
    root.appendChild(stack);

    /* weiterlesen */
    if (last != null && last >= 0 && last < 6236) {
      const r = D.ref(last), s = D.S[r.s - 1];
      stack.appendChild(h('a.card.resume', { href: '#/read/' + r.s + '/' + r.a },
        ui.rosette(r.s),
        h('div.rt.grow', h('small.muted', 'Weiterlesen'), h('div', h('b', s.tr + ' · Vers ' + r.a)), h('p', D.shortText(last, 110))),
        Q.icon('right', 22)));
    } else {
      stack.appendChild(h('a.card.resume', { href: '#/read/1' },
        ui.rosette(1),
        h('div.rt.grow', h('small.muted', 'Los geht’s'), h('div', h('b', 'Mit Al-Fatiha beginnen')), h('p', 'Die Eröffnung – die erste Sure des Korans.')),
        Q.icon('right', 22)));
    }

    /* weitere zuletzt gelesene Suren (z. B. Al-Kahf am Freitag neben dem laufenden Lesen) */
    const more = last != null ? S.places.filter((i) => D.sOf[i] !== D.sOf[last]).slice(0, 3) : [];
    if (more.length) stack.appendChild(h('nav.places', { 'aria-label': 'Zuletzt gelesen' }, h('small.muted', 'Auch zuletzt gelesen'),
      h('div.chips', more.map((i) => { const r = D.ref(i); return h('a.chip', { href: '#/read/' + r.s + '/' + r.a }, D.S[r.s - 1].tr + ' ' + r.s + ':' + r.a); }))));

    /* zuletzt auswendig gelernt */
    const hc = Q.hifzCard(14); if (hc) stack.appendChild(hc);
    const ac = Q.arabicCard(); if (ac) stack.appendChild(ac);

    /* Leseplan */
    stack.appendChild(Q.Plan.homeCard());

    /* heute */
    const mins = Math.round((today.l || 0) / 60);
    const learnCard = h('div.card',
      h('div.row.between', h('h2', 'Heute'), h('a.chip', { href: '#/stats' }, Q.icon('chart', 16), 'Statistik')),
      h('div.stat-row',
        h('div.stat', h('b', mins), h('small', 'Min. gehört')),
        h('div.stat', h('b', st.due), h('small', 'Karten fällig')),
        h('div.stat', h('b', st.total), h('small', 'Karteikarten'))),
      h('div.row.gap-s', { style: { marginTop: '12px' } },
        st.due ? h('a.btn.primary.grow', { href: '#/learn/review' }, Q.icon('layers', 18), 'Wiederholen (' + st.due + ')') : h('a.btn.primary.grow', { href: '#/learn' }, Q.icon('learn', 18), 'Lernen'),
        h('a.btn.grow', { href: '#/learn/quiz' }, Q.icon('help', 18), 'Quiz')));
    stack.appendChild(learnCard);

    /* Vers des Tages */
    const vi = verseOfDay(), vr = D.ref(vi);
    const votd = h('div.card.votd',
      h('div.row.between', h('h2', 'Vers des Tages'), h('span.muted', { style: { fontSize: '13px' } }, D.S[vr.s - 1].tr + ' ' + vr.s + ':' + vr.a)),
      h('p.ar-line.ar', { lang: 'ar', style: { fontSize: 'calc(var(--ar-size) * .9)', lineHeight: 2.1, textAlign: 'right', margin: '8px 0' } }, D.ar[vi]),
      h('p.de', D.de[vi]),
      h('div.row.gap-s', { style: { marginTop: '12px' } },
        h('button.btn.small', { type: 'button', onclick: () => Q.Player.play(Q.Player.items(vi, vi + 1, { bsmFirst: false }), { single: true, ctx: 'votd' }) }, Q.icon('play', 16), 'Anhören'),
        h('a.btn.small', { href: '#/read/' + vr.s + '/' + vr.a }, 'Zur Sure'),
        h('button.btn.small.ghost', { type: 'button', 'aria-label': 'Als Bild teilen', title: 'Als Bild teilen', onclick: () => ui.verseImage(vi) }, Q.icon('image', 16)),
        h('button.btn.small.ghost', { type: 'button', 'aria-label': 'Kopieren', title: 'Kopieren', onclick: async () => { await Q.copyText(D.plain(vi)); Q.toast('Kopiert.'); } }, Q.icon('copy', 16))));
    stack.appendChild(votd);

    /* Schnellzugriff */
    root.appendChild(ui.sec('Schnellzugriff'));
    const T = (href, ar, name, sub) => h('a.tile', { href }, h('div.ar', { lang: 'ar' }, ar), h('b', name), h('small', sub));
    root.appendChild(h('div.tile-grid',
      T('#/read/1', D.surah(1).ar, 'Al-Fatiha', 'Die Eröffnung'),
      T('#/read/2/255', 'آية الكرسي', 'Ayat al-Kursi', '2:255 · Thronvers'),
      T('#/read/36', D.surah(36).ar, 'Ya-Sin', 'Sure 36'),
      T('#/read/18', D.surah(18).ar, 'Al-Kahf', 'Die Höhle'),
      T('#/read/55', D.surah(55).ar, 'Ar-Rahman', 'Der Allerbarmer'),
      T('#/read/67', D.surah(67).ar, 'Al-Mulk', 'Die Herrschaft'),
      T('#/juz/30', 'جزء عم', 'Juz Amma', 'Der 30. Teil'),
      T('#/read/112', D.surah(112).ar, 'Al-Ikhlas', 'Die Aufrichtigkeit')));

    /* Installation / Offline-Hinweis */
    const hint = h('div');
    root.appendChild(h('div', { style: { marginTop: '18px' } }, hint));
    const drawInstall = () => {
      hint.innerHTML = '';
      if (Q.isStandalone()) return;
      if (Q.canInstall()) hint.appendChild(h('div.card.row', h('div.grow', h('b', 'Als App installieren'), h('p.muted', { style: { fontSize: '14px' } }, 'Startet wie eine App und funktioniert offline.')), h('button.btn.primary', { type: 'button', onclick: () => Q.install() }, Q.icon('download', 18), 'Installieren')));
      else if (Q.isIOS()) hint.appendChild(h('div.notice', Q.icon('info', 16), ' Auf dem iPhone: Teilen-Symbol antippen → „Zum Home-Bildschirm“, dann läuft die App wie eine normale App und offline.'));
    };
    drawInstall();
    root.appendChild(h('div.card.row', { style: { marginTop: '14px' } },
      h('div.grow', h('b', 'App weitergeben'), h('p.muted', { style: { fontSize: '14px' } }, 'Link und QR-Code an Familie und Freunde schicken.')),
      h('button.btn.primary', { type: 'button', onclick: () => Q.share() }, Q.icon('share', 18), 'Teilen')));
    const off = Q.bus.on('install', drawInstall);
    return { el: root, title: 'Koran', destroy: off };
  };

  /* ====================================================================
     KORAN-LISTE
     ==================================================================== */
  V.library = (tab = 'surah') => {
    const root = h('div');
    root.appendChild(ui.topbar({ title: 'Koran', sub: '114 Suren · 30 Teile · 604 Seiten', actions: [Q.iconBtn('calendar', 'Leseplan', () => Q.go('/plan'))] }));
    const body = h('div');
    const seg = ui.seg([{ v: 'surah', t: 'Suren' }, { v: 'juz', t: 'Juz' }, { v: 'page', t: 'Seite' }], tab, (v) => Q.replace('/quran' + (v === 'surah' ? '' : '/' + v)));
    root.append(seg, h('div', { style: { height: '12px' } }), body);

    const folder = S.settings.reciter;
    if (tab === 'surah') {
      const lastS = S.last != null ? D.sOf[S.last] : 0;
      const inp = h('input.field', { type: 'search', placeholder: 'Sure suchen (Name oder Nummer) …', 'aria-label': 'Sure suchen', autocomplete: 'off' });
      const list = h('div.list.two');
      body.append(h('div.search-box', Q.icon('search', 18), inp), h('div', { style: { height: '6px' } }), list);
      const draw = () => {
        const q = inp.value.trim();
        const fq = D.foldLa(q), aq = D.foldAr(q);
        list.innerHTML = '';
        let n = 0;
        for (const s of D.S) {
          if (q && !(String(s.n) === q || D.nameMatch(s, q) || (fq && D.foldLa(s.de).includes(fq)) || (aq && /[؀-ۿ]/.test(q) && D.foldAr(s.ar).includes(aq)))) continue;
          n++;
          const complete = Q.Offline.surahCount(folder, s.n) === s.v;
          list.appendChild(h('a.item.wrap' + (s.n === lastS ? '.cur' : ''), { href: '#/read/' + s.n },
            ui.rosette(s.n),
            h('div.tx', h('b', s.tr), h('small', s.de + ' · ' + revLabel(s) + ' · ' + s.v + ' Verse')),
            h('span.marks', complete ? h('span', { title: 'Offline verfügbar' }, Q.icon('cloud', 16)) : null),
            h('span.arn', { lang: 'ar' }, s.ar)));
        }
        if (!n) list.appendChild(ui.empty('Keine Sure gefunden.', 'search'));
      };
      inp.addEventListener('input', Q.debounce(draw, 120));
      draw();
    } else if (tab === 'juz') {
      const list = h('div.list');
      for (let n = 1; n <= 30; n++) {
        const [a] = D.juzRange(n), r = D.ref(a), s = D.S[r.s - 1];
        list.appendChild(h('a.item.wrap', { href: '#/juz/' + n },
          ui.rosette(n),
          h('div.tx', h('b', 'Juz ' + n), h('small', 'ab ' + s.tr + ' ' + r.s + ':' + r.a + ' · Seite\u00a0' + D.pageOf(a))),
          h('span.arn', { lang: 'ar', dir: 'rtl', style: { fontSize: '20px', whiteSpace: 'nowrap' } }, D.words(a).filter((w) => w !== '۞').slice(0, 2).join(' ').replace(/۞/g, ''))));
      }
      body.appendChild(list);
    } else {
      const inp = h('input.field.num-input', { type: 'number', min: 1, max: 604, inputmode: 'numeric', placeholder: '1–604', 'aria-label': 'Seitenzahl' });
      const go = () => { const n = +inp.value; if (n >= 1 && n <= 604) Q.go('/page/' + n); else Q.toast('Bitte eine Seite von 1 bis 604 eingeben.'); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      const lastP = S.last != null ? D.pageOf(S.last) : 0;
      const grid = h('div.page-grid');
      for (let n = 1; n <= 604; n++) grid.appendChild(h('a' + (n === lastP ? '.on' : ''), { href: '#/page/' + n }, n));
      body.append(...[
        h('p.muted', { style: { marginBottom: '10px', fontSize: '14px' } }, 'Seitenzählung der Medina-Ausgabe (Mushaf, 604 Seiten).'),
        h('div.row.gap-s', inp, h('button.btn.primary', { type: 'button', onclick: go }, 'Seite öffnen')),
        lastP ? h('a.btn.block', { href: '#/page/' + lastP, style: { marginTop: '12px' } }, Q.icon('book', 18), 'Weiterlesen auf Seite ' + lastP) : null,
        ui.sec('Alle Seiten'), grid].filter(Boolean));
    }
    return { el: root, title: 'Koran' };
  };

  /* ====================================================================
     LESER (Sure / Juz / Seite)
     ==================================================================== */
  V.reader = ({ kind, n, ayah }) => {
    const set = S.settings, flow = !!set.flow;   // flow: fortlaufender Text wie im gedruckten Koran
    let a, b, title, sub, prevHref = null, nextHref = null, prevTxt = '', nextTxt = '';
    if (kind === 'surah') {
      if (!(n >= 1 && n <= 114)) return V.notFound();
      const s = D.surah(n); [a, b] = D.surahRange(n);
      title = s.n + '. ' + s.tr;
      sub = s.de + ' · Juz ' + D.juzOf(a) + ' · ' + s.v + ' Verse';
      if (n > 1) { prevHref = '#/read/' + (n - 1); prevTxt = D.surah(n - 1).tr; }
      if (n < 114) { nextHref = '#/read/' + (n + 1); nextTxt = D.surah(n + 1).tr; }
    } else if (kind === 'juz') {
      if (!(n >= 1 && n <= 30)) return V.notFound();
      [a, b] = D.juzRange(n); title = 'Juz ' + n; sub = 'Seite ' + D.pageOf(a) + '–' + D.pageOf(b - 1);
      if (n > 1) { prevHref = '#/juz/' + (n - 1); prevTxt = 'Juz ' + (n - 1); }
      if (n < 30) { nextHref = '#/juz/' + (n + 1); nextTxt = 'Juz ' + (n + 1); }
    } else {
      if (!(n >= 1 && n <= 604)) return V.notFound();
      [a, b] = D.pageRange(n); const r0 = D.ref(a);
      title = 'Seite ' + n; sub = D.S[r0.s - 1].tr + ' ' + r0.s + ':' + r0.a + ' · Juz ' + D.juzOf(a);
      if (n > 1) { prevHref = '#/page/' + (n - 1); prevTxt = 'Seite ' + (n - 1); }
      if (n < 604) { nextHref = '#/page/' + (n + 1); nextTxt = 'Seite ' + (n + 1); }
    }

    const els = {};      // Index -> Vers-Element
    const root = h('div');

    /* Wischen: nach rechts = vorherige, nach links = nächste Sure (bzw. Juz/Seite) */
    {
      let x0 = 0, y0 = 0, t0 = 0, ok = false;
      root.addEventListener('touchstart', (e) => {
        ok = e.touches.length === 1 && !e.target.closest('input, textarea, select, button, [role=slider]');
        if (ok) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }
      }, { passive: true });
      root.addEventListener('touchend', (e) => {
        if (!ok) return; ok = false;
        const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
        if (Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * 0.5 || Date.now() - t0 > 700) return;
        const href = dx > 0 ? prevHref : nextHref;
        if (href) { window.scrollTo(0, 0); Q.go(href.slice(1)); }
      }, { passive: true });
    }
    const bsmEls = {};   // Surennr -> Basmala-Element

    /* Wiedergabe */
    // Verse bis zum Ende laden – „single“ hält nach einem Vers an
    const startFrom = (i, bsmFirst, single) => {
      const extend = kind === 'surah' ? Q.Player.nextSurahExtender(b - 1) : null;
      Q.Player.play(Q.Player.items(i, b, { bsmFirst }), { extend, single, ctx: 'read' });
    };
    const inView = (it) => !!it && it.i >= a && it.i < b;
    const onPlay = (i, single) => {
      const it = Q.Player.item;
      // Derselbe Vers: Pause/Weiter – ist er schon zu Ende, beginnt er von vorn
      // (nur wenn der Modus gleich bleibt – wechselt man zwischen ▶ und „nur dieser Vers“, startet der Vers neu im gewählten Modus)
      const want = !!single;
      if (Q.Player.active && it && !it.bsm && it.i === i && Q.Player.opts.single === want) { Q.Player.toggle(); return; }
      startFrom(i, false, want);
    };
    const topIdx = () => { let best = a; const y = flow ? 96 + set.arSize * 2.4 : 90;   /* im Fließtext endet der vorige Vers oft in derselben Zeile */ for (let i = a; i < b; i++) { const r = els[i].getBoundingClientRect(); if (r.bottom > y) { best = i; break; } } return best; };
    const playAll = () => {
      if (Q.Player.active && Q.Player.opts.ctx === 'read' && inView(Q.Player.item)) { Q.Player.toggle(); return; }
      const st = window.scrollY < 120 ? a : topIdx();
      startFrom(st, st === a, false);   // „Alles abspielen“ spielt immer fortlaufend
    };

    /* Kopf */
    const playBtn = Q.iconBtn('play', 'Alles abspielen', playAll, 'primary');
    const acts = [playBtn];
    if (kind === 'surah' && D.S[n - 1].v > 15) acts.push(Q.iconBtn('jump', 'Zu Vers springen', () => jumpSheet()));
    acts.push(Q.iconBtn('type', 'Darstellung', () => ui.quickSettings()));
    const top = ui.topbar({ title, sub, back: kind === 'surah' ? '/quran' : '/quran/' + kind, actions: acts });
    const prog = h('i'); top.appendChild(h('div.read-prog', { 'aria-hidden': 'true' }, prog));   // feine Linie: wie weit man in der Sure ist
    root.appendChild(top);
    const syncPlayBtn = () => {
      const on = Q.Player.active && Q.Player.opts.ctx === 'read' && inView(Q.Player.item) && (Q.Player.state === 'playing' || Q.Player.state === 'loading');
      playBtn.replaceChildren(Q.icon(on ? 'pause' : 'play'));
      playBtn.setAttribute('aria-label', on ? 'Pause' : 'Alles abspielen');
    };

    /* Sure ohne Versangabe geöffnet, aber früher schon weiter gekommen? Dann die Stelle anbieten.
       Solange man oben bleibt, wird sie nicht durch „Vers 1“ überschrieben. */
    let resume = null, resumeBar = null;
    if (kind === 'surah' && !ayah) {
      const i = S.places.find((x) => x >= a && x < b);
      if (i != null && i - a >= 3) resume = i;
    }

    /* Verse */
    const list = h('div.verses');
    const classes = () => { list.classList.toggle('hide-de', !set.showDe); list.classList.toggle('hide-tr', !set.showTr); };
    classes();

    const banner = (sn, box = list) => {
      const s = D.surah(sn);
      box.appendChild(h('div.surah-banner',
        h('div.ar', { lang: 'ar' }, 'سورة ' + s.ar),
        h('h2', s.n + '. ' + s.tr), h('p', s.de + ' · ' + revLabel(s) + ' · ' + s.v + ' Verse')));
      if (sn !== 1 && sn !== 9) {
        const bs = h('div.basmala.ar', { lang: 'ar', id: 'bsm' + sn }, D.ar[0]);
        bsmEls[sn] = bs; box.appendChild(bs);
      }
    };

    const buildNote = (i) => { const t = S.getNote(i); return t ? h('div.note', { title: 'Notiz bearbeiten', onclick: () => ui.noteSheet(i) }, t) : null; };

    /* Knöpfe eines Verses: Abspielen, nur dieser Vers, Lesezeichen, Mehr */
    const verseActions = (i) => {
      const pb = h('button.icon-btn.pbtn', { type: 'button', 'aria-label': 'Vers abspielen', onclick: () => onPlay(i) });
      const ip = Q.icon('play', 20); ip.classList.add('i-play');
      const ipp = Q.icon('pause', 20); ipp.classList.add('i-pause');
      pb.append(ip, ipp);
      const ob = Q.iconBtn('one', 'Nur diesen Vers abspielen', () => onPlay(i, true));
      ob.classList.add('obtn');
      const bm = h('button.icon-btn.bm' + (S.isBookmarked(i) ? '.on' : ''), { type: 'button', 'aria-label': 'Lesezeichen', onclick: () => ui.bmTap(i) }, ui.bmIcon(i));
      return h('div.v-actions', pb, ob, bm, Q.iconBtn('menu', 'Mehr', () => ui.verseMenu(i)));
    };

    const buildVerse = (i) => {
      const { s, a: ay } = D.ref(i);
      const el = h('article.verse', { id: 'v' + i, dataset: { i } },
        h('div.v-head',
          h('span.v-num', kind === 'surah' ? String(ay) : s + ':' + ay),
          h('span.v-tags', D.isSajda(i) ? h('span', { title: 'Sadschda – Niederwerfung' }, '۩') : null, S.inLearn(i) ? h('span', { title: 'In den Karteikarten' }, Q.icon('layers', 14)) : null),
          verseActions(i)),
        h('p.ar-text', { lang: 'ar', dir: 'rtl' }, D.ar[i] + ' ', h('span.end', '۝' + Q.toAI(ay))),
        h('p.tr-text'),
        h('p.de-text', D.de[i]),
        buildNote(i));
      els[i] = el;
      return el;
    };

    /* Ansicht „Wie im Buch“: Seiten der Medina-Ausgabe mit fortlaufendem Text; Antippen eines Verses öffnet unten seine Karte */
    let card = null, cardI = -1;
    const markFlow = (i) => { els[i].style.setProperty('--bm', 'var(--bm' + S.bmGroup(i) + ')'); els[i].classList.toggle('bm', S.isBookmarked(i)); els[i].classList.toggle('nt', !!S.getNote(i)); };
    const closeCard = () => { if (!card) return; els[cardI].classList.remove('sel'); card.remove(); card = null; cardI = -1; document.body.classList.remove('has-card'); };
    const openCard = (i) => {
      closeCard();
      cardI = i; els[i].classList.add('sel');
      const { s, a: ay } = D.ref(i);
      const tr = set.showTr ? h('p.tr-text', D.tr ? D.tr[i] : '') : null;
      if (tr && !D.tr) D.loadTr().then(() => { tr.textContent = D.tr[i]; }).catch(() => {});
      card = h('section.flow-card', { 'aria-label': 'Ausgewählter Vers' },
        h('article.verse', { dataset: { i } },
          h('div.v-head', h('b', D.S[s - 1].tr + ' ' + s + ':' + ay), verseActions(i), Q.iconBtn('x', 'Schließen', closeCard)),
          h('div.fc-text', tr, h('p.de-text', D.de[i]), buildNote(i))));
      document.body.appendChild(card); document.body.classList.add('has-card');
      sync(false);
    };
    const buildFlow = () => {
      let i = a;
      while (i < b) {
        const p = D.pageOf(i), end = Math.min(b, D.pageRange(p)[1]);
        const box = h('section.flow-page', { 'aria-label': 'Seite ' + p },
          h('div.fp-head', h('span', 'Juz ' + D.juzOf(i)), h('span', D.surahOf(i).tr)));
        let par = null;
        for (; i < end; i++) {
          const ay = D.ref(i).a;
          if (ay === 1) { banner(D.sOf[i], box); par = null; }
          if (!par) { par = h('p.flow', { lang: 'ar', dir: 'rtl' }); box.appendChild(par); }
          els[i] = h('span.fv', { id: 'v' + i, dataset: { i } }, D.ar[i] + '\u00a0', h('span.end', '۝' + Q.toAI(ay)));
          markFlow(i);
          par.append(els[i], ' ');
        }
        box.appendChild(h('div.fp-foot', p));
        list.appendChild(box);
      }
      list.addEventListener('click', (e) => {
        const el = e.target.closest('.fv'); if (!el) return;
        const k = +el.dataset.i; if (k === cardI) closeCard(); else openCard(k);
      });
    };

    root.appendChild(h('div.view-switch', ui.seg([{ v: 'v', t: 'Vers für Vers' }, { v: 'f', t: 'Wie im Buch' }], flow ? 'f' : 'v', (v) => S.setSetting('flow', v === 'f'))));
    if (flow) { list.classList.add('is-flow'); buildFlow(); }
    else for (let i = a; i < b; i++) {
      if (D.ref(i).a === 1) banner(D.sOf[i]);
      list.appendChild(buildVerse(i));
    }
    if (resume != null) {
      resumeBar = h('div.resume-bar', h('button.chip', { type: 'button', onclick: () => { const i = resume; resume = null; resumeBar.remove(); scrollToVerse(i); } },
        Q.icon('jump', 16), 'Weiter bei Vers ' + D.ref(resume).a));
      root.appendChild(resumeBar);
    }
    root.appendChild(list);

    /* Leseplan: Hinweis unter den Seiten, die gerade dran sind (bis zum heutigen Abschnitt) */
    const planBar = h('div');
    const drawPlan = () => {
      const x = kind === 'page' && Q.Plan.info();
      if (!x || x.complete || n < x.from || n > Math.max(x.t2, x.next)) { planBar.replaceChildren(); return; }
      const last = n === x.t2 && x.done < x.due;
      planBar.replaceChildren(h('a.plan-bar', { href: '#/plan' }, Q.icon('calendar', 18),
        h('span', h('b', 'Leseplan · ' + (x.over ? 'Zeitraum vorbei' : 'Tag ' + x.d + ' von ' + x.days)),
          h('small', Q.Plan.status(x) + (last ? ' Seite ' + n + ' ist die letzte für heute.' : '')))));
    };
    if (kind === 'page') drawPlan();
    root.appendChild(planBar);

    /* Navigation unten */
    root.appendChild(h('div.reader-nav',
      prevHref ? h('a.btn', { href: prevHref }, Q.icon('left', 18), prevTxt) : null,
      nextHref ? h('a.btn.primary', { href: nextHref }, nextTxt, Q.icon('right', 18)) : null));

    /* Umschrift nachladen */
    const fillTr = () => {
      if (!D.tr || flow) return;
      for (let i = a; i < b; i++) { const p = els[i].querySelector('.tr-text'); if (p && !p.textContent) p.textContent = D.tr[i]; }
    };
    if (set.showTr) D.loadTr().then(fillTr).catch(() => {});

    /* Springen */
    const scrollToVerse = (i, flash = true) => {
      const el = els[i]; if (!el) return;
      if (i === a && kind === 'surah') window.scrollTo({ top: 0, behavior: 'instant' });
      else Q.settle(() => el.isConnected && el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      if (flash) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1900); }
    };
    function jumpSheet() {
      const cnt = D.S[n - 1].v;
      const inp = h('input.field.num-input', { type: 'number', min: 1, max: cnt, inputmode: 'numeric', placeholder: '1–' + cnt });
      const go = (v) => { v = Math.max(1, Math.min(cnt, v)); sh.close(); setTimeout(() => scrollToVerse(a + v - 1), 240); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && inp.value) go(+inp.value); });
      const quick = [1, Math.round(cnt * .25), Math.round(cnt * .5), Math.round(cnt * .75), cnt].filter((v, k, arr) => v >= 1 && arr.indexOf(v) === k);
      const sh = Q.sheet({
        title: 'Zu Vers springen',
        body: [h('div.row.gap-s', inp, h('button.btn.primary', { type: 'button', onclick: () => inp.value && go(+inp.value) }, 'Springen')),
          h('div.chips', { style: { marginTop: '14px' } }, quick.map((v) => h('button.chip', { type: 'button', onclick: () => go(v) }, 'Vers ' + v)))]
      });
    }

    /* Hervorhebung beim Abspielen */
    let hl = null, followable = false;
    const sync = (scroll) => {
      if (hl) { hl.classList.remove('playing'); hl.removeAttribute('data-ps'); hl = null; }
      const cv = card && card.firstChild; if (cv) cv.removeAttribute('data-ps');
      const it = Q.Player.item, st = Q.Player.state;
      syncPlayBtn();
      if (!it || st === 'idle') return;
      const el = it.bsm ? bsmEls[D.sOf[it.i]] : els[it.i];
      if (!el) { followable = false; return; }
      followable = true;
      el.classList.add('playing'); el.dataset.ps = st; hl = el;
      if (cv && !it.bsm && it.i === cardI) cv.dataset.ps = st;
      if (scroll && set.autoScroll) { const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - (card ? card.offsetHeight : 0) - 140) el.scrollIntoView({ block: card || r.height > innerHeight * .6 ? 'start' : 'center', behavior: 'smooth' }); }
    };
    const offs = [];
    const drawProg = Q.throttle(() => { const r = list.getBoundingClientRect(), span = r.height - innerHeight * 0.6; prog.style.transform = 'scaleX(' + (span > 0 ? Math.max(0, Math.min(1, (60 - r.top) / span)) : 0) + ')'; }, 80);
    window.addEventListener('scroll', drawProg, { passive: true }); offs.push(() => window.removeEventListener('scroll', drawProg));
    offs.push(Q.bus.on('player', () => sync(false)));
    offs.push(Q.bus.on('player:item', ({ item }) => {
      if (item && followable && kind === 'surah' && Q.Player.opts.ctx === 'read' && D.sOf[item.i] !== n && set.autoScroll) { const r = D.ref(item.i); Q.replace('/read/' + r.s + '/' + (item.bsm ? 1 : r.a)); return; }
      // offene Vers-Karte wandert beim Hören mit – so liest man die Übersetzung zum laufenden Vers
      if (card && item && !item.bsm && els[item.i] && item.i !== cardI && Q.Player.opts.ctx === 'read') openCard(item.i);
      sync(true);
    }));
    offs.push(closeCard);
    if (kind === 'page') { const dp = Q.debounce(drawPlan, 200); offs.push(Q.bus.on('read', dp), Q.bus.on('plan', dp)); }
    offs.push(Q.bus.on('bookmarks', (i) => {
      const el = flow ? (els[i] && markFlow(i), card && i === cardI && card) : els[i]; if (!el) return;
      const btn = el.querySelector('.icon-btn.bm'), on = S.isBookmarked(i);
      btn.classList.toggle('on', on); btn.replaceChildren(ui.bmIcon(i));
    }));
    offs.push(Q.bus.on('notes', (i) => {
      const el = flow ? (els[i] && markFlow(i), card && i === cardI && card.querySelector('.fc-text')) : els[i]; if (!el) return;
      const old = el.querySelector('.note'); if (old) old.remove();
      const nn = buildNote(i); if (nn) el.appendChild(nn);
    }));
    offs.push(Q.bus.on('srs', () => {
      if (flow) return;
      for (let i = a; i < b; i++) { const tag = els[i].querySelector('.v-tags'); const want = S.inLearn(i); const has = !!tag.querySelector('.ic'); if (want !== has) { tag.querySelector('.ic')?.parentNode.remove(); if (want) tag.appendChild(h('span', { title: 'In den Karteikarten' }, Q.icon('layers', 14))); } }
    }));
    offs.push(Q.bus.on('settings', (k) => {
      if (k === 'flow') {   // andere Ansicht: an derselben Stelle neu aufbauen
        const path = '/' + (kind === 'surah' ? 'read' : kind) + '/' + n + (window.scrollY < 120 ? '' : '/' + (topIdx() - a + 1));
        if (location.hash === '#' + path) Q.rerender(); else Q.replace(path);
        return;
      }
      if (k === 'showTr' && card) openCard(cardI);
      if (k === 'showDe' || k === 'showTr' || k === '*') classes();
      if (k === 'showTr' || k === 'tr-loaded' || k === '*') { if (set.showTr) D.loadTr().then(fillTr).catch(() => {}); }
    }));

    /* Leseposition merken */
    let io = null;
    const visible = new Set();
    const saveLast = Q.throttle(() => {
      if (!visible.size || (resume != null && window.scrollY < 120)) return;
      const i = Math.min(...visible);
      if (S.last !== i) { S.setLast(i); S.bump('v', 1); }
      S.notePlace(i);
    }, 1500);

    /* Gelesen: ein Vers zählt, wenn er gut 1,5 Sekunden lang (größtenteils) auf dem Bildschirm zu sehen war */
    const onScreen = new Map(); // Index -> seit wann sichtbar
    let readIo = null, readT = null;
    const tickRead = () => {
      if (document.hidden) return;
      const now = Date.now();
      for (const [i, t0] of onScreen) if (now - t0 >= 1500) { S.markRead(i); onScreen.delete(i); }
    };

    const mounted = () => {
      if (ayah && els[a + ayah - 1]) scrollToVerse(a + ayah - 1, true); else window.scrollTo(0, 0);
      io = new IntersectionObserver((es) => {
        for (const e of es) { const i = +e.target.dataset.i; if (e.isIntersecting) visible.add(i); else visible.delete(i); }
        saveLast();
      }, { rootMargin: '-90px 0px -55% 0px' });
      for (let i = a; i < b; i++) io.observe(els[i]);
      readIo = new IntersectionObserver((es) => {
        for (const e of es) {
          const i = +e.target.dataset.i;
          const seen = e.isIntersecting && (e.intersectionRatio >= 0.6 || e.intersectionRect.height >= innerHeight * 0.35); // lange Verse passen nie ganz auf den Bildschirm
          if (seen) { if (!onScreen.has(i) && S.wantsRead(i)) onScreen.set(i, Date.now()); } else onScreen.delete(i);
        }
      }, { rootMargin: '-60px 0px -70px 0px', threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] });
      for (let i = a; i < b; i++) readIo.observe(els[i]);
      readT = setInterval(tickRead, 500);
      sync(false);
    };
    return { el: root, title: title + ' – Koran', mounted, noScrollReset: true, destroy: () => { offs.forEach((f) => f()); io && io.disconnect(); readIo && readIo.disconnect(); clearInterval(readT); } };
  };

  V.notFound = () => ({ el: h('div', ui.topbar({ title: 'Nicht gefunden', back: '/' }), h('div.empty', Q.icon('search', 34), h('p', 'Diese Seite gibt es nicht.'), h('a.btn.primary', { href: '#/', style: { marginTop: '14px' } }, 'Zur Startseite'))), title: 'Nicht gefunden' });
})();
