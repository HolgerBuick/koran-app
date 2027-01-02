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

  /* ---------- Wiederholungszeiten (Karteikarten und Arabisch-Wörter) ---------- */
  const UNITS = [[1, 'Tag', 'Tage'], [7, 'Woche', 'Wochen'], [30, 'Monat', 'Monate']];
  const split = (days) => { const u = [30, 7, 1].find((x) => days % x === 0); return [days / u, u]; };
  /* Zahl + Einheit; value() liefert Tage oder NaN */
  function span(days, name) {
    const [n, u] = split(days);
    const num = h('input.field', { type: 'number', min: 1, max: 999, step: 1, inputmode: 'numeric', 'aria-label': name + ': Anzahl', value: n });
    const unit = h('select.field', { 'aria-label': name + ': Tage, Wochen oder Monate' }, UNITS.map(([v, , many]) => h('option', { value: v }, many)));
    unit.value = u;
    const name1 = () => UNITS.forEach(([, one, many], k) => { unit.options[k].textContent = Number(num.value) === 1 ? one : many; });
    num.addEventListener('input', name1); name1();
    return { num, unit, value: () => { const d = Number(num.value) * Number(unit.value); return Number.isInteger(Number(num.value)) && d >= 1 && d <= 3650 ? d : NaN; } };
  }
  ui.rhythmSheet = () => {
    const S = Q.Store;
    let rows = [], cycle;
    const list = h('div'), cyc = h('div.rh-row'), err = h('p.rh-err', { role: 'alert' });
    const again = h('input.switch', { type: 'checkbox', role: 'switch', 'aria-label': 'Danach immer wieder wiederholen' });
    const after = h('small');
    const sync = () => {
      cyc.hidden = !again.checked;
      after.textContent = again.checked ? 'Nach der letzten Wiederholung kommt die Karte in diesem Abstand immer wieder.' : 'Nach der letzten Wiederholung ist die Karte fertig und wird nicht mehr abgefragt.';
      rows.forEach((r, k) => { r.no.textContent = k + 1 + '.'; r.del.disabled = rows.length === 1; });
      add.disabled = rows.length >= 20;
    };
    const row = (days) => {
      const f = span(days, 'Wiederholung'), no = h('b.rh-no');
      const r = { f, no };
      r.del = Q.iconBtn('trash', 'Diese Wiederholung entfernen', () => { rows.splice(rows.indexOf(r), 1); r.el.remove(); sync(); });
      r.el = h('div.rh-row', no, h('span', 'nach'), f.num, f.unit, r.del);
      rows.push(r); list.appendChild(r.el);
    };
    const add = h('button.btn.small', { type: 'button', onclick: () => { const last = rows[rows.length - 1].f.value(); row(Math.min(3650, last ? last * 2 : 1)); sync(); } }, Q.icon('plus', 16), 'Wiederholung hinzufügen');
    const fill = (r) => {
      rows = []; list.replaceChildren(); r.steps.forEach(row);
      again.checked = !!r.cycle;
      cycle = span(r.cycle || S.rhythmDefault.cycle, 'Immer wieder');
      cyc.replaceChildren(h('b.rh-no'), h('span', 'alle'), cycle.num, cycle.unit, h('span.rh-gap'));
      err.textContent = ''; sync();
    };
    again.addEventListener('change', sync);
    const save = () => {
      const steps = rows.map((r) => r.f.value()), c = again.checked ? cycle.value() : 0;
      if (steps.some(Number.isNaN) || Number.isNaN(c)) { err.textContent = 'Bitte überall eine ganze Zahl ab 1 eintragen (höchstens 10 Jahre).'; return; }
      S.setRhythm({ steps, cycle: c }); sheet.close(); Q.toast('Wiederholungszeiten gespeichert.');
    };
    fill(S.rhythm);
    const info = h('p.muted.rh-info', { tabindex: '-1' }, 'Jedes „gewusst“ rückt die Karte eine Zeile weiter. Bei „nicht gewusst“ fängt sie wieder oben an. Gilt für die Vers-Karten und die arabischen Wörter.');
    const sheet = Q.sheet({
      title: 'Wiederholungszeiten',
      body: h('div.rhythm', info, list, add,
        h('label.setrow', h('div.lbl', 'Danach immer wieder', after), again), cyc, err),
      footer: [h('button.btn.ghost', { type: 'button', onclick: () => fill(S.rhythmDefault) }, 'Standard'),
        h('button.btn.primary', { type: 'button', onclick: save }, 'Speichern')],
      focus: info   // sonst geht auf dem Handy gleich die Tastatur auf
    });
    return sheet;
  };

  /* ---------- Schnell-Einstellungen im Leser ---------- */
  ui.quickSettings = () => {
    const S = Q.Store.settings;
    const themeSeg = ui.seg([{ v: 'auto', t: 'Auto' }, { v: 'light', t: 'Hell' }, { v: 'sepia', t: 'Sepia' }, { v: 'dark', t: 'Dunkel' }], S.theme, (v) => Q.Store.setSetting('theme', v));
    const body = h('div',
      ui.switchRow('Wie im gedruckten Koran', 'Fortlaufender Text – tippe auf einen Vers für die Übersetzung', 'flow'),
      ui.switchRow('Deutsche Übersetzung', 'Bubenheim & Elyas', 'showDe'),
      ui.switchRow('Umschrift (Lautschrift)', 'Arabisch in lateinischen Buchstaben', 'showTr', async (on) => { if (on) { try { await Q.Data.loadTr(); } catch (e) { Q.toast('Umschrift konnte nicht geladen werden.'); } Q.bus.emit('settings', 'tr-loaded'); } }),
      ui.rangeRow('Arabisch', 'arSize', 22, 60, 1, (v) => v + ' px'),
      ui.rangeRow('Übersetzung', 'deSize', 13, 24, 1, (v) => v + ' px'),
      h('div.setrow', { style: { flexWrap: 'wrap' } }, h('div.lbl', { style: { flex: '1 0 auto' } }, 'Farbschema'), themeSeg),
      ui.switchRow('Beim Hören mitscrollen', null, 'autoScroll'));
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
  /* ---------- Lesezeichen ---------- */
  ui.bmIcon = (i, size = 20) => { const on = Q.Store.isBookmarked(i), ic = Q.icon(on ? 'bookmark-f' : 'bookmark', size); if (on) ic.style.color = 'var(--bm' + Q.Store.bmGroup(i) + ')'; return ic; };
  /* Antippen: setzen (mit Angebot, eine Farbe zu wählen) oder entfernen (mit Rückgängig) */
  ui.bmTap = (i) => {
    const S = Q.Store;
    if (S.isBookmarked(i)) { const undo = S.dropBookmark(i); Q.toast('Lesezeichen entfernt.', { action: { label: 'Rückgängig', fn: undo } }); }
    else { S.toggleBookmark(i); Q.toast('Lesezeichen gesetzt.', { action: { label: 'Farbe wählen', fn: () => ui.bmSheet(i) } }); }
  };
  ui.bmSheet = (i) => {
    const S = Q.Store, cur = S.isBookmarked(i) ? S.bmGroup(i) : -1;
    const sh = Q.sheet({ title: 'Lesezeichen für ' + Q.Data.label(i), cls: 'small', body: h('div.menu-list', Q.BM_NAMES.map((_, g) =>
      h('button', { type: 'button', 'aria-pressed': g === cur, onclick: () => { S.setBmGroup(i, g); sh.close(); } },
        h('i.bm-dot', { style: { background: 'var(--bm' + g + ')' } }), h('div', S.bmName(g)), g === cur ? Q.icon('check', 20) : null))) });
    return sh;
  };

  ui.verseMenu = (i) => {
    const r = Q.Data.ref(i);
    const items = [];
    const add = (icon, text, sub, fn) => items.push(h('button', { type: 'button', onclick: () => { s.close(); fn(); } }, Q.icon(icon, 22), h('div', text, sub ? h('small', sub) : null)));
    add('type', 'Wort für Wort', 'Was bedeutet jedes arabische Wort?', () => ui.wordSheet(i));
    add('copy', 'Vers kopieren', 'Arabisch, Übersetzung und Quelle', async () => { await Q.copyText(Q.Data.plain(i)); Q.toast('Kopiert.'); });
    add('share', 'Vers teilen', 'Text und Link zu dieser Stelle', () => Q.share({ sheetTitle: 'Vers teilen', title: Q.Data.label(i), text: Q.Data.plain(i), url: Q.appUrl() + '#/read/' + r.s + '/' + r.a }));
    add('image', 'Als Bild teilen', 'Schön gestaltet – für WhatsApp & Co.', () => ui.verseImage(i));
    add(Q.Store.isBookmarked(i) ? 'bookmark-f' : 'bookmark', Q.Store.isBookmarked(i) ? 'Farbe des Lesezeichens' : 'Farbiges Lesezeichen', Q.Store.isBookmarked(i) ? Q.Store.bmName(Q.Store.bmGroup(i)) : 'Zum Beispiel „Bittgebete“ oder „Zum Nachdenken“', () => ui.bmSheet(i));
    add('edit', Q.Store.getNote(i) ? 'Notiz bearbeiten' : 'Notiz hinzufügen', null, () => ui.noteSheet(i));
    const inL = Q.Store.inLearn(i);
    add('layers', inL ? 'Aus den Karteikarten entfernen' : 'Als Karteikarte hinzufügen', inL ? null : 'Wird mit Wiederholungsplan abgefragt', () => {
      if (inL) { Q.Store.removeFromLearn([i]); Q.toast('Aus den Karteikarten entfernt.'); } else { Q.Store.addToLearn([i]); Q.toast('Zu den Karteikarten hinzugefügt.'); }
      Q.bus.emit('srs');
    });
    const kn = Q.Store.isKnown(i);
    add('check', kn ? 'Nicht mehr als auswendig zählen' : 'Kann ich auswendig', kn ? null : 'Trägt den Vers in deine Übersicht ein', () => { Q.Store.setKnown(i, i + 1, !kn); Q.toast(kn ? 'Ausgetragen.' : 'Als auswendig eingetragen.'); });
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
      h('div', h('div.sec-title', { style: { marginTop: 0 } }, 'Geschwindigkeit'), chipRow(speeds, S.speed, Q.fmtX, (v) => P.setSpeed(v))),
      h('div', h('div.sec-title', { style: { marginTop: '14px' } }, 'Jeden Vers wiederholen'), chipRow([1, 2, 3, 5, 10], S.repeatVerse, (v) => v + '×', (v) => { Q.Store.setSetting('repeatVerse', v); P.opts.repeatVerse = v; Q.bus.emit('player'); })),
      h('div', h('div.sec-title', { style: { marginTop: '14px' } }, 'Schlaf-Timer' + (sleepMin ? ' · noch ca. ' + sleepMin + ' Min.' : '')), chipRow([0, 5, 15, 30, 60, 'surah'], P.sleep, (v) => (v === 'surah' ? 'Ende der Sure' : v ? v + ' Min.' : 'Aus'), (v) => { P.setSleep(v); if (v) Q.toast(v === 'surah' ? 'Wiedergabe stoppt am Ende dieser Sure.' : 'Wiedergabe stoppt in ' + v + ' Minuten, am Ende des Verses.'); })),
      h('div', h('div.sec-title', { style: { marginTop: '14px' } }, 'Rezitator'), ui.reciterSelect(S.reciter, (v) => Q.Store.setSetting('reciter', v))),
      h('div', ui.switchRow('Basmala vor jeder Sure', 'Spielt die Aufnahme von Al-Fatiha 1:1 davor ab', 'basmala'), ui.switchRow('Danach nächste Sure abspielen', null, 'nextSurah')));
    return Q.sheet({ title: 'Wiedergabe', body });
  };

  /* ---------- Teilen ---------- */
  // Adresse der veröffentlichten App (wird genutzt, wenn die App nicht selbst von dort läuft)
  Q.SHARE_URL = 'https://holgerbuick.github.io/koran-app/';
  Q.appUrl = () => (location.protocol === 'https:' && !/^(localhost|127\.|\[::1\])/.test(location.hostname)
    ? location.origin + location.pathname.replace(/index\.html$/, '') : Q.SHARE_URL);
  Q.APP_TEXT = 'Koran-App zum Lesen, Hören und Lernen – kostenlos im Browser nutzbar, als App installierbar und auch offline.';

  /* Auf dem Handy öffnet sich das normale Teilen-Menü; sonst (oder mit sheet:true) unser Fenster mit Link und QR-Code */
  Q.share = async (o = {}) => {
    const data = { title: o.title || 'Koran – Lesen, Hören, Lernen', text: o.text || Q.APP_TEXT, url: o.url || Q.appUrl() };
    if (navigator.share && !o.sheet) {
      try { await navigator.share(data); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
    ui.shareSheet(data, o.sheetTitle || 'App teilen');
    return 'sheet';
  };

  ui.shareSheet = (data, title = 'App teilen') => {
    const enc = encodeURIComponent, msg = data.text + ' ' + data.url;
    let qr = null;
    try {
      const code = window.qrcode(0, 'M'); code.addData(data.url); code.make();
      qr = h('div.qr-box', { role: 'img', 'aria-label': 'QR-Code für ' + data.url });
      qr.innerHTML = code.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); // Ausgabe der eingebundenen Bibliothek, nur URL-Daten
    } catch (e) { qr = null; }
    const input = h('input.field', { type: 'text', readOnly: true, inputMode: 'none', value: data.url, 'aria-label': 'Link', onfocus: (e) => e.target.select() });
    const copy = async () => { await Q.copyText(data.url); Q.toast('Link kopiert.'); };
    const ext = (label, href) => h('a.chip', { href, target: href.startsWith('http') ? '_blank' : null, rel: 'noopener noreferrer' }, label);
    const body = h('div.stack',
      qr ? h('div', { style: { textAlign: 'center' } }, qr, h('p.muted', { style: { fontSize: '13px', margin: '8px 0 0' } }, 'Zum Scannen mit der Handy-Kamera')) : null,
      h('div', h('label', { style: { fontWeight: 600, fontSize: '14px' } }, 'Link'),
        h('div.row.gap-s', { style: { marginTop: '6px' } }, input, h('button.btn', { type: 'button', onclick: copy }, Q.icon('copy', 16), 'Kopieren'))),
      h('div.chips', ext('WhatsApp', 'https://wa.me/?text=' + enc(msg)), ext('Telegram', 'https://t.me/share/url?url=' + enc(data.url) + '&text=' + enc(data.text)),
        ext('E-Mail', 'mailto:?subject=' + enc(data.title) + '&body=' + enc(msg)), ext('SMS', 'sms:?&body=' + enc(msg))),
      navigator.share ? h('button.btn.block', { type: 'button', onclick: () => navigator.share(data).catch(() => {}) }, Q.icon('share', 18), 'Mit anderer App teilen …') : null,
      h('p.muted', { style: { fontSize: '13px', margin: 0 } }, 'Wer den Link öffnet, kann die App direkt im Browser nutzen oder über „Installieren“ (Android, Computer) bzw. „Zum Home-Bildschirm“ (iPhone) als App auf dem Gerät speichern.'));
    return Q.sheet({ title, body });
  };
})();
