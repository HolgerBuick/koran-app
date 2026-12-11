/* Vers als Bild: eine schön gesetzte Karte (Arabisch, Übersetzung, Quelle) zum Teilen oder Speichern */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h, D = Q.Data, S = Q.Store, ui = Q.ui;

  const THEMES = {
    green: { t: 'Grün', bg: ['#0f6a58', '#06362d'], text: '#fffdf8', soft: 'rgba(255, 253, 248, .74)', accent: '#e2c171' },
    light: { t: 'Hell', bg: ['#fbf8f1', '#ece3cf'], text: '#1c2a26', soft: '#5b6862', accent: '#0f6a58' },
    night: { t: 'Nacht', bg: ['#15241f', '#070e0c'], text: '#e9f0ec', soft: '#9fb2a9', accent: '#5ecfb2' }
  };
  const W = 1080, PAD = 100;
  const AR_FONT = '"Amiri Quran", "Noto Naskh Arabic", serif';
  const UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

  /* Wörter auf Zeilen verteilen, die höchstens max Pixel breit sind */
  function wrap(ctx, text, max) {
    const lines = [];
    let line = '';
    for (const w of text.split(/\s+/).filter(Boolean)) {
      const t = line ? line + ' ' + w : w;
      if (line && ctx.measureText(t).width > max) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  /* Bild zeichnen; lange Verse bekommen eine kleinere Schrift */
  async function render(canvas, i, o) {
    const T = THEMES[o.theme] || THEMES.green, r = D.ref(i), s = D.S[r.s - 1];
    const la = D.ar[i].length, ld = o.de ? D.de[i].length : 0;
    const arSize = la > 900 ? 40 : la > 500 ? 46 : la > 250 ? 54 : 64;
    const deSize = ld > 1200 ? 26 : ld > 600 ? 29 : 33;
    try { await document.fonts.load(arSize + 'px ' + AR_FONT, D.ar[i]); } catch (e) { /* dann eben eine Ersatzschrift */ }

    const ctx = canvas.getContext('2d'), max = W - 2 * PAD;
    ctx.font = arSize + 'px ' + AR_FONT; ctx.direction = 'rtl';
    const arLines = wrap(ctx, D.ar[i] + ' ۝' + Q.toAI(r.a), max); // Versende-Zeichen bleibt beim letzten Wort
    const arLH = Math.round(arSize * 1.95);
    ctx.font = deSize + 'px ' + UI_FONT; ctx.direction = 'ltr';
    const deLines = o.de ? wrap(ctx, D.de[i], max) : [];
    const deLH = Math.round(deSize * 1.45);

    const headH = 150, gap = o.de ? 70 : 0, footH = 110;
    const content = headH + arLines.length * arLH + gap + deLines.length * deLH + footH;
    const H = Math.max(W, content + 2 * PAD);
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
    ctx.fillStyle = T.soft; ctx.direction = 'ltr'; ctx.font = '600 27px ' + UI_FONT;
    ctx.fillText(s.n + '. ' + s.tr + ' · ' + s.de + ' · Vers ' + r.a, W / 2, y + 104);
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
    // Fuß: Quelle und Adresse der App
    ctx.fillStyle = T.soft; ctx.direction = 'ltr';
    ctx.font = '24px ' + UI_FONT;
    ctx.fillText('Koran ' + r.s + ':' + r.a + (o.de ? ' · Übersetzung: Bubenheim & Elyas' : ''), W / 2, y + 66);
    ctx.font = '22px ' + UI_FONT; ctx.globalAlpha = 0.8;
    ctx.fillText(Q.appUrl().replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, y + 100);
    ctx.globalAlpha = 1;
  }

  const toBlob = (canvas) => new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht erstellt werden'))), 'image/png'));

  /* Fenster mit Vorschau, Farbwahl und Teilen/Speichern */
  ui.verseImage = (i) => {
    const r = D.ref(i), name = 'Koran-' + r.s + '-' + r.a + '.png';
    const o = { theme: THEMES[S.settings.imgTheme] ? S.settings.imgTheme : 'green', de: S.settings.imgDe !== false };
    const canvas = h('canvas.verse-img', { role: 'img', 'aria-label': 'Vorschau: ' + D.label(i) + ' als Bild' });
    let job = Promise.resolve();
    const draw = () => { job = job.then(() => render(canvas, i, o)).catch((e) => { console.error(e); Q.toast('Das Bild konnte nicht gezeichnet werden.'); }); return job; };
    const deSwitch = h('input.switch', { type: 'checkbox', role: 'switch', 'aria-label': 'Übersetzung zeigen' });
    deSwitch.checked = o.de;
    deSwitch.addEventListener('change', () => { o.de = deSwitch.checked; S.setSetting('imgDe', o.de); draw(); });
    const seg = ui.seg(Object.keys(THEMES).map((k) => ({ v: k, t: THEMES[k].t })), o.theme, (v) => { o.theme = v; S.setSetting('imgTheme', v); draw(); });

    const file = async () => { await job; return new File([await toBlob(canvas)], name, { type: 'image/png' }); };
    const save = async () => { try { const f = await file(); Q.saveBlob(f, name); Q.toast('Bild gespeichert.'); } catch (e) { Q.toast('Speichern hat nicht geklappt.'); } };
    const canShareFiles = (() => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] })); } catch (e) { return false; } })();
    const share = async () => {
      try { await navigator.share({ files: [await file()], title: D.label(i), text: D.label(i) }); }
      catch (e) { if (e && e.name !== 'AbortError') { Q.toast('Teilen hat nicht geklappt – das Bild wird stattdessen gespeichert.'); save(); } }
    };

    const sh = Q.sheet({
      title: 'Vers als Bild',
      body: [h('div.verse-img-wrap', canvas),
        h('div.setrow', h('div.lbl', 'Farbe'), seg),
        h('label.setrow', h('div.lbl', 'Übersetzung zeigen'), deSwitch)],
      footer: [
        h('button.btn' + (canShareFiles ? '' : '.primary'), { type: 'button', onclick: save }, Q.icon('download', 18), 'Speichern'),
        canShareFiles ? h('button.btn.primary', { type: 'button', onclick: share }, Q.icon('share', 18), 'Teilen') : null]
    });
    draw();
    return sh;
  };
})();
