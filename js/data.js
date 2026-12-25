/* Koran-Daten laden, Hilfsfunktionen für Verse/Suren/Juz/Seiten und die Suche */
(function () {
  'use strict';
  const Q = window.Q;

  /* ----- Textnormalisierung für die Suche (zeichenweise, damit Treffer markiert werden können) ----- */
  const AR_DROP = /[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿـ‌‍‎‏⁠]/;
  const AR_MAP = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ی': 'ي', 'ة': 'ه', 'ک': 'ك', 'ؤ': 'و', 'ئ': 'ي' };
  const foldAr = (c) => (AR_DROP.test(c) ? '' : AR_MAP[c] || c);
  const foldLa = (c) => ('-\'`’ʿʾ‘'.includes(c) ? '' : c.toLowerCase());
  const foldDe = (c) => (c === 'ß' ? 'ss' : c.toLowerCase());
  /* Surenname in allen üblichen Schreibweisen: „Baqarah“, „Yaseen“, „Ya Sin“, „Rahmaan“ */
  const nameKey = (t) => fold(t, foldLa).replace(/\s+/g, '').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/(.)\1+/g, '$1').replace(/([^s])h$/, '$1');

  function fold(text, fn, withMap) {
    let s = '';
    const m = withMap ? [] : null;
    for (let i = 0; i < text.length; i++) {
      const r = fn(text[i]);
      if (r) { s += r; if (m) for (let k = 0; k < r.length; k++) m.push(i); }
    }
    return withMap ? { s, m } : s;
  }

  const Data = (Q.Data = {
    ready: false,
    S: [],            // Suren: {n, ar, tr, de, v, rev, start}
    ar: [], de: [], tr: null,
    juzStart: [], pageStart: [], sajda: new Set(),
    sOf: null,        // globaler Index -> Surennummer
    _arN: null, _deN: null, _trN: null,
    simple: null, _siN: null,   // Arabisch in gewöhnlicher Schreibweise (nur für die Suche)

    async load() {
      const inline = window.QURAN_INLINE;
      const get = async (name) => {
        if (inline && inline[name]) return inline[name];
        const r = await fetch('data/' + name + '.json');
        if (!r.ok) throw new Error('Datei fehlt: ' + name);
        return r.json();
      };
      const [meta, ar, de] = await Promise.all([get('meta'), get('ar'), get('de')]);
      this.S = meta.s.map((x) => ({ n: x[0], ar: x[1], tr: x[2], de: x[3], v: x[4], rev: x[5], start: x[6] }));
      this.juzStart = meta.j; this.pageStart = meta.p; this.sajda = new Set(meta.sj);
      this.ar = ar; this.de = de;
      this.sOf = new Uint8Array(6236);
      for (const s of this.S) for (let k = 0; k < s.v; k++) this.sOf[s.start + k] = s.n;
      this.ready = true;
    },
    async loadTr() {
      if (this.tr) return this.tr;
      const inline = window.QURAN_INLINE;
      if (inline && inline.tr) this.tr = inline.tr;
      else { const r = await fetch('data/tr.json'); if (!r.ok) throw new Error('Umschrift nicht verfügbar'); this.tr = await r.json(); }
      return this.tr;
    },

    /* Der angezeigte Text nutzt die Koran-Schreibweise (ٱلۡكِتَٰبُ); getippt wird gewöhnlich (الكتاب). Beides wird durchsucht. */
    async loadSimple() {
      if (this.simple) return this.simple;
      const inline = window.QURAN_INLINE;
      if (inline && inline['suche-ar']) this.simple = inline['suche-ar'];
      else { const r = await fetch('data/suche-ar.json'); if (!r.ok) throw new Error('Suchtext nicht verfügbar'); this.simple = await r.json(); }
      return this.simple;
    },

    surah(n) { return this.S[n - 1]; },
    idx(s, a) { return this.S[s - 1].start + a - 1; },
    ref(i) { const s = this.sOf[i]; return { s, a: i - this.S[s - 1].start + 1 }; },
    surahOf(i) { return this.S[this.sOf[i] - 1]; },
    label(i) { const { s, a } = this.ref(i); return this.S[s - 1].tr + ' ' + s + ':' + a; },
    isSajda(i) { return this.sajda.has(i); },
    _bs(arr, i) { let lo = 0, hi = arr.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (arr[mid] <= i) lo = mid; else hi = mid - 1; } return lo; },
    juzOf(i) { return this._bs(this.juzStart, i) + 1; },
    pageOf(i) { return this._bs(this.pageStart, i) + 1; },
    juzRange(n) { return [this.juzStart[n - 1], n < 30 ? this.juzStart[n] : 6236]; },
    pageRange(n) { return [this.pageStart[n - 1], n < 604 ? this.pageStart[n] : 6236]; },
    surahRange(n) { const s = this.S[n - 1]; return [s.start, s.start + s.v]; },
    words(i) { return this.ar[i].split(' ').filter(Boolean); },
    shortText(i, max = 90) {
      const t = this.de[i]; return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
    },
    plain(i) {
      const r = this.ref(i), s = this.S[r.s - 1];
      return '﴿' + this.ar[i] + '﴾\n\n' + this.de[i] + '\n\n— Sure ' + s.n + ', ' + s.tr + ' (' + s.de + '), Vers ' + r.a;
    },

    /* ----- Suche ----- */
    foldAr: (t, map) => fold(t, foldAr, map),
    foldLa: (t, map) => fold(t, foldLa, map),
    foldDe: (t, map) => fold(t, foldDe, map),
    prepSearch() {
      if (!this._arN) {
        this._arN = this.ar.map((t) => fold(t, foldAr));
        this._deN = this.de.map((t) => fold(t, foldDe));
      }
      if (this.simple && !this._siN) this._siN = this.simple.map((t) => fold(t, foldAr));
      if (this.tr && !this._trN) this._trN = this.tr.map((t) => fold(t, foldLa));
    },
    /* Ergebnis: { surahs: [...], jump: {s,a}|null, hits: [{i, f}], total, tokens, field } */
    search(q, scope = 'all') {
      q = q.trim().replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660);   // auch arabische Ziffern: ٢:٢٥٥
      const out = { surahs: [], jump: null, hits: [], total: 0, tokens: [], field: null };
      if (!q) return out;
      // Sprung: 2:255 oder 2 255
      const m = q.match(/^(\d{1,3})\s*[:.,;\s]\s*(\d{1,3})$/);
      if (m) {
        const s = +m[1], a = +m[2];
        if (s >= 1 && s <= 114 && a >= 1 && a <= this.S[s - 1].v) out.jump = { s, a };
      } else if (/^\d{1,3}$/.test(q) && +q >= 1 && +q <= 114) out.jump = { s: +q, a: 0 };

      // Suren-Namen
      const nq = fold(q, foldLa);
      const aq = fold(q, foldAr);
      if (nq.length >= 2 || aq.length >= 2) {
        for (const s of this.S) {
          const names = [fold(s.tr, foldLa), fold(s.de, foldLa), fold(s.ar, foldAr)];
          if ((nq.length >= 2 && (names[1].includes(nq) || this.nameMatch(s, q))) || (aq.length >= 2 && names[2].includes(aq))) out.surahs.push(s);
        }
        if (out.surahs.length > 8) out.surahs.length = 8;
      }
      // Verse
      this.prepSearch();
      const hasAr = /[؀-ۿ]/.test(q);
      const toks = (hasAr ? fold(q, foldAr) : q).split(/\s+/).filter(Boolean);
      if (!toks.length) return out;
      if (hasAr) {
        const t = fold(q, foldAr).split(/\s+/).filter(Boolean);
        out.tokens = t; out.field = 'ar';
        const has = (s) => !!s && t.every((x) => s.includes(x));
        if (scope === 'all' || scope === 'ar') for (let i = 0; i < 6236; i++) if (has(this._arN[i]) || (this._siN && has(this._siN[i]))) { out.total++; if (out.hits.length < 400) out.hits.push({ i, f: 'ar' }); }
      } else {
        const tde = fold(q, foldDe).split(/\s+/).filter(Boolean);
        const ttr = fold(q, foldLa).split(/\s+/).filter(Boolean);
        out.tokens = tde; out.field = 'de';
        const doDe = scope === 'all' || scope === 'de';
        const doTr = (scope === 'all' || scope === 'tr') && this._trN && ttr.length;
        for (let i = 0; i < 6236; i++) {
          if (doDe && tde.every((x) => this._deN[i].includes(x))) { out.total++; if (out.hits.length < 400) out.hits.push({ i, f: 'de' }); }
          else if (doTr && ttr.every((x) => this._trN[i].includes(x))) { out.total++; if (out.hits.length < 400) out.hits.push({ i, f: 'tr' }); }
        }
        out.ttr = ttr;
      }
      return out;
    },

    nameMatch(s, q) { const k = nameKey(q); return k.length >= 2 && nameKey(s.tr).includes(k); },

    /* Arabischer Treffer mit Markierung. Passt nur die gewöhnliche Schreibweise, wird das ganze Wort markiert. */
    highlightAr(i, tokens) {
      const u = fold(this.ar[i], foldAr);
      if (!this.simple || tokens.every((t) => u.includes(t))) return this.highlight(this.ar[i], tokens, 'ar');
      const plain = this.simple[i].split(' ').map((w) => fold(w, foldAr));
      const frag = document.createDocumentFragment();
      let k = 0;
      this.ar[i].split(' ').forEach((w, n) => {
        if (n) frag.appendChild(document.createTextNode(' '));
        const word = w && w !== '۞' && w !== '۩' && fold(w, foldAr) ? plain[k++] : null;
        if (word && tokens.some((t) => word.includes(t))) { const mk = document.createElement('mark'); mk.textContent = w; frag.appendChild(mk); }
        else frag.appendChild(document.createTextNode(w));
      });
      return frag;
    },

    /* Markiert Treffer im Originaltext; liefert DOM-Fragment */
    highlight(text, tokens, field) {
      const frag = document.createDocumentFragment();
      const fn = field === 'ar' ? foldAr : field === 'tr' ? foldLa : foldDe;
      const { s, m } = fold(text, fn, true);
      const ranges = [];
      for (const t of tokens) {
        if (!t) continue;
        let p = 0;
        while ((p = s.indexOf(t, p)) >= 0) { ranges.push([m[p], m[p + t.length - 1] + 1]); p += t.length; }
      }
      ranges.sort((a, b) => a[0] - b[0]);
      const merged = [];
      for (const r of ranges) { const l = merged[merged.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else merged.push(r.slice()); }
      let pos = 0;
      for (const [a, b] of merged) {
        if (a > pos) frag.appendChild(document.createTextNode(text.slice(pos, a)));
        const mk = document.createElement('mark'); mk.textContent = text.slice(a, b); frag.appendChild(mk);
        pos = b;
      }
      if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
      return frag;
    }
  });
})();
