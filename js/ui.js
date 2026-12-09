/* Wiederverwendbare Oberflächen-Bausteine */
(function () {
  'use strict';
  const Q = window.Q, h = Q.h;
  const ui = (Q.ui = {});

  ui.topbar = ({ title, sub, back, actions = [] }) =>
    h('header.topbar',
      back ? Q.iconBtn('left', 'Zurück', () => Q.back(back)) : null,
      h('div.tt', h('h1', title), sub ? h('div.sub', sub) : null),
      h('div.acts', actions));

  ui.rosette = (n) => h('div.rosette', h('span', n));
  ui.bar = (frac) => h('div.bar', h('i', { style: { width: Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%' } }));
  ui.empty = (text, icon = 'book') => h('div.empty', Q.icon(icon, 34), h('p', text));
  ui.sec = (text) => h('div.sec-title', text);

  /* Segment-Schalter */
  ui.seg = (options, value, onChange) => {
    const el = h('div.seg', { role: 'tablist' });
    const draw = (v) => {
      el.innerHTML = '';
      options.forEach((o) => el.appendChild(h('button' + (o.v === v ? '.on' : ''), { type: 'button', role: 'tab', 'aria-selected': o.v === v ? 'true' : 'false', onclick: () => { draw(o.v); onChange(o.v); } }, o.t)));
    };
    draw(value);
    el.set = draw;
    return el;
  };

  /* Einstellungs-Zeilen, direkt an Q.Store.settings gebunden */
  ui.switchRow = (label, desc, key, onChange) => {
    const inp = h('input.switch', { type: 'checkbox', role: 'switch', 'aria-label': label });
    inp.checked = !!Q.Store.settings[key];
    inp.addEventListener('change', () => { Q.Store.setSetting(key, inp.checked); onChange && onChange(inp.checked); });
    return h('label.setrow', h('div.lbl', label, desc ? h('small', desc) : null), inp);
  };
  ui.rangeRow = (label, key, min, max, step, fmt = (v) => v) => {
    const val = h('span.muted', { style: { minWidth: '44px', textAlign: 'right' } }, fmt(Q.Store.settings[key]));
    const inp = h('input', { type: 'range', min, max, step, 'aria-label': label });
    inp.value = Q.Store.settings[key];
    inp.addEventListener('input', () => { val.textContent = fmt(+inp.value); Q.Store.setSetting(key, +inp.value); });
    return h('div.setrow', h('div.lbl', label), inp, val);
  };
  ui.selectRow = (label, desc, key, options, onChange) => {
    const sel = h('select', { 'aria-label': label }, options.map((o) => h('option', { value: o.v }, o.t)));
    sel.value = String(Q.Store.settings[key]);
    sel.addEventListener('change', () => {
      const num = typeof options[0].v === 'number';
      Q.Store.setSetting(key, num ? +sel.value : sel.value); onChange && onChange(sel.value);
    });
    return h('label.setrow', h('div.lbl', label, desc ? h('small', desc) : null), sel);
  };
  ui.reciterSelect = (value, onChange) => {
    const sel = h('select.field', { 'aria-label': 'Rezitator' }, Q.RECITERS.map((r) => h('option', { value: r.id }, Q.reciterLabel(r))));
    sel.value = value;
    sel.addEventListener('change', () => onChange(sel.value));
    return sel;
  };

  /* ---------- Schnell-Einstellungen im Leser ---------- */
  ui.quickSettings = () => {
    const S = Q.Store.settings;
    const themeSeg = ui.seg([{ v: 'auto', t: 'Auto' }, { v: 'light', t: 'Hell' }, { v: 'sepia', t: 'Sepia' }, { v: 'dark', t: 'Dunkel' }], S.theme, (v) => Q.Store.setSetting('theme', v));
    const body = h('div',
      ui.switchRow('Deutsche Übersetzung', 'Bubenheim & Elyas', 'showDe'),
      ui.switchRow('Umschrift (Lautschrift)', 'Arabisch in lateinischen Buchstaben', 'showTr', async (on) => { if (on) { try { await Q.Data.loadTr(); } catch (e) { Q.toast('Umschrift konnte nicht geladen werden.'); } Q.bus.emit('settings', 'tr-loaded'); } }),
      ui.rangeRow('Arabisch', 'arSize', 22, 60, 1, (v) => v + ' px'),
      ui.rangeRow('Übersetzung', 'deSize', 13, 24, 1, (v) => v + ' px'),
      h('div.setrow', h('div.lbl', 'Farbschema'), themeSeg),
      ui.switchRow('Beim Hören mitscrollen', null, 'autoScroll'),
      ui.switchRow('Nach einem Vers stoppen', 'Statt fortlaufend abzuspielen', 'single'));
    return Q.sheet({ title: 'Darstellung', body });
  };

  /* ---------- Notiz ---------- */
  ui.noteSheet = (i) => {
    const ta = h('textarea.field', { placeholder: 'Deine Notiz zu diesem Vers …', maxlength: 2000 });
    ta.value = Q.Store.getNote(i);
    const s = Q.sheet({
      title: 'Notiz · ' + Q.Data.label(i),
      body: [h('p.muted', { style: { marginBottom: '10px', fontSize: '14px' } }, Q.Data.shortText(i, 120)), ta],
      footer: [
        Q.Store.getNote(i) ? h('button.btn.ghost', { type: 'button', onclick: () => { Q.Store.setNote(i, ''); s.close(); } }, 'Löschen') : null,
        h('button.btn.primary', { type: 'button', onclick: () => { Q.Store.setNote(i, ta.value); s.close(); Q.toast('Notiz gespeichert.'); } }, 'Speichern')]
    });
    return s;
  };

  /* ---------- Vers-Menü ---------- */
  ui.verseMenu = (i) => {
    const r = Q.Data.ref(i);
    const items = [];
    const add = (icon, text, sub, fn) => items.push(h('button', { type: 'button', onclick: () => { s.close(); fn(); } }, Q.icon(icon, 22), h('div', text, sub ? h('small', sub) : null)));
    add('copy', 'Vers kopieren', 'Arabisch, Übersetzung und Quelle', async () => { await Q.copyText(Q.Data.plain(i)); Q.toast('Kopiert.'); });
    if (navigator.share) add('external', 'Teilen …', null, () => navigator.share({ text: Q.Data.plain(i) }).catch(() => {}));
    add('edit', Q.Store.getNote(i) ? 'Notiz bearbeiten' : 'Notiz hinzufügen', null, () => ui.noteSheet(i));
    const inL = Q.Store.inLearn(i);
    add('layers', inL ? 'Aus Lernliste entfernen' : 'Zur Lernliste hinzufügen', inL ? null : 'Wird mit Wiederholungsplan abgefragt', () => {
      if (inL) { Q.Store.removeFromLearn([i]); Q.toast('Aus der Lernliste entfernt.'); } else { Q.Store.addToLearn([i]); Q.toast('Zur Lernliste hinzugefügt.'); }
      Q.bus.emit('srs');
    });
    add('target', 'Hifz-Training ab hier', 'Verse anhören, wiederholen und ausblenden', () => Q.go('/learn/hifz?s=' + r.s + '&from=' + r.a + '&to=' + Math.min(Q.Data.S[r.s - 1].v, r.a + 4)));
    const s = Q.sheet({ title: Q.Data.label(i), body: h('div.menu-list', items) });
    return s;
  };

  /* ---------- Player-Optionen ---------- */
  ui.playerSheet = () => {
    const S = Q.Store.settings, P = Q.Player;
    const speeds = [0.6, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 2];
    const chipRow = (vals, cur, fmt, on) => {
      const row = h('div.chips');
      const draw = (c) => { row.innerHTML = ''; vals.forEach((v) => row.appendChild(h('button.chip' + (v === c ? '.on' : ''), { type: 'button', onclick: () => { on(v); draw(v); } }, fmt(v)))); };
      draw(cur); return row;
    };
    const sleepMin = P.sleepEnd ? Math.max(1, Math.round((P.sleepEnd - Date.now()) / 60000)) : 0;
    const body = h('div.stack',
      h('div', h('div.sec-title', { style: { marginTop: 0 } }, 'Geschwindigkeit'), chipRow(speeds, S.speed, (v) => v + '×', (v) => P.setSpeed(v))),
      h('div', h('div.sec-title', { style: { marginTop: '14px' } }, 'Jeden Vers wiederholen'), chipRow([1, 2, 3, 5, 10], S.repeatVerse, (v) => v + '×', (v) => { Q.Store.setSetting('repeatVerse', v); P.opts.repeatVerse = v; Q.bus.emit('player'); })),
      h('div', h('div.sec-title', { style: { marginTop: '14px' } }, 'Schlaf-Timer' + (sleepMin ? ' · noch ca. ' + sleepMin + ' Min.' : '')), chipRow([0, 5, 15, 30, 60], 0, (v) => (v ? v + ' Min.' : 'Aus'), (v) => { P.setSleep(v); if (v) Q.toast('Wiedergabe stoppt in ' + v + ' Minuten.'); })),
      h('div', h('div.sec-title', { style: { marginTop: '14px' } }, 'Rezitator'), ui.reciterSelect(S.reciter, (v) => { Q.Store.setSetting('reciter', v); const was = P.item; if (was && P.state !== 'idle') { P.pause(); Q.toast('Rezitator gewechselt – Wiedergabe mit Play fortsetzen.'); } })),
      h('div', ui.switchRow('Basmala vor jeder Sure', 'Spielt die Aufnahme von Al-Fatiha 1:1 davor ab', 'basmala'), ui.switchRow('Danach nächste Sure abspielen', null, 'nextSurah')));
    return Q.sheet({ title: 'Wiedergabe', body });
  };
})();
