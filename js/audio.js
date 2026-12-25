/* Audio: Rezitatoren (Every Ayah), Player, Offline-Speicher (IndexedDB), Download, ZIP-Export */
(function () {
  'use strict';
  const Q = window.Q;

  /* Rezitatoren – Ordnernamen wie in https://everyayah.com/data/recitations.js */
  Q.RECITERS = [
    { id: 'Alafasy_128kbps', name: 'Mishary Alafasy', note: 'Murattal', kbps: 128 },
    { id: 'Husary_Muallim_128kbps', name: 'Mahmoud Khalil Al-Husary', note: 'Lehrmodus (zum Auswendiglernen)', kbps: 128 },
    { id: 'Husary_128kbps', name: 'Mahmoud Khalil Al-Husary', note: 'Murattal', kbps: 128 },
    { id: 'Husary_128kbps_Mujawwad', name: 'Mahmoud Khalil Al-Husary', note: 'Mujawwad', kbps: 128 },
    { id: 'Minshawy_Murattal_128kbps', name: 'Muhammad Siddiq Al-Minshawi', note: 'Murattal', kbps: 128 },
    { id: 'Minshawy_Mujawwad_192kbps', name: 'Muhammad Siddiq Al-Minshawi', note: 'Mujawwad', kbps: 192 },
    { id: 'Abdul_Basit_Murattal_192kbps', name: 'Abdul Basit Abdus-Samad', note: 'Murattal', kbps: 192 },
    { id: 'Abdul_Basit_Mujawwad_128kbps', name: 'Abdul Basit Abdus-Samad', note: 'Mujawwad', kbps: 128 },
    { id: 'Abdurrahmaan_As-Sudais_192kbps', name: 'Abdurrahman As-Sudais', note: '', kbps: 192 },
    { id: 'Saood_ash-Shuraym_128kbps', name: 'Saud Asch-Schuraim', note: '', kbps: 128 },
    { id: 'MaherAlMuaiqly128kbps', name: 'Maher Al-Muaiqly', note: '', kbps: 128 },
    { id: 'Abu_Bakr_Ash-Shaatree_128kbps', name: 'Abu Bakr Asch-Schatri', note: '', kbps: 128 },
    { id: 'Hudhaify_128kbps', name: 'Ali Al-Hudhaifi', note: '', kbps: 128 },
    { id: 'Hani_Rifai_192kbps', name: 'Hani Ar-Rifai', note: '', kbps: 192 },
    { id: 'Ghamadi_40kbps', name: 'Saad Al-Ghamdi', note: 'kleine Dateien', kbps: 40 },
    { id: 'Abdullah_Basfar_192kbps', name: 'Abdullah Basfar', note: '', kbps: 192 },
    { id: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net', name: 'Ahmed Al-Ajamy', note: '', kbps: 128 },
    { id: 'Muhammad_Ayyoub_128kbps', name: 'Muhammad Ayyoub', note: '', kbps: 128 },
    { id: 'Muhammad_Jibreel_128kbps', name: 'Muhammad Jibreel', note: '', kbps: 128 },
    { id: 'Salah_Al_Budair_128kbps', name: 'Salah Al-Budair', note: '', kbps: 128 },
    { id: 'Yasser_Ad-Dussary_128kbps', name: 'Yasser Ad-Dosari', note: '', kbps: 128 },
    { id: 'Nasser_Alqatami_128kbps', name: 'Nasser Al-Qatami', note: '', kbps: 128 },
    { id: 'Ali_Hajjaj_AlSuesy_128kbps', name: 'Ali Hajjaj As-Suesy', note: '', kbps: 128 },
    { id: 'Muhsin_Al_Qasim_192kbps', name: 'Muhsin Al-Qasim', note: '', kbps: 192 },
    { id: 'Salaah_AbdulRahman_Bukhatir_128kbps', name: 'Salah Bukhatir', note: '', kbps: 128 },
    { id: 'Abdullah_Matroud_128kbps', name: 'Abdullah Matroud', note: '', kbps: 128 },
    { id: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps', name: 'Khalid Al-Qahtani', note: '', kbps: 192 },
    { id: 'Fares_Abbad_64kbps', name: 'Fares Abbad', note: '', kbps: 64 },
    { id: 'Ibrahim_Akhdar_64kbps', name: 'Ibrahim Al-Akhdar', note: '', kbps: 64 },
    { id: 'Ayman_Sowaid_64kbps', name: 'Ayman Suwaid', note: '', kbps: 64 },
    { id: 'Mohammad_al_Tablaway_128kbps', name: 'Mohammad Al-Tablawi', note: '', kbps: 128 },
    { id: 'Sahl_Yassin_128kbps', name: 'Sahl Yassin', note: '', kbps: 128 },
    { id: 'Yaser_Salamah_128kbps', name: 'Yaser Salamah', note: '', kbps: 128 },
    { id: 'Akram_AlAlaqimy_128kbps', name: 'Akram Al-Alaqimi', note: '', kbps: 128 },
    { id: 'Ali_Jaber_64kbps', name: 'Ali Jaber', note: '', kbps: 64 },
    { id: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps', name: 'Abdullah Al-Juhani', note: '', kbps: 128 },
    { id: 'Ahmed_Neana_128kbps', name: 'Ahmed Neana', note: '', kbps: 128 },
    { id: 'Muhammad_AbdulKareem_128kbps', name: 'Muhammad AbdulKareem', note: '', kbps: 128 },
    { id: 'Mustafa_Ismail_48kbps', name: 'Mustafa Ismail', note: '', kbps: 48 }
  ];
  Q.reciter = (id) => Q.RECITERS.find((r) => r.id === id) || Q.RECITERS[0];
  Q.reciterLabel = (r) => r.name + (r.note ? ' · ' + r.note : '');

  const BASE = 'https://everyayah.com/data/';
  /* globaler Index (0..6235) -> Every-Ayah-Dateiname SSSAAA.mp3 */
  Q.audioUrl = (folder, i) => {
    const { s, a } = Q.Data.ref(i);
    return BASE + folder + '/' + Q.pad3(s) + Q.pad3(a) + '.mp3';
  };

  /* kurze, stille WAV-Datei: "entsperrt" das Audio-Element beim ersten Tippen (iOS/Safari) */
  const SILENT = Q.SILENT = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';

  /* =============================================================
     Offline-Speicher (IndexedDB): Schlüssel "<Rezitator>/<Index>" -> Blob
     ============================================================= */
  const Offline = (Q.Offline = (() => {
    let db = null;
    const sizes = new Map();
    let blocked = false; // Server erlaubt keinen direkten Download (CORS)
    /* Speicherort: 'db' = Browser-Speicher, 'dir' = eigener Ordner (z. B. SD-Karte) über die Ordner-Auswahl des Browsers */
    let mode = 'db', dir = null, needPerm = false;

    const open = () => new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB fehlt'));
      const r = indexedDB.open('koran-offline', 3);
      r.onupgradeneeded = () => { const d = r.result; for (const n of ['audio', 'meta', 'stage']) if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    /* Ist die Datei in Wahrheit eine Webseite oder Text (z. B. die Anmeldeseite eines WLANs im Hotel/Flughafen
       oder eine Fehlermeldung des Servers)? Nur dieser eindeutige Fall gilt als beschädigt – echte Aufnahmen
       beginnen nie mit „<“ oder „{“. */
    const looksLikePage = (b) => {
      let k = 0;
      if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) k = 3;              // BOM
      while (k < b.length && (b[k] === 0x20 || b[k] === 0x09 || b[k] === 0x0A || b[k] === 0x0D)) k++;
      return k < b.length && (b[k] === 0x3C || b[k] === 0x7B);                // "<" oder "{"
    };
    const headOf = async (blob) => new Uint8Array(await blob.slice(0, 64).arrayBuffer());
    const tx = (mode) => db.transaction('audio', mode).objectStore('audio');
    const wrap = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

    const metaStore = (m) => db.transaction('meta', m).objectStore('meta');
    const loadDbSizes = () => new Promise((res) => {
      sizes.clear();
      const c = tx('readonly').openCursor();
      c.onsuccess = () => { const cur = c.result; if (cur) { if ((cur.value.size || 0) >= 300) sizes.set(cur.key, cur.value.size); cur.continue(); } else res(); }; // leere/kaputte Einträge zählen nicht
      c.onerror = () => res();
    });
    const pad = (n) => String(n).padStart(3, '0');
    /* Nichts darf ewig hängen: nach ms Millisekunden gilt der Schritt als fehlgeschlagen */
    const withTimeout = (p, ms, msg) => new Promise((res, rej) => {
      const t = setTimeout(() => rej(Object.assign(new Error(msg || 'Zeitüberschreitung'), { code: 'timeout' })), ms);
      p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); });
    });
    const splitKey = (key) => { const k = key.lastIndexOf('/'); return { folder: key.slice(0, k), i: +key.slice(k + 1) }; };
    const fileName = (i) => { const r = Q.Data.ref(i); return pad(r.s) + pad(r.a) + '.mp3'; };
    const dirOk = async (ask) => {
      if (!dir) return false;
      try {
        let p = await dir.queryPermission({ mode: 'readwrite' });
        if (p !== 'granted' && ask) p = await dir.requestPermission({ mode: 'readwrite' });
        return p === 'granted';
      } catch (e) { return false; }
    };
    /* Ordner einlesen: <Ordner>/<Rezitator>/SSSAAA.mp3 – auch tolerant: Groß-/Kleinschreibung egal, und liegen die Dateien
       direkt im gewählten Ordner, dessen Name ein bekannter Rezitator ist, gehören sie zu diesem Rezitator */
    let real = new Map();   // Rezitator-Ordner (wie in der App) -> tatsächlicher Name im Gerät ('' = der gewählte Ordner selbst)
    const canon = (name) => { const r = Q.RECITERS.find((x) => x.id.toLowerCase() === name.toLowerCase()); return r ? r.id : name; };
    let scanInfo = { unknown: [] };
    let sizeJob = 0, scanP = null, scanAgain = false;
    const putsDuringScan = new Map();
    /* Nur ein Einlesen gleichzeitig; wird währenddessen nochmal gefragt, folgt genau ein weiteres Einlesen */
    function scanDir() {
      if (scanP) { scanAgain = true; return scanP.then(() => (scanP ? scanP : null)); }
      putsDuringScan.clear();
      scanP = scanOnce().finally(() => {
        scanP = null; notify();
        if (scanAgain) { scanAgain = false; return scanDir(); }
      });
      return scanP;
    }
    async function scanOnce() {
      const found = new Map(), newReal = new Map();
      const unknown = new Set(), handles = [];
      const scanEntries = async (handle, folder, actual) => {
        try {
          for await (const [name, fh] of handle.entries()) {
            const m = fh.kind === 'file' && name.match(/^(\d{3})(\d{3})\.mp3$/i);
            if (!m) continue;
            const sN = +m[1], a = +m[2];
            if (sN < 1 || sN > 114 || a < 1 || a > Q.Data.S[sN - 1].v) continue;
            if (!newReal.has(folder) || actual.toLowerCase() === folder.toLowerCase()) newReal.set(folder, actual);
            if (!Q.RECITERS.some((x) => x.id === folder)) unknown.add(actual || folder);
            const key = folder + '/' + Q.Data.idx(sN, a);
            found.set(key, 0);   // vorhanden – die Größe wird im Hintergrund nachgetragen (auf Android ist das langsam)
            handles.push([key, fh]);
          }
        } catch (e) { /* Ordner nicht lesbar – überspringen */ }
      };
      const own = canon(dir.name);
      if (Q.RECITERS.some((x) => x.id === own)) await scanEntries(dir, own, '');
      for await (const [fname, sub] of dir.entries()) {
        if (sub.kind !== 'directory') continue;
        await scanEntries(sub, canon(fname), fname);
      }
      // erst jetzt übernehmen; was während des Einlesens geladen wurde, bleibt erhalten
      sizes.clear();
      for (const [k, v] of found) if (!gone.has(k)) sizes.set(k, v);
      for (const [k, v] of putsDuringScan) sizes.set(k, v);
      for (const [k, v] of staged) sizes.set(k, v);
      real = newReal;
      scanInfo = { unknown: [...unknown] };
      // Dateigrößen im Hintergrund lesen; Fehler einzelner Dateien sind egal, die Datei zählt trotzdem als vorhanden
      const my = ++sizeJob;
      (async () => {
        for (let k = 0; k < handles.length; k += 40) {
          if (my !== sizeJob) return;
          await Promise.all(handles.slice(k, k + 40).map(async ([key, fh]) => { try { const f = await fh.getFile(); if (!sizes.has(key)) return; if (f.size < 300) sizes.delete(key); else sizes.set(key, f.size); } catch (e) { /* egal */ } })); // leere/abgebrochene Dateien gelten als fehlend und werden neu geladen
          if (k % 800 === 0) notify();
        }
        notify();
      })();
    }
    async function subDir(folder, create) {
      const actual = real.has(folder) ? real.get(folder) : folder;
      return actual === '' ? dir : dir.getDirectoryHandle(actual, { create: !!create });
    }

    /* ---- Zwischenlager für den eigenen Ordner ----
       Auf Android ist Schreiben auf die SD-Karte oft sehr langsam (mehrere Sekunden je Datei, manchmal hängt es).
       Deshalb landet jeder Download zuerst schnell im Browser-Speicher ('stage') – sofort abspielbar – und wird im
       Hintergrund einzeln in den Ordner kopiert. Klappt das Kopieren nicht, bleiben die Verse trotzdem gespeichert. */
    const staged = new Map();   // Schlüssel -> Größe
    const stx = (m) => db.transaction('stage', m).objectStore('stage');
    const loadStaged = () => new Promise((res) => {
      staged.clear();
      try {
        const c = stx('readonly').openCursor();
        c.onsuccess = () => { const cur = c.result; if (cur) { if ((cur.value.size || 0) >= 300) staged.set(cur.key, cur.value.size); cur.continue(); } else res(); };
        c.onerror = () => res();
      } catch (e) { res(); }
    });
    async function writeFile(key, blob) {
      const { folder, i } = splitKey(key);
      const fh = await (await subDir(folder, true)).getFileHandle(fileName(i), { create: true });
      const w = await fh.createWritable(); await w.write(blob); await w.close();
    }
    const prio = new Set(), listenJobs = new Set();
    let listenFail = 0, listenPause = 0;
    const gone = new Set();   // Schlüssel, die gerade gelöscht werden: Einlesen und Kopierer dürfen sie nicht wieder auftauchen lassen
    let moving = false, moveFail = 0, moveErr = null, moved = 0;
    async function mover() {
      if (moving) return;
      moving = true; notify();
      try {
        while (mode === 'dir' && dir && !needPerm && staged.size && moveFail < 3) {
          if (scanP) { await scanP; continue; }
          let key = staged.keys().next().value;
          for (const k of prio) { if (staged.has(k)) { key = k; break; } prio.delete(k); }   // angehörte Verse zuerst auf die Karte
          try {
            const blob = gone.has(key) ? null : await wrap(stx('readonly').get(key));
            if (blob) await withTimeout(writeFile(key, blob), api.moveTimeout, 'Kopieren in den Ordner dauert zu lange');
            if (gone.has(key)) { const { folder, i } = splitKey(key); try { await (await subDir(folder)).removeEntry(fileName(i)); } catch (e) { /* war nicht da */ } }
            await wrap(stx('readwrite').delete(key));
            staged.delete(key); prio.delete(key); moved++; moveFail = 0; moveErr = null;
          } catch (e) {
            moveFail++; moveErr = e;
            const v = staged.get(key); staged.delete(key); staged.set(key, v);   // später nochmal
            await Q.sleep(1500 * moveFail);
          }
          notify();
        }
      } finally { moving = false; notify(); }
    }

    async function init() {
      try {
        db = await open();
        try {
          mode = (await wrap(metaStore('readonly').get('mode'))) || 'db';
          dir = (await wrap(metaStore('readonly').get('dir'))) || null;
        } catch (e) { mode = 'db'; }
        if (mode === 'dir' && !dir) mode = 'db';
        if (mode === 'db') await loadDbSizes();
        else { await loadStaged(); for (const [k, v] of staged) sizes.set(k, v); }
      } catch (e) { db = null; }
    }
    /* nach dem Laden der Koran-Daten: Ordner einlesen, falls gewählt und erlaubt */
    async function attach() {
      if (mode !== 'dir') return;
      needPerm = !(await dirOk(false));
      if (!needPerm) scanDir().then(mover).catch(() => { needPerm = true; notify(); });   // im Hintergrund – die App wartet nicht darauf
    }
    let pendingAccess = null;
    let notifyT = null;
    const notify = () => { clearTimeout(notifyT); notifyT = setTimeout(() => Q.bus.emit('offline'), 120); };

    const api = {
      init,
      attach,
      get available() { return !!db; },
      get writable() { return mode === 'dir' ? !!dir && (!needPerm || !!db) : !!db; },
      get mode() { return mode; },
      get dirName() { return dir ? dir.name : ''; },
      get needsPermission() { return mode === 'dir' && needPerm; },
      get dirSupported() { return typeof window.showDirectoryPicker === 'function'; },
      /* eigenen Ordner wählen (nur nach Tippen aufrufen) */
      async chooseDir() {
        const h = await window.showDirectoryPicker({ mode: 'readwrite', id: 'koran-audio' });
        dir = h; mode = 'dir'; needPerm = false;
        try { await wrap(metaStore('readwrite').put(h, 'dir')); await wrap(metaStore('readwrite').put('dir', 'mode')); } catch (e) { /* dann nur bis zum Neustart */ }
        await scanDir(); notify(); mover();
        return api.afterScan();
      },
      /* Ergebnis des Einlesens; passt den Rezitator an, wenn für den gewählten nichts, für einen anderen aber etwas gefunden wurde */
      afterScan() {
        const counts = api.reciterCounts(), cur = Q.Store.settings.reciter;
        const known = Object.keys(counts).filter((k) => Q.RECITERS.some((x) => x.id === k)).sort((x, y) => counts[y] - counts[x]);
        let switched = null;
        if (!counts[cur] && known.length) { Q.Store.setSetting('reciter', known[0]); switched = known[0]; }
        return { counts, known, switched, unknown: scanInfo.unknown.slice(), total: Object.values(counts).reduce((x, y) => x + y, 0) };
      },
      reciterCounts() {
        const m = {};
        for (const k of sizes.keys()) { const f = k.slice(0, k.lastIndexOf('/')); m[f] = (m[f] || 0) + 1; }
        return m;
      },
      async rescan() { await scanDir(); notify(); return api.afterScan(); },
      async grantDir() {
        if (!(await dirOk(true))) return false;
        needPerm = false; notify();
        scanDir().then(() => { api.afterScan(); mover(); }).catch(() => {});   // Einlesen im Hintergrund – Abspielen/Laden müssen nicht darauf warten
        return true;
      },
      fetchTimeout: 45000,   // ms je Aufnahme, danach neuer Versuch
      get scanning() { return !!scanP; },
      whenScanned() { return scanP || Promise.resolve(); },
      /* Ist die Datei da? Im eigenen Ordner wird direkt nachgesehen (auch wenn das Einlesen noch läuft oder sie übersehen hat) */
      async exists(key) {
        if (sizes.has(key)) return true;
        if (gone.has(key) || mode !== 'dir' || !dir || needPerm) return false;
        try {
          const f = await api.get(key);
          if (f && f.size >= 300) { sizes.set(key, f.size); if (scanP) putsDuringScan.set(key, f.size); notify(); return true; }
        } catch (e) { /* nicht da */ }
        return false;
      },
      /* beim Abspielen (also nach einem Tippen): fehlende Ordner-Erlaubnis gleich anfragen; load() wartet darauf */
      askAccess() {
        if (mode !== 'dir' || !needPerm || pendingAccess) return pendingAccess;
        pendingAccess = api.grantDir().catch(() => false).finally(() => { pendingAccess = null; });
        return pendingAccess;
      },
      get accessPending() { return pendingAccess; },
      async useBrowser() {
        mode = 'db'; needPerm = false;
        await wrap(metaStore('readwrite').put('db', 'mode'));
        // noch nicht kopierte Verse bleiben im Browser
        for (const k of [...staged.keys()]) { try { const b = await wrap(stx('readonly').get(k)); if (b) await wrap(tx('readwrite').put(b, k)); await wrap(stx('readwrite').delete(k)); } catch (e) { /* egal */ } }
        staged.clear();
        await loadDbSizes(); notify();
      },
      get blocked() { return blocked; },
      key: (folder, i) => folder + '/' + i,
      has: (key) => sizes.has(key),
      get stagedCount() { return staged.size; },
      get moving() { return moving; },
      get moveError() { return moveFail >= 3 ? moveErr : null; },
      moveTimeout: 120000,
      retryMove() { moveFail = 0; moveErr = null; mover(); },
      async get(key) {
        if (mode !== 'dir') return wrap(tx('readonly').get(key));
        if (staged.has(key) && db) { const b = await wrap(stx('readonly').get(key)); if (b) return b; }
        const { folder, i } = splitKey(key);
        const f = await (await (await subDir(folder)).getFileHandle(fileName(i))).getFile();
        return f.type && f.type.startsWith('audio') ? f : new Blob([f], { type: 'audio/mpeg' });   // manche SD-Karten melden keinen Typ
      },
      /* Beim Anhören gestreamte Verse nebenbei behalten (zweites Anhören sofort, danach auf die Karte) */
      cacheLater(folder, idx) {
        const key = folder + '/' + idx;
        if (sizes.has(key) || listenJobs.has(key) || listenJobs.size >= 2 || Date.now() < listenPause || !api.writable || navigator.onLine === false) return;
        if (mode === 'dir' && !db) return;
        listenJobs.add(key);
        (async () => {
          try {
            const blob = await api.fetchVerse(folder, idx);
            if (sizes.has(key)) return;
            await api.put(key, blob, { prio: true });
            listenFail = 0;
          } catch (e) { if (++listenFail >= 3) { listenFail = 0; listenPause = Date.now() + 600000; } }   // klappt es mehrmals nicht: 10 Minuten nicht mehr versuchen (spart Datenvolumen)
          finally { listenJobs.delete(key); }
        })();
      },
      async put(key, blob, o = {}) {
        gone.delete(key);
        if (mode === 'dir' && db) {   // erst ins Zwischenlager (schnell), der Kopierer bringt es in den Ordner
          await withTimeout(wrap(stx('readwrite').put(blob, key)), 30000, 'Speichern dauert zu lange');
          staged.set(key, blob.size); if (o.prio) prio.add(key); mover();
        } else if (mode === 'dir') {
          if (!dir || needPerm) throw Object.assign(new Error('Ordner nicht erlaubt'), { code: 'nodb' });
          await withTimeout(writeFile(key, blob), 60000, 'Speichern dauert zu lange');
        } else await withTimeout(wrap(tx('readwrite').put(blob, key)), 30000, 'Speichern dauert zu lange');
        sizes.set(key, blob.size); if (scanP) putsDuringScan.set(key, blob.size); notify();
      },
      /* Löschen: In der Anzeige sofort weg; die Dateien auf der Karte folgen (mehrere gleichzeitig, mit Zeitlimit).
         Liefert die Zahl der Dateien, die sich nicht löschen ließen. */
      async del(keys) {
        keys = [...new Set(keys)];
        for (const k of keys) { gone.add(k); sizes.delete(k); prio.delete(k); staged.delete(k); }
        notify();
        if (db) {   // Zwischenlager und Browser-Speicher in einem Rutsch
          try {
            const names = ['stage', 'audio'], t = db.transaction(names, 'readwrite');
            for (const n of names) { const st = t.objectStore(n); keys.forEach((k) => st.delete(k)); }
            await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
          } catch (e) { /* weiter mit dem Ordner */ }
        }
        let failed = 0;
        if (mode === 'dir' && dir) {
          if (needPerm && (await dirOk(true))) needPerm = false;
          if (needPerm) { failed = keys.length; }
          else {
            const cache = new Map();
            const dirOf = (folder) => { if (!cache.has(folder)) cache.set(folder, subDir(folder).catch(() => null)); return cache.get(folder); };
            let next = 0;
            const worker = async () => {
              while (next < keys.length) {
                const k = keys[next++], { folder, i } = splitKey(k);
                let ok = false;
                for (let t = 0; t < 2 && !ok; t++) {
                  try {
                    const d = await dirOf(folder);
                    if (!d) { ok = true; break; }   // Ordner gibt es nicht → Datei auch nicht
                    await withTimeout(d.removeEntry(fileName(i)), 20000, 'Löschen dauert zu lange');
                    ok = true;
                  } catch (e) { ok = !!(e && e.name === 'NotFoundError'); }
                }
                if (ok) gone.delete(k); else failed++;
              }
            };
            await Promise.all([worker(), worker(), worker(), worker()]);
          }
        } else for (const k of keys) gone.delete(k);
        notify();
        return failed;
      },
      /* eine unbrauchbare Datei (leer/kaputt) vergessen und im Hintergrund entfernen */
      forget(key) { api.del([key]).catch(() => {}); },
      /* wie viele Verse einer Sure sind für den Rezitator gespeichert? */
      surahCount(folder, n) {
        const [a, b] = Q.Data.surahRange(n); let c = 0;
        for (let i = a; i < b; i++) if (sizes.has(folder + '/' + i)) c++;
        return c;
      },
      surahBytes(folder, n) {
        const [a, b] = Q.Data.surahRange(n); let c = 0;
        for (let i = a; i < b; i++) c += sizes.get(folder + '/' + i) || 0;
        return c;
      },
      totalBytes(folder) {
        let c = 0; const pre = folder ? folder + '/' : '';
        for (const [k, v] of sizes) if (!pre || k.startsWith(pre)) c += v;
        return c;
      },
      reciterBytes() {
        const m = {};
        for (const [k, v] of sizes) { const f = k.slice(0, k.lastIndexOf('/')); m[f] = (m[f] || 0) + v; }
        return m;
      },
      /* grobe Schätzung der Dateigröße einer Sure: ca. 0,25 s je Buchstabe + 1 s je Vers, mal Bitrate */
      /* fehlende Verse einer Sure (für Größenschätzung und Download) */
      surahMissing(folder, n) { const [a, b] = Q.Data.surahRange(n); return (b - a) - api.surahCount(folder, n); },
      estimateBytes(folder, n) {
        const [a, b] = Q.Data.surahRange(n); Q.Data.prepSearch();
        let letters = 0; for (let i = a; i < b; i++) letters += Q.Data._arN[i].length;
        return Math.round((letters * 0.25 + (b - a)) * Q.reciter(folder).kbps * 125);
      },

      /* eine Aya laden; wirft Fehler mit .code = 'abort' | 'offline' | 'net' | 'http' */
      async fetchVerse(folder, i, signal) {
        const url = Q.audioUrl(folder, i);
        let lastErr;
        for (let t = 0; t < 3; t++) {
          if (signal && signal.aborted) { const e = new Error('abgebrochen'); e.code = 'abort'; throw e; }
          try {
            // eigenes Zeitlimit: eine hängende Verbindung (schwaches Netz) würde sonst den ganzen Download blockieren
            const ac = new AbortController(), onAbort = () => ac.abort();
            if (signal) signal.addEventListener('abort', onAbort, { once: true });
            const timer = setTimeout(() => ac.abort(), api.fetchTimeout);
            let blob, res;
            try {
              res = await fetch(url, { mode: 'cors', signal: ac.signal });
              if (!res.ok) { const e = new Error('HTTP ' + res.status); e.code = 'http'; throw e; }
              blob = await res.blob();
            } catch (e) {
              if (ac.signal.aborted && !(signal && signal.aborted)) { const x = new Error('Zeitüberschreitung'); x.code = 'slow'; throw x; }
              throw e;
            } finally { clearTimeout(timer); if (signal) signal.removeEventListener('abort', onAbort); }
            if (blob.size < 300) { const e = new Error('Datei zu klein'); e.code = 'http'; throw e; }
            if (/text\/html/i.test(res.headers.get('content-type') || '') || looksLikePage(await headOf(blob))) { const e = new Error('keine Aufnahme, sondern eine Webseite'); e.code = 'portal'; throw e; }
            return blob.type && blob.type.startsWith('audio') ? blob : new Blob([blob], { type: 'audio/mpeg' });
          } catch (e) {
            if (e.name === 'AbortError' || (signal && signal.aborted)) { const x = new Error('abgebrochen'); x.code = 'abort'; throw x; }
            lastErr = e;
            if (e.code === 'http' || e.code === 'portal') break;
            if (e.code === 'slow') continue;   // nochmal versuchen
            if (navigator.onLine === false) { const x = new Error('offline'); x.code = 'offline'; throw x; }
            await Q.sleep(400 * (t + 1));
          }
        }
        if (!lastErr.code) lastErr.code = 'net';
        throw lastErr;
      },

      /* ganze Sure (oder Bereich) laden. onProgress({done,total,bytes}) */
      async download(folder, idxs, { onProgress, signal } = {}) {
        if (!api.writable) throw Object.assign(new Error('Speicher nicht verfügbar'), { code: 'nodb' });
        const todo = idxs.filter((i) => !sizes.has(folder + '/' + i));
        const total = idxs.length; let done = total - todo.length, bytes = 0, failed = 0, firstErr = null, storeErr = null;
        onProgress && onProgress({ done, total, bytes });
        let next = 0;
        const worker = async () => {
          while (next < todo.length) {
            if (signal && signal.aborted) return;
            const i = todo[next++];
            try {
              if (await api.exists(folder + '/' + i)) { done++; onProgress && onProgress({ done, total, bytes }); continue; }   // schon da (z. B. noch nicht eingelesen)
              const blob = await api.fetchVerse(folder, i, signal);
              if (signal && signal.aborted) return;
              try { await api.put(folder + '/' + i, blob); }
              catch (e) { storeErr = storeErr || Object.assign(new Error(e && e.message ? e.message : 'Speichern fehlgeschlagen'), { code: 'store' }); next = todo.length; return; }
              bytes += blob.size; done++;
            } catch (e) {
              if (e.code === 'abort') return;
              failed++; firstErr = firstErr || e;
              if (e.code === 'net' && done === total - todo.length) { blocked = true; next = todo.length; return; }
              if (e.code === 'portal') { next = todo.length; return; }   // jede weitere Anfrage käme genauso zurück
            }
            onProgress && onProgress({ done, total, bytes });
          }
        };
        await Promise.all([worker(), worker(), worker()]);
        if (!(firstErr && firstErr.code === 'net' && done === total - todo.length)) blocked = false;
        return { done, total, failed, error: storeErr || firstErr, aborted: !!(signal && signal.aborted), blocked };
      },

      /* Alle gespeicherten Verse prüfen: lässt sich die Datei lesen, ist sie nicht leer, ist es keine Webseite?
         onProgress({done,total,bad}); liefert {checked, bad: [Schlüssel]} – beschädigte werden nicht gelöscht */
      async check({ onProgress, signal } = {}) {
        if (mode === 'dir' && (!dir || needPerm)) throw Object.assign(new Error('Ordner nicht erlaubt'), { code: 'nodb' });
        const keys = [...sizes.keys()], bad = [];
        let done = 0;
        for (let k = 0; k < keys.length; k += 24) {
          if (signal && signal.aborted) break;
          await Promise.all(keys.slice(k, k + 24).map(async (key) => {
            let ok = false;
            try { const b = await api.get(key); ok = !!b && b.size >= 300 && !looksLikePage(await headOf(b)); } catch (e) { ok = false; }
            if (!ok) bad.push(key);
            done++;
          }));
          onProgress && onProgress({ done, total: keys.length, bad: bad.length });
        }
        return { checked: done, total: keys.length, bad, aborted: !!(signal && signal.aborted) };
      },

      /* ZIP aus gespeicherten (oder geladenen) Dateien erzeugen */
      async zip(folder, idxs, nameOf, { onProgress, signal } = {}) {
        const files = []; let n = 0;
        for (const i of idxs) {
          if (signal && signal.aborted) return null;
          const key = folder + '/' + i;
          let blob = sizes.has(key) ? await api.get(key) : null;
          if (!blob) blob = await api.fetchVerse(folder, i, signal);
          files.push({ name: nameOf(i), blob });
          onProgress && onProgress({ done: ++n, total: idxs.length });
        }
        return buildZip(files);
      },
      async estimate() {
        try { return navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (e) { return null; }
      },
      async persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; } }
    };
    return api;
  })());

  /* ---------- ZIP (ohne Kompression, MP3 ist ohnehin komprimiert) ---------- */
  const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  async function buildZip(files) {
    const enc = new TextEncoder(), parts = [], central = []; let offset = 0;
    const d = new Date();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) {
      const data = new Uint8Array(await f.blob.arrayBuffer());
      const name = enc.encode(f.name), crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(lh.buffer, name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(ch.buffer, name);
      offset += 30 + name.length + data.length;
    }
    let csize = 0; for (let k = 0; k < central.length; k++) csize += central[k].byteLength;
    parts.push(...central);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    parts.push(end.buffer);
    return new Blob(parts, { type: 'application/zip' });
  }
  Q.buildZip = buildZip;

  /* =============================================================
     Player
     ============================================================= */
  const Player = (Q.Player = (() => {
    const el = new Audio();
    el.preload = 'auto';
    let queue = [], pos = -1, rep = 0, blk = 0, token = 0, state = 'idle';
    let opts = { repeatVerse: 1, repeatRange: 1, extend: null, single: false, ctx: '' };
    let objUrl = null, sleepT = null, sleepEnd = 0, sleep = 0, sleepDue = false, listenT = null, wakeLock = null;

    const settings = () => Q.Store.settings;
    const revoke = () => { if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = null; } };
    function setState(s) { state = s; Q.bus.emit('player'); syncSession(); syncWake(); }
    const cur = () => queue[pos] || null;

    async function load() {
      const it = cur();
      if (!it) return;
      const my = ++token;
      needLoad = false;
      if (!el.paused && el.src && !el.src.startsWith('data:')) { setState('loading'); el.pause(); }   // der bisherige Vers läuft nicht weiter, während der neue geladen wird
      if (Offline.accessPending) { setState('loading'); await Offline.accessPending; if (my !== token) return; }
      const folder = (loadedReciter = settings().reciter);
      const aIdx = it.bsm ? 0 : it.i;
      const key = folder + '/' + aIdx;
      // Basmala nicht gespeichert und kein Netz: einfach überspringen statt abzubrechen
      if (it.bsm && !Offline.has(key) && navigator.onLine === false && pos + 1 < queue.length) { pos++; return load(); }
      setState('loading');
      Q.bus.emit('player:item', { item: it, rep, blk });
      let src = null; storedKey = null;
      // Im Ordner kurz nachsehen (höchstens 1,5 s) – nicht, solange gerade eingelesen oder kopiert wird: die SD-Karte antwortet dann zu langsam
      if (!Offline.has(key) && Offline.mode === 'dir' && !Offline.scanning && !Offline.moving) {
        await Promise.race([Offline.exists(key), Q.sleep(1500)]); if (my !== token) return;
      }
      if (Offline.has(key)) {
        try {
          let blob = ahead.key === key ? await ahead.p : null;   // schon im Voraus geholt?
          if (!blob) blob = await Offline.get(key);
          if (my !== token) return;
          if (blob && blob.size >= 300) { revoke(); objUrl = URL.createObjectURL(blob); src = objUrl; storedKey = key; }
          else { Offline.forget(key); }   // leere/kaputte Datei: weg damit, es wird gestreamt (und danach neu gespeichert)
        } catch (e) { Offline.forget(key); /* Netzwerk-Fallback */ }
      }
      if (my !== token) return;
      if (!src) { revoke(); src = Q.audioUrl(folder, aIdx); Offline.cacheLater(folder, aIdx); }
      el.src = src;
      el.playbackRate = settings().speed;
      el.defaultPlaybackRate = settings().speed;
      try {
        await el.play();
      } catch (e) {
        if (my !== token) return;
        if (e && e.name === 'NotAllowedError') { setState('paused'); Q.toast('Tippe auf Play, um die Wiedergabe zu starten.'); }
        else if (e && e.name !== 'AbortError') fail();
      }
    }
    let failCount = 0, failedTok = 0, storedKey = null;
    let needLoad = false;       // „Weiter“ muss den Vers erst (neu) laden
    let loadedReciter = null;   // Rezitator des zuletzt geladenen Verses
    /* Nächsten Vers schon holen, während der aktuelle läuft – so entsteht keine Lücke */
    let ahead = { key: null, p: null };
    function prefetch() {
      if (opts.single) return;
      const nx = queue[pos + 1] || (blk + 1 < opts.repeatRange ? queue[0] : null);
      if (!nx) return;
      const idx = nx.bsm ? 0 : nx.i, key = loadedReciter + '/' + idx;
      if (ahead.key === key) return;
      if (Offline.has(key)) ahead = { key, p: Offline.get(key).catch(() => null) };
      else Offline.cacheLater(loadedReciter, idx);
    }
    // nach einem Fehler neu laden – aber nicht, wenn inzwischen angehalten oder weitergeschaltet wurde
    function retry(ms) { const t = token; setState('loading'); setTimeout(() => { if (t === token && state === 'loading') load(); }, ms); }
    function fail() {
      const it = cur();
      if (!it || failedTok === token) return;
      if (storedKey) { const k = storedKey; storedKey = null; Offline.forget(k); retry(50); return; }   // die gespeicherte Datei war kaputt → neu streamen   // je Ladeversuch nur einmal (Fehler-Ereignis und abgelehntes play() melden sonst doppelt → Endlosschleife)
      failedTok = token;
      if (failCount++ < 1 && navigator.onLine !== false) { retry(600); return; }
      failCount = 0;
      let hint;
      if (Offline.needsPermission) hint = 'Der Speicher-Ordner ist noch nicht freigegeben. Tippe unter „Mehr → Offline-Audio“ auf „Zugriff erlauben“.';
      else if (navigator.onLine === false) hint = 'Du bist offline und diese Aufnahme ist für „' + Q.reciter(settings().reciter).name + '“ nicht gespeichert.';
      else hint = 'Die Aufnahme konnte nicht geladen werden.';
      Q.toast(hint, { ms: 5000 });
      // Laden endgültig beenden: Quelle entfernen, damit keine weiteren Fehler-Ereignisse folgen; Play versucht es später neu
      token++;
      try { el.pause(); el.removeAttribute('src'); el.load(); } catch (e) { /* ignorieren */ }
      revoke();
      setState('paused');
    }
    el.addEventListener('error', () => { if (state !== 'idle' && el.src && !el.src.startsWith('data:')) fail(); });
    el.addEventListener('playing', () => { if (!el.src || el.src.startsWith('data:')) return; failCount = 0; if (state !== 'playing') setState('playing'); syncPos(); prefetch(); });   // der stumme Entsperr-Ton zählt nicht als „spielt“
    el.addEventListener('pause', () => { if (state === 'playing' && !el.ended) setState('paused'); });
    el.addEventListener('waiting', () => { if (state === 'playing') Q.bus.emit('player'); });
    el.addEventListener('timeupdate', () => Q.bus.emit('player:time', { t: el.currentTime, d: el.duration }));
    el.addEventListener('ended', advance);

    let gapT = null, afterGap = null;
    const clearGap = () => { clearTimeout(gapT); gapT = null; afterGap = null; };
    function advance() {
      if (!el.src || el.src.startsWith('data:')) return;   // Ende des kurzen Entsperr-Tons (iOS) – kein echtes Versende
      if (state === 'loading') return;   // Ende des alten Verses, während schon der nächste geladen wird
      const it = cur();
      const go = () => {
        gapT = null; afterGap = null;
        if (it && !it.bsm && ++rep < opts.repeatVerse) return load();
        rep = 0;
        if (opts.single) { stopKeep(); return; }
        if (pos + 1 < queue.length) { pos++; return load(); }
        if (++blk < opts.repeatRange) { pos = 0; return load(); }
        blk = 0;
        if (opts.extend) {
          const more = opts.extend();
          if (more && more.length) { queue = more; pos = 0; return load(); }
        }
        Q.bus.emit('player:done');
        stop();
      };
      // Schlaf-Timer: erst am Ende des Verses (oder der Sure) anhalten, nie mitten im Satz; „Weiter“ macht mit dem nächsten Vers weiter
      if (sleep && it && !it.bsm && !opts.single) {
        const nx = queue[pos + 1];
        const surahEnd = rep + 1 >= opts.repeatVerse && (!nx || Q.Data.sOf[nx.i] !== Q.Data.sOf[it.i]);
        if (sleepDue || (sleep === 'surah' && surahEnd)) { setSleep(0); clearTimeout(gapT); gapT = null; afterGap = go; setState('paused'); Q.toast('Schlaf-Timer: Wiedergabe angehalten.'); return; }
      }
      // Pause zwischen den Versen (Hifz): feste Sekunden oder „so lang wie der Vers“ zum Nachsprechen; nach dem allerletzten Vers keine
      const last = pos + 1 >= queue.length && rep + 1 >= opts.repeatVerse && blk + 1 >= opts.repeatRange && !opts.extend;
      const gap = opts.gap === 'verse' ? Math.round(Math.min(Math.max((el.duration || 2) * 1000, 800), 30000)) : (+opts.gap || 0) * 1000;
      if (!gap || !it || it.bsm || opts.single || last) return go();
      clearTimeout(gapT); afterGap = go; gapT = setTimeout(go, gap);
    }
    function stopKeep() { el.pause(); setState('paused'); }

    let unlocked = false;
    el.addEventListener('playing', () => { if (el.src && !el.src.startsWith('data:')) unlocked = true; });
    function play(items, o = {}) {
      if (!items || !items.length) return;
      // Entsperren innerhalb der Nutzer-Geste (iOS)
      try {
        // Alte Wiedergabe sofort anhalten (sonst hört man noch ein Stück vom vorigen Vers). Der stumme Entsperr-Ton ist nur beim allerersten Mal nötig.
        if (unlocked) el.pause(); else { el.src = SILENT; const p = el.play(); p && p.catch(() => {}); }
      } catch (e) { /* ignore */ }
      Offline.askAccess();   // nur nach Tippen möglich: Erlaubnis für den Speicher-Ordner einholen
      queue = items; pos = Math.min(o.start || 0, items.length - 1); rep = 0; blk = Math.min(o.block || 0, (o.repeatRange || 1) - 1); failCount = 0;
      clearGap();
      opts = { repeatVerse: o.repeatVerse || settings().repeatVerse || 1, repeatRange: o.repeatRange || 1, extend: o.extend || null, single: !!o.single, ctx: o.ctx || '', gap: o.gap || 0 };
      startListenTimer();
      load();
    }
    function pause() {
      if (gapT) { clearTimeout(gapT); gapT = null; }
      if (state === 'loading') { token++; needLoad = true; }   // laufendes Laden abbrechen, sonst spielt der Vers trotz Pause los
      el.pause();
      if (state !== 'idle') setState('paused');
    }   // afterGap bleibt für „Weiter“ erhalten
    function resume() { if (afterGap) { const f = afterGap; afterGap = null; setState('playing'); f(); return; } if (!cur()) return;
      if (needLoad || !el.src || el.src.startsWith('data:')) load();
      else el.play().catch((e) => { if (!e || e.name !== 'AbortError') load(); });
    }
    /* anderer Rezitator: denselben Vers gleich mit der neuen Stimme spielen */
    Q.bus.on('settings', () => {
      if (state === 'idle' || !cur() || loadedReciter === settings().reciter) return;
      if (state === 'paused') needLoad = true; else if (!gapT) load();
    });
    function toggle() {
      if (state === 'playing' || state === 'loading') pause();
      else if (state === 'paused') resume();
    }
    function next() {
      if (!queue.length) return;
      clearGap(); rep = 0;
      if (pos + 1 < queue.length) { pos++; load(); }
      else if (opts.extend) { const more = opts.extend(); if (more && more.length) { queue = more; pos = 0; load(); } }
    }
    function prev() {
      if (!queue.length) return;
      clearGap(); rep = 0;
      // Während des Ladens steht in el noch der alte Vers – dessen Zeit zählt nicht
      if (state !== 'loading' && el.currentTime > 3) { el.currentTime = 0; return; }
      if (pos > 0) { pos--; load(); }
      else if (state !== 'loading') { if (needLoad || !el.src) load(); else el.currentTime = 0; }   // am ersten Vers: von vorn
    }
    function stop() {
      clearGap(); token++; el.pause(); try { el.removeAttribute('src'); el.load(); } catch (e) { /* ignore */ }
      revoke(); ahead = { key: null, p: null }; needLoad = false; queue = []; pos = -1; rep = 0; blk = 0; clearInterval(listenT); listenT = null;
      setSleep(0); setState('idle'); Q.bus.emit('player:item', { item: null });
    }
    function seek(frac) { if (el.duration) el.currentTime = frac * el.duration; }
    function setSpeed(v) { Q.Store.setSetting('speed', v); el.playbackRate = v; el.defaultPlaybackRate = v; }
    /* min: Minuten, 0 = aus, 'surah' = am Ende der laufenden Sure */
    function setSleep(min) {
      clearTimeout(sleepT); sleepT = null; sleepEnd = 0; sleep = min; sleepDue = false;
      if (min > 0) { sleepEnd = Date.now() + min * 60000; sleepT = setTimeout(() => { sleepEnd = 0; if (state === 'playing' && !gapT && !opts.single) { sleepDue = true; Q.bus.emit('player'); } else { sleep = 0; pause(); Q.toast('Schlaf-Timer: Wiedergabe angehalten.'); } }, min * 60000); }
      Q.bus.emit('player');
    }
    function startListenTimer() {
      clearInterval(listenT);
      listenT = setInterval(() => { if (state === 'playing') Q.Store.bump('l', 5); }, 5000);
    }

    /* Items für einen Index-Bereich [a,b); setzt vor Vers 1 die Basmala ein */
    function items(a, b, { bsmFirst = true } = {}) {
      const out = [];
      for (let i = a; i < b; i++) {
        const { s, a: ay } = Q.Data.ref(i);
        if (ay === 1 && s !== 1 && s !== 9 && settings().basmala && (bsmFirst || i !== a)) out.push({ i, bsm: true });
        out.push({ i });
      }
      return out;
    }
    /* Hilfsfunktion: nächste Sure als Fortsetzung */
    function nextSurahExtender(fromIdx) {
      let s = Q.Data.sOf[fromIdx];
      return () => {
        if (!settings().nextSurah || s >= 114) return null;
        s++; const [a, b] = Q.Data.surahRange(s);
        return items(a, b);
      };
    }

    /* Mediensteuerung auf Sperrbildschirm */
    function syncSession() {
      if (!('mediaSession' in navigator)) return;
      const it = cur();
      try {
        navigator.mediaSession.playbackState = state === 'playing' ? 'playing' : state === 'paused' ? 'paused' : 'none';
        if (it && window.MediaMetadata) {
          const r = Q.Data.ref(it.i), s = Q.Data.S[r.s - 1];
          navigator.mediaSession.metadata = new MediaMetadata({
            title: s.tr + (it.bsm ? ' · Basmala' : ' · Vers ' + r.a), artist: Q.reciter(settings().reciter).name, album: 'Koran',
            artwork: /^https?:$/.test(location.protocol) ? [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] : []
          });
        }
      } catch (e) { /* ignore */ }
    }
    if ('mediaSession' in navigator) {
      const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch (e) { /* ignore */ } };
      set('play', () => { if (state === 'paused') resume(); }); set('pause', () => { if (state !== 'idle') pause(); }); set('stop', () => stop());
      set('seekto', (d) => { if (el.duration && d.seekTime != null) { el.currentTime = d.seekTime; syncPos(); } });
      set('nexttrack', () => next()); set('previoustrack', () => prev());
    }

    function syncPos() {
      try { if (el.duration > 0 && isFinite(el.duration)) navigator.mediaSession.setPositionState({ duration: el.duration, playbackRate: el.playbackRate, position: Math.min(el.currentTime, el.duration) }); } catch (e) { /* nicht überall vorhanden */ }
    }

    /* Bildschirm wach halten */
    async function syncWake() {
      try {
        const want = state === 'playing' && settings().wake && 'wakeLock' in navigator;
        if (want && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
        else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
      } catch (e) { wakeLock = null; }
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) syncWake(); });

    return {
      el, play, pause, toggle, next, prev, stop, seek, setSpeed, setSleep, items, nextSurahExtender,
      get state() { return state; },
      get item() { return cur(); },
      get pos() { return pos; },
      get length() { return queue.length; },
      get rep() { return rep; },
      get blk() { return blk; },
      get opts() { return opts; },
      get sleepEnd() { return sleepEnd; },
      get sleep() { return sleep; },
      get active() { return state !== 'idle'; },
      isPlayingVerse(i) { const it = cur(); return !!it && !it.bsm && it.i === i && (state === 'playing' || state === 'loading'); }
    };
  })());
})();
