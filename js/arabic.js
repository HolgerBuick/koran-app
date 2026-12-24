/* Arabisch verstehen: Wortschatz und Bestandteile der Wörter (data/words.json, erst bei Bedarf geladen) */
(function () {
  'use strict';
  const Q = window.Q, D = Q.Data, S = Q.Store;
  let d = null, loading = null, exs = null;

  const first = (t) => t.replace(/\([^)]*\)/g, '').split(/,| · /)[0].trim();
  const bare = (t) => t.normalize('NFD').replace(/[^\u0621-\u064a]/g, '');

  /* Fürwörter: Person wie im Corpus (3MS = er …) → [wer, wen, wem, wessen] */
  const PRO = {
    '1S': ['ich', 'mich', 'mir', 'mein'], '1P': ['wir', 'uns', 'uns', 'unser'],
    '2MS': ['du', 'dich', 'dir', 'dein'], '2FS': ['du', 'dich', 'dir', 'dein'], '2MP': ['ihr', 'euch', 'euch', 'euer'], '2FP': ['ihr', 'euch', 'euch', 'euer'], '2D': ['ihr beide', 'euch beide', 'euch beiden', 'euer beider'],
    '3MS': ['er', 'ihn', 'ihm', 'sein'], '3FS': ['sie', 'sie', 'ihr', 'ihr'], '3MP': ['sie', 'sie', 'ihnen', 'ihr'], '3FP': ['sie', 'sie', 'ihnen', 'ihr'], '3D': ['sie beide', 'sie beide', 'ihnen beiden', 'ihrer beider']
  };
  const pro = (p, k) => (PRO[p] || PRO[p.replace('M', '').replace('F', '')] || ['', '', '', ''])[k];
  const who = (p) => (p === '3MP' ? 'sie (Mehrzahl)' : p === '3FS' ? 'sie (Einzahl)' : p === '3FP' ? 'sie (Frauen)' : p === '2FP' ? 'ihr (Frauen)' : p === '2FS' ? 'du (zu einer Frau)' : pro(p, 0));
  const REFL = { 1: ['mich', 'uns', 'mir'], 2: ['dich', 'euch', 'dir'], 3: ['sich', 'sich', 'sich'] };
  /* Vorsilben: [Arabisch, kurz, ausführlich] */
  const PRE = {
    w: ['وَ', 'und', 'und'], f: ['فَ', 'so', 'so, da, dann'], b: ['بِ', 'mit', 'mit, in, durch'], S: ['وَ', 'bei', 'Schwur: „bei …“'], k: ['كَ', 'wie', 'wie'],
    s: ['سَ', 'bald', 'zeigt die Zukunft an: „wird …“'], q: ['أَ', 'etwa', 'macht daraus eine Frage'], y: ['يَا', 'o', 'o … (Anrede)'], L: ['لَ', 'wahrlich', 'betont: „wahrlich, gewiss“'],
    l: ['لِ', 'für', 'für, zu (gehörend)'], m: ['لِ', 'damit', 'damit, um zu'], M: ['لِ', 'soll', 'Aufforderung: „soll …“'], D: ['ال', '', 'der, die, das']
  };
  const TWO = { 'ما': ['مَا', 'was'], 'لا': ['لَا', 'nicht'], 'مَن': ['مَنْ', 'wer'] };
  /* Verhältniswörter, die im Arabischen als Hauptwort gelten: „bei ihm“ statt „sein bei“ */
  const PREP = new Set(['عند', 'بين', 'مع', 'تحت', 'خلف', 'دون', 'قبل', 'بعد', 'فوق', 'غير', 'مثل', 'سبحان', 'وراء', 'لدى', 'لدن', 'حول', 'شطر', 'تلقاء', 'خلال', 'حسب', 'ويل'].map(bare));
  const SUBJ = new Set(['إن', 'أن', 'لكن', 'لعل'].map(bare));

  /* „deine Brust“, „eure Gesichter“, aber „dein Herz“ */
  const FEM = new Set('Seele Sache Wahrheit Hand Rechtleitung Huld Barmherzigkeit Nacht Welt Tat Auferstehung Gemeinschaft Quelle Versorgung Schöpfung Frist Gnade Wohnstätte Herrschaft Stunde Brust Vergeltung Erlaubnis Abrechnung Last Erschwernis Erleichterung Bestimmung Zeit Geduld List Vertrautheit Reise Furcht Waise Speise Hilfe Eroberung Schar Frau Flamme Strafe Religion Hölle Erde Stadt Bewahrung Botschaft Ernte Kraft Trinkstelle Sünde Opferstätte Farbe Sippe Reue Breite Bürde Mutter Obhut Vorsicht Sühne Reife Schwester Rückkehr Mühe Seite Trauer Umkehr Wurzel Weise Kunde Höhle Silbermünze Bitte Spur Scham Geschichte Stimme Ware Zusage Stirnlocke Fürsprache Schlafstätte Lüge Gabe Macht Art Ferse Decke Stütze Reichweite Wartezeit Hälfte Weide Fessel Zunge Wange Traglast Niederlage Menge Fahrt Ruhe Gefährtin Liebe Schuld Kehle Anzahl Partei Gewalt Niederschrift Vollmacht Rede Aussage Ehefrau Stelle Gestalt Nachricht Sprache Nase Beute Gruppe Würde Ehre Wahl Herzader Gewohnheit Tochter Elle Karawane Tante Umkehr Nähe Wonne Leute Eltern Nachkommen Früchte Gäste Ähren Zweige Pferde Bäume Festungen Fingerspitzen Zeltwände Linsen Zwiebeln Gurken Pflanzen Heimlichkeiten Entschuldigungen Mittel Schuhe Kleider'.split(' '));
  const ONE = new Set('Vieh Fett Fleisch Gepäck Groll Fellhaar Bittgebet Thron'.split(' '));      // im Arabischen Mehrzahl, im Deutschen nicht
  const my = (p, noun, many) => { const w = pro(p, 3), n = noun.split(' ').pop(); return /beider/.test(w) || !(many && !ONE.has(n) || FEM.has(n) || /^[A-ZÄÖÜ].*(ung|heit|keit|schaft|ion|tät|erei|ucht|urcht|enz)$/.test(n)) ? w : w === 'euer' ? 'eure' : w + 'e'; };

  const OF = /^(einer|eine|eine von|einige|jeder|alle|welcher|die meisten|erster|letzter|edelster|gottesfürchtigster|unseligster|mittlerer|vorbildlichster|ein anderer)$/;      // „einer von ihnen“

  /* deutsche Zeitwort-Form: Mehrzahl, er, früher, Befehl, erlitten | Rest */
  function verb(form, info, obj, soll) {
    const [head, tail] = form.split('|'), f = head.split(' ');
    const [pl, er, past, imp] = f, part = f.slice(4).join(' ');
    const T = info[1], pass = info.endsWith('x'), p = info.slice(2).replace('x', '');
    const n = p[0], many = /[PD]$/.test(p), subj = pro(p, 0);
    let rest = tail == null ? '…' : tail;
    if (!/[…~=]/.test(rest) && obj && !/sich/.test(rest)) rest = '… ' + rest;
    rest = rest.replace('sich3', REFL[n][many ? 1 : 2]).replace('sich', REFL[n][many ? 1 : 0]);
    rest = obj ? rest.replace('…', pro(obj, 1)).replace('~', pro(obj, 2)).replace('=', pro(obj, 3).replace(/([^e].|e[^r])$/, '$1er')) : rest.replace(/(^| )(zu|auf|gegen|vor|mit|über|um|nach|an|von|in) […~]|[…~=]/, '');
    const hard = (s) => /[td]$/.test(s) && !/(rt|ht)$/.test(s) || /[td]$/.test(s) && s === past;
    const st = (s) => (/(ß|s|z|x)$/.test(s) ? s + 't' : s + 'st');
    const du = /t$/.test(er) && /[td]$/.test(pl.replace(/en$/, '')) && !/et$/.test(er) ? er.replace(/dt$/, 'd') + 'st' : st(er.replace(/t$/, ''));   // hält → hältst
    const base = pl.endsWith('en') ? pl.slice(0, -2) : pl.slice(0, -1);
    if (soll && !pass) {                                                     // „er soll es ihm sagen“, abtrennbare Vorsilbe wieder ansetzen
      const inf = pl === 'sind' ? 'sein' : pl, t = rest.trim().split(/\s+/), sep = t[t.length - 1];
      const join = /^(ab|an|auf|aus|bei|dar|durch|ein|empor|entgegen|fest|fort|frei|her|herab|heran|heraus|hervor|hin|hinab|hinaus|hinein|hinweg|los|mit|nach|nieder|um|vor|voran|voraus|weg|zu|zurecht|zurück|zusammen)$/.test(sep || '');
      if (join) t.pop();
      return [subj, { 1: many ? 'sollen' : 'soll', 2: many ? 'sollt' : 'sollst', 3: many ? 'sollen' : 'soll' }[n], ...t, (join ? sep : '') + inf].filter(Boolean).join(' ');
    }
    const irr = { sind: ['bin', 'bist', 'seid'], wissen: ['weiß', 'weißt', 'wisst'], wollen: ['will', 'willst', 'wollt'], 'können': ['kann', 'kannst', 'könnt'], tun: ['tue', 'tust', 'tut'], werden: ['werde', 'wirst', 'werdet'], 'mögen': ['mag', 'magst', 'mögt'], sammeln: ['sammle', 'sammelst', 'sammelt'] }[pl];
    const ihr = irr ? irr[2] : /[td]$|(ch|[^aeiouäöülrhmn])[mn]$/.test(base) ? base + 'et' : base + 't';
    let v;
    if (pass) {
      const w = T === 'P' ? { 1: many ? 'wurden' : 'wurde', 2: many ? 'wurdet' : 'wurdest', 3: many ? 'wurden' : 'wurde' } : { 1: many ? 'werden' : 'werde', 2: many ? 'werdet' : 'wirst', 3: many ? 'werden' : 'wird' };
      return (subj + ' ' + w[n] + ' ' + part).trim();
    }
    if (T === 'M') return ((many ? ihr : imp) + ' ' + rest).replace(/\s+/g, ' ').trim() + '!';
    if (T === 'P') v = n === '2' ? (many ? (past.endsWith('e') ? past + 't' : hard(past) ? past + 'et' : past + 't') : (past.endsWith('e') ? past + 'st' : hard(past) ? past + 'est' : /[sß]$/.test(past) ? past + 'est' : past + 'st')) : many ? (past.endsWith('e') ? past + 'n' : past + 'en') : past;
    else v = n === '3' ? (many ? pl : er) : n === '1' ? (many ? pl : irr ? irr[0] : pl.endsWith('en') ? pl.slice(0, -1) : pl.slice(0, -1) + 'e') : many ? ihr : irr ? irr[1] : du;
    return (subj + ' ' + v + ' ' + rest).replace(/\s+/g, ' ').trim();
  }

  const A = (Q.Arabic = {
    get ready() { return !!d; },
    load() {
      if (d) return Promise.resolve(d);
      if (!loading) {
        loading = (async () => {
          const inl = window.QURAN_INLINE;
          let j = inl && inl.words;
          if (!j) { const r = await fetch('data/words.json'); if (!r.ok) throw new Error('Wörter nicht verfügbar'); j = await r.json(); }
          j.cnt = new Array(j.v.length).fill(0); j.root = new Array(j.v.length).fill('');
          for (const l of j.l) if (l[3] >= 0) { j.cnt[l[3]] += l[2]; j.root[l[3]] = l[1]; }
          j.total = j.w.reduce((n, w) => n + w.length / 3, 0);
          const grp = (g) => j.v.map((x, k) => k).filter((k) => j.v[k][3] === g).sort((a, b) => j.cnt[b] - j.cnt[a] || a - b);
          j.les = []; for (const g of ['h', 'm']) { const x = grp(g); for (let k = 0; k < x.length; k += 10) j.les.push(x.slice(k, k + 10)); if (g === 'h') j.base = j.les.length; }   // m = Aufbau, steht immer hinter h
          return (d = j);
        })();
        loading.catch(() => { loading = null; });
      }
      return loading;
    },
    /* Wort k im Wortschatz: {k, ar, tr, de, n (Anzahl), root} */
    voc(k) { const v = d.v[k]; return { k, ar: v[0], tr: v[1], de: v[2], n: d.cnt[k], root: d.root[k] }; },
    get size() { return d.v.length; },
    lessons() { return d.les; },
    get baseLessons() { return d.base; },                          // so viele Lektionen gehören zu den häufigsten Wörtern, danach kommt der Aufbau
    /* Nummern im Wortschatz je Wort eines Verses (-1 = nicht dabei) */
    ids(i) { const w = d.w[i], o = []; for (let k = 0; k < w.length; k += 3) { const c = d.c[parseInt(w.slice(k, k + 3), 36)]; o.push(c ? d.l[c[0]][3] : -1); } return o; },
    idsIn(a, b) { const s = new Set(); for (let i = a; i < b; i++) for (const k of A.ids(i)) if (k >= 0) s.add(k); return [...s]; },
    /* Anteil aller Wörter im Koran, die man mit den gelernten Grundwörtern erkennt (0–1) */
    coverage() { let n = 0; for (const k in S.words) n += d.cnt[k] || 0; return n / d.total; },
    /* gut geeigneter Beispielvers: kurz, möglichst nur mit Wörtern aus dem Wortschatz */
    example(k) {
      if (!exs) {
        exs = {}; const best = {};
        for (let i = 0; i < 6236; i++) {
          const ids = A.ids(i), n = ids.length; if (n < 3 || n > 40) continue;
          const base = Math.abs(n - 6) + 2 * ids.filter((x) => x < 0).length;
          ids.forEach((x, pos) => {
            if (x < 0) return;
            const m = d.p[d.c[parseInt(d.w[i].substr(pos * 3, 3), 36)][1]], sc = base + (/^D?\|.*\|$/.test(m) ? 0 : 3);   // am liebsten ohne Vor- und Nachsilben
            if (!(best[x] <= sc)) { best[x] = sc; exs[x] = i; }
          });
        }
      }
      return exs[k] != null ? exs[k] : d.w.findIndex((w, i) => A.ids(i).includes(k));
    },
    sameRoot(k) { const r = d.root[k]; return r ? d.root.map((x, j) => (x === r && j !== k ? j : -1)).filter((j) => j >= 0) : []; },
    /* ein Wort im Vers erklären: {ar, k, short, parts:[[Arabisch, Bedeutung]], root, n, name, lemma} */
    word(i, pos) {
      const ar = D.words(i)[pos], c = d.c[parseInt(d.w[i].substr(pos * 3, 3), 36)];
      if (!c) return { ar, k: -1, short: '', parts: [], root: '', n: 0 };
      const l = d.l[c[0]], k = l[3], v = l[5] ? [k >= 0 ? d.v[k][0] : l[0], k >= 0 ? d.v[k][1] : '', l[5], '', l[6]] : k >= 0 ? d.v[k] : null;   // l[5] = Bedeutung nur an dieser Stelle oder Wort ohne Lektion
      const [pre, info, suf] = d.p[c[1]].split('|'), P = [...pre], lem = bare(l[0]);
      const parts = P.filter((x) => x !== 'S').map((x) => [PRE[x][0], PRE[x][2]]);
      if (P.includes('S')) parts.unshift([ar.startsWith('ت') ? 'تَ' : 'وَ', PRE.S[2]]);
      const two = suf[0] === '+' ? TWO[suf.slice(1)] : null, end = two ? '' : suf;
      let core = '', note = '';
      if (v) {
        core = first(v[2]);
        if (/يوم[ئي]ذ$/.test(bare(ar))) core = 'an jenem Tag';
        else if (v[1] === 'alladhī') core = info === 'np' ? 'diejenigen, die' : /^الت/.test(bare(ar.replace('ٱ', 'ا'))) ? 'die, welche' : 'der, welcher';
        else if (v[1] === 'dīn' && (/^bD/.test(pre) || pos > 0 && A.ids(i)[pos - 1] >= 0 && d.v[A.ids(i)[pos - 1]][1] === 'yaum')) core = 'Gericht';
        else if (l[0] === 'ذا') core = info === 'j' ? 'jener' : 'dieser';
        else if (l[0] === 'أَيّ') core = P.includes('y') ? 'ihr' : 'welcher';
        else if (v[0].startsWith('آخِر ·')) core = /ة|ت/.test(bare(ar)) ? 'Jenseits' : 'letzter';
        else if (l[0][0] === '@' && /^@\d/.test(l[0])) core = pro(l[0].slice(1), 0);
        else if (info[0] === 'v' && v[4]) core = verb(v[4], info, end, P.includes('M'));
        else if (info === 'np' && v[4]) core = v[4];
        else if (info === 'nd') core = /^(Vater|Eltern)$/.test(core) ? 'Eltern' : /zwei|beide|^das /.test(core) ? core : core === 'hundert' ? 'zweihundert' : (/^[a-zäöü]/.test(v[4] || core) ? 'beide ' : 'zwei ') + (v[4] || core);
      }
      if (info[0] === 'v') {
        const p = info.slice(2).replace('x', '');
        note = info[1] === 'M' ? 'Befehl an „' + who(p) + '“' : who(p) + ' · ' + (info[1] === 'P' ? 'Vergangenheit' : 'Gegenwart oder Zukunft');
        if (info.endsWith('x')) note += ' · es wird getan (Passiv)';
      } else if (info === 'np') note = 'Mehrzahl'; else if (info === 'nd') note = 'Zweizahl (genau zwei)';
      let sufDe = '', short = core;
      if (end) {
        const prep = info[0] !== 'n' && info[0] !== 'v' || PREP.has(lem) && !l[0].startsWith('مَث');
        if (info[0] === 'v') sufDe = pro(end, 1) + (pro(end, 2) !== pro(end, 1) ? ' / ' + pro(end, 2) : '');
        else if (lem === bare('إيا')) { sufDe = pro(end, 1); if (core) short = 'nur ' + sufDe; }
        else if (SUBJ.has(lem) && info[0] === 'a') { sufDe = pro(end, 0); if (core) short = core + ', ' + sufDe; }
        else if (prep) {
          sufDe = pro(end, l[0] === '@ل' || /^um |für$|auf$/.test(core) ? 1 : 2);
          if (core) short = core.includes('…') ? core.replace('…', sufDe) : (core === 'gleich wie' ? 'gleich' : core) + ' ' + sufDe;
        } else if (OF.test(core)) { sufDe = pro(end, 2); short = core.replace(/ von$/, '') + ' von ' + sufDe; }
        else if (core === 'begegnend') { sufDe = pro(end, 2); short = sufDe + ' begegnend'; }
        else if (core === 'allein') { sufDe = pro(end, 0); short = sufDe + ' allein'; }
        else if (/^zwei /.test(core)) { sufDe = my(end, core, true); short = sufDe + core.replace('zwei', ' beiden'); }
        else { sufDe = my(end, core, info === 'np'); if (core) short = sufDe + ' ' + (info === 'np' ? core.replace(/^([a-zäöü]+e) (?=[A-ZÄÖÜ])/, '$1n ') : core.replace(/^das ([A-ZÄÖÜ]\S+e)$/, '$1s').replace(/^der (\S+e) (?=[A-ZÄÖÜ])/, '$1r ')); }
      }
      if (two && core) short = core + ', ' + two[1];
      if (pre.endsWith('k') && lem === 'ما') short = 'so wie';                       // كَمَا = so wie
      if (pre.endsWith('b') && l[0] === 'أَنّ') short = short.replace(/^dass/, 'weil');
      if (short) {
        const lead = P.filter((x) => x !== 'D' && !(x === 'b' && /^weil/.test(short)) && !(x === 'k' && short === 'so wie') && !(x === 'M' && / soll| sollen/.test(core))).map((x) => (x === 'b' && core === 'Name' ? 'im' : PRE[x][1]));
        if (lead.length) short = lead.join(' ') + (info[0] === 'n' && /[blkS]/.test(P.filter((x) => x !== 'D').pop()) && core !== 'Name' ? ' · ' : ' ') + short;
      }
      parts.push([v ? v[0] : l[0][0] === '@' ? '' : l[0], v ? v[2] : l[4] ? 'Name' : '', note, v ? v[1] : '']);
      const core1 = parts.length - 1;
      if (end) parts.push(['ـ' + (SUF[end] || ''), sufDe]);
      if (two) parts.push(two);
      return { ar, k, short: short || (l[4] ? 'Name' : ''), parts, core: core1, root: l[1], n: k >= 0 ? d.cnt[k] : l[2] };
    }
  });
  const SUF = { '1S': 'ي', '1P': 'نَا', '2MS': 'كَ', '2FS': 'كِ', '2MP': 'كُمْ', '2FP': 'كُنَّ', '2D': 'كُمَا', '3MS': 'هُ', '3FS': 'هَا', '3MP': 'هُمْ', '3FP': 'هُنَّ', '3D': 'هُمَا' };
})();
