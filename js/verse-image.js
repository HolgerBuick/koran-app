/* Vers als Bild (auch mehrere Verse hintereinander): eine schön gesetzte Karte (Arabisch, Übersetzung, Quelle) zum Teilen oder Speichern */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data, S = Q.Store, ui = Q.ui;

  const THEMES = {
    green: { t: 'Grün', bg: ['#0f6a58', '#06362d'], text: '#fffdf8', soft: 'rgba(255, 253, 248, .74)', accent: '#e2c171' },
    light: { t: 'Hell', bg: ['#fbf8f1', '#ece3cf'], text: '#1c2a26', soft: '#5b6862', accent: '#0f6a58' },
    night: { t: 'Nacht', bg: ['#15241f', '#070e0c'], text: '#e9f0ec', soft: '#9fb2a9', accent: '#5ecfb2' }
  };
  const W = 1080, PAD = 100, VPAD = 85, MAXN = 10;
  const AR_FONT = '"Amiri Quran", "Noto Naskh Arabic", serif';
  const UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

  /* Wörter auf Zeilen verteilen, die höchstens max Pixel breit sind */
  function wrap(ctx, text, max) {
    const lines = [];
    let line = '';
    for (const w of text.split(/[ \t\n]+/).filter(Boolean)) {
      const t = line ? line + ' ' + w : w;
      if (line && ctx.measureText(t).width > max) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  /* Bild zeichnen (n Verse ab i); lange Texte bekommen eine kleinere Schrift, der Rahmen passt sich dem Inhalt an */
  async function render(canvas, i, n, o) {
    const T = THEMES[o.theme] || THEMES.green, r = D.ref(i), s = D.S[r.s - 1], last = r.a + n - 1;
    const idx = Array.from({ length: n }, (_, k) => i + k);
    // Das Versende-Zeichen hängt per geschütztem Leerzeichen am letzten Wort
    const arText = idx.map((j, k) => D.ar[j] + ' ۝' + Q.toAI(r.a + k)).join(' ');
    const deText = o.de ? idx.map((j, k) => (n > 1 ? '(' + (r.a + k) + ') ' : '') + D.de[j]).join(' ') : '';
    const la = arText.length, ld = deText.length;
    const arSize = la > 1800 ? 34 : la > 1100 ? 38 : la > 900 ? 40 : la > 500 ? 46 : la > 250 ? 54 : 64;
    const deSize = ld > 2400 ? 22 : ld > 1500 ? 24 : ld > 1200 ? 26 : ld > 600 ? 29 : 33;
    try { await document.fonts.load(arSize + 'px ' + AR_FONT, arText); } catch (e) { /* dann eben eine Ersatzschrift */ }

    const ctx = canvas.getContext('2d'), max = W - 2 * PAD;
    ctx.font = arSize + 'px ' + AR_FONT; ctx.direction = 'rtl';
    const arLines = wrap(ctx, arText, max);
    const arLH = Math.round(arSize * 1.95);
    ctx.font = deSize + 'px ' + UI_FONT; ctx.direction = 'ltr';
    const deLines = o.de ? wrap(ctx, deText, max) : [];
    const deLH = Math.round(deSize * 1.45);

    const headH = o.de ? 150 : 110, gap = o.de ? 70 : 0, footH = o.de ? 80 : 20;
    const content = headH + arLines.length * arLH + gap + deLines.length * deLH + footH;
    const H = content + 2 * VPAD;   // Rahmen passt sich dem Inhalt an
    canvas.width = W; canvas.height = H;

    // Hintergrund und Rahmen
    const g = ctx.createLinearGradient(0, 0, W * 0.3, H);
    g.addColorStop(0, T.bg[0]); g.addColorStop(1, T.bg[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = T.accent; ctx.globalAlpha = 0.55; ctx.lineWidth = 3;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(40, 40, W - 80, H - 80, 28); else ctx.rect(40, 40, W - 80, H - 80); ctx.stroke();
    ctx.globalAlpha = 1;

    let y = Math.round((H - content) / 2);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    // Kopf: Name der Sure
    ctx.fillStyle = T.accent; ctx.direction = 'rtl'; ctx.font = '46px ' + AR_FONT;
    ctx.fillText('سورة ' + s.ar, W / 2, y + 56);
    if (o.de) {
      ctx.fillStyle = T.soft; ctx.direction = 'ltr'; ctx.font = '600 27px ' + UI_FONT;
      ctx.fillText(s.n + '. ' + s.tr + ' · ' + s.de + ' · Vers ' + r.a + (n > 1 ? '–' + last : ''), W / 2, y + 104);
    }
    y += headH;
    // Arabischer Text
    ctx.fillStyle = T.text; ctx.direction = 'rtl'; ctx.font = arSize + 'px ' + AR_FONT;
    for (const l of arLines) { ctx.fillText(l, W / 2, y + Math.round(arLH * 0.68)); y += arLH; }
    // Trenner und Übersetzung
    if (o.de) {
      const my = y + gap / 2;
      ctx.strokeStyle = T.accent; ctx.lineWidth = 2; ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.moveTo(W / 2 - 90, my); ctx.lineTo(W / 2 - 16, my); ctx.moveTo(W / 2 + 16, my); ctx.lineTo(W / 2 + 90, my); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = T.accent;
      ctx.beginPath(); ctx.moveTo(W / 2, my - 8); ctx.lineTo(W / 2 + 8, my); ctx.lineTo(W / 2, my + 8); ctx.lineTo(W / 2 - 8, my); ctx.closePath(); ctx.fill();
      y += gap;
      ctx.fillStyle = T.text; ctx.direction = 'ltr'; ctx.font = deSize + 'px ' + UI_FONT;
      for (const l of deLines) { ctx.fillText(l, W / 2, y + Math.round(deLH * 0.75)); y += deLH; }
    }
    // Fuß: Quelle (ohne Link); ohne Übersetzung steht nur der arabische Text im Bild
    if (o.de) {
      ctx.fillStyle = T.soft; ctx.direction = 'ltr';
      ctx.font = '24px ' + UI_FONT;
      ctx.fillText('Koran ' + r.s + ':' + r.a + (n > 1 ? '–' + last : '') + ' · Übersetzung: Bubenheim & Elyas', W / 2, y + 66);
    }
  }

  const toBlob = (canvas) => new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht erstellt werden'))), 'image/png'));

  /* Fenster mit Vorschau, Farbwahl und Teilen/Speichern */
  ui.verseImage = (i) => {
    const r = D.ref(i);
    const maxN = Math.min(MAXN, D.S[r.s - 1].v - r.a + 1);   // nur innerhalb derselben Sure
    const o = { n: 1, theme: THEMES[S.settings.imgTheme] ? S.settings.imgTheme : 'green', de: S.settings.imgDe !== false };
    const canvas = h('canvas.verse-img', { role: 'img', 'aria-label': 'Vorschau: ' + D.label(i) + ' als Bild' });
    let job = Promise.resolve();
    const draw = () => { job = job.then(() => render(canvas, i, o.n, o)).catch((e) => { console.error(e); Q.toast('Das Bild konnte nicht gezeichnet werden.'); }); return job; };
    const deSwitch = h('input.switch', { type: 'checkbox', role: 'switch', 'aria-label': 'Übersetzung zeigen' });
    deSwitch.checked = o.de;
    deSwitch.addEventListener('change', () => { o.de = deSwitch.checked; S.setSetting('imgDe', o.de); draw(); });
    const seg = ui.seg(Object.keys(THEMES).map((k) => ({ v: k, t: THEMES[k].t })), o.theme, (v) => { o.theme = v; S.setSetting('imgTheme', v); draw(); });

    const nameOf = () => 'Koran-' + r.s + '-' + r.a + (o.n > 1 ? '-' + (r.a + o.n - 1) : '') + '.png';
    const labelOf = () => D.label(i) + (o.n > 1 ? '–' + (r.a + o.n - 1) : '');
    const cnt = h('span.cnt', { 'aria-live': 'polite' });
    const minus = Q.iconBtn('minus', 'Einen Vers weniger', () => setN(o.n - 1));
    const plus = Q.iconBtn('plus', 'Einen Vers mehr', () => setN(o.n + 1));
    function setN(v) {
      o.n = Math.max(1, Math.min(maxN, v));
      cnt.textContent = o.n === 1 ? 'Vers ' + r.a : 'Verse ' + r.a + '–' + (r.a + o.n - 1);
      minus.disabled = o.n <= 1; plus.disabled = o.n >= maxN;
      canvas.setAttribute('aria-label', 'Vorschau: ' + labelOf() + ' als Bild');
      draw();
    }
    const nRow = maxN > 1 ? h('div.setrow', h('div.lbl', 'Mehrere Verse', h('small', 'Die folgenden Verse dazunehmen')), h('div.stepper', minus, cnt, plus)) : null;

    const file = async () => { await job; return new File([await toBlob(canvas)], nameOf(), { type: 'image/png' }); };
    const save = async () => { try { const f = await file(); Q.saveBlob(f, nameOf()); Q.toast('Bild gespeichert.'); } catch (e) { Q.toast('Speichern hat nicht geklappt.'); } };
    const canShareFiles = (() => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] })); } catch (e) { return false; } })();
    const share = async () => {
      try { await navigator.share({ files: [await file()], title: labelOf(), text: labelOf() }); }
      catch (e) { if (e && e.name !== 'AbortError') { Q.toast('Teilen hat nicht geklappt – das Bild wird stattdessen gespeichert.'); save(); } }
    };

    const sh = Q.sheet({
      title: 'Vers als Bild',
      body: [h('div.verse-img-wrap', canvas),
        h('div.setrow', h('div.lbl', 'Farbe'), seg),
        h('label.setrow', h('div.lbl', 'Übersetzung zeigen'), deSwitch), nRow],
      footer: [
        h('button.btn' + (canShareFiles ? '' : '.primary'), { type: 'button', onclick: save }, Q.icon('download', 18), 'Speichern'),
        canShareFiles ? h('button.btn.primary', { type: 'button', onclick: share }, Q.icon('share', 18), 'Teilen') : null]
    });
    setN(1);
    return sh;
  };
})();
