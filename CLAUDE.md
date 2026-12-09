# Koran-App – Projektnotizen und Übergabe für Claude Code

Stand: 9. Dezember 2026 · Version 1.0.2 · letzter Commit `507edb1` auf `main`

## 1. Worum es geht

Holger (Deutsch, **kein Programmierer**) wollte eine schöne Koran-Web-App in HTML und JavaScript mit
Everyayah.com als Grundlage für die gesprochenen Verse: lesen, hören, lernen, auch zum Herunterladen
und offline nutzbar. Danach kam eine Teilen-Funktion (Link, QR-Code, Teilen-Menü).

- Repository (öffentlich): <https://github.com/HolgerBuick/koran-app>
- Live (GitHub Pages, von Holger selbst eingeschaltet): <https://holgerbuick.github.io/koran-app/>
- Die App ist fertig, getestet und veröffentlicht. Jetzt geht es um Weiterentwicklung.

**Zusammenarbeit mit Holger:** Antworten auf Deutsch, ohne Fachjargon. Er will fertige, vollständige Lösungen
statt Bruchstücke und genaue Anweisungen, wo er etwas anklicken oder einfügen muss. Architektur und
Programmierung übernimmst du, und du schlägst sinnvolle nächste Schritte von dir aus vor.
Änderungen an Repository-Einstellungen (Pages, öffentlich/privat) hat er bisher selbst gemacht, weil sie
in der Cloud-Umgebung gesperrt waren; in Claude Code auf seinem Rechner kann das anders sein.

## 2. Technik in Kürze

Statische PWA, **kein Build-Schritt, kein Framework**. Klassische Skripte teilen sich ein globales Objekt `window.Q`.
Navigation per Hash (`#/read/2/255`). Alles Sichtbare ist deutsch.

```
index.html            lädt css/app.css und die Skripte in dieser Reihenfolge:
js/util.js            Q.h (DOM-Helfer), Symbole (Q.icon/iconBtn), Formatierer, bus, toast, sheet, confirm, saveBlob
js/vendor/qrcode.js   qrcode-generator (MIT) – nur fürs Teilen
js/store.js           Q.Store: Einstellungen, Lesezeichen, Notizen, Lernstand (localStorage, Schlüssel "quran-app/v1")
js/data.js            Q.Data: Koran-Daten laden, Suche (Falten von Arabisch/Umschrift/Deutsch), Hervorhebung
js/audio.js           Q.RECITERS, Q.Player, Q.Offline (IndexedDB "koran-offline"), ZIP-Export
js/ui.js              Q.ui: topbar, seg, Einstellungszeilen, Vers-Menü, Player-Sheet, Teilen (Q.share, ui.shareSheet)
js/views-core.js      Q.Views: home, library, reader
js/views-learn.js     review (Karteikarten), hifz, quiz, learnList, learn (Übersicht)
js/views-misc.js      search, more, bookmarks, offline (Download-Verwaltung), settings, about
js/app.js             Router, Navigation, Mini-Player, Installieren/Update-Ablauf, Tastenkürzel, Start
sw.js                 Service Worker: Cache-first, Liste FILES, Version "koran-vX.Y.Z"
data/                 meta.json, ar.json, de.json, tr.json (6236 Verse, Index 0..6235) – erzeugt mit tools/build_data.py
tools/build_single.py Ein-Datei-Version nach dist/koran-offline.html (dist/ ist in .gitignore)
```

**Routen:** `/`, `/quran[/juz|/page]`, `/read/<sure>[/<vers>]`, `/juz/<n>`, `/page/<n>`, `/learn`, `/learn/review`,
`/learn/hifz?s=&from=&to=&go=1`, `/learn/quiz`, `/learn/list`, `/search?q=`, `/more`, `/bookmarks`, `/offline`, `/settings`, `/about`.
Jede Ansicht ist eine Funktion `Q.Views.x()` und gibt `{el, title, mounted?, destroy?}` zurück.

**Audio:** Streaming per `<audio>` von `https://everyayah.com/data/<ordner>/<SSS><AAA>.mp3`. Offline-Speicher: `fetch` → Blob in IndexedDB,
Schlüssel `"<ordner>/<globalerVersIndex>"`. Der Player spielt Elemente `{i, bsm?}`; die Basmala ist ein eigenes Element mit der Aufnahme von
Al-Fatiha 1:1 (Index 0). Player-Kontexte (`opts.ctx`): `read`, `hifz`, `hifz-one`, `review`, `quiz`, `bm`, `votd`. In `hifz`, `review`, `quiz`
wird der Mini-Player ausgeblendet.

**Lernen:** Leitner-Wiederholung, Stufen 0–8, Abstände `[0,1,3,7,14,30,60,120,240]` Tage; Hifz blendet Wörter deterministisch aus.

## 3. Regeln beim Weiterarbeiten

- **Jede Änderung an App-Dateien:** in `sw.js` `VERSION` erhöhen **und** `Q.VERSION` in `js/views-misc.js`. Neue Dateien in `FILES` in `sw.js` eintragen,
  sonst fehlen sie offline (und `cache.addAll` bricht ab, wenn eine Datei nicht existiert).
- Nach Änderungen die Ein-Datei-Version neu bauen, falls Holger sie braucht (`python3 tools/build_single.py`); bei neuen Skripten prüft das Skript die Anzahl selbst.
- Neue Texte auf Deutsch, kurz und ohne Fachwörter.
- Stolperstellen: `Q.replace('/x')` auf dieselbe Adresse löst keine Neuzeichnung aus (stattdessen `hashchange` auslösen, siehe `rerender` in `views-misc.js`).
  `Q.h(tag, attrs, …kinder)` lässt `null`/`false` als Kind weg, `0` bleibt erhalten.
- Wenn die Aufnahmen-Ordner/Rezitatoren erweitert werden: Ordnernamen stammen aus der Liste von Everyayah (`Q.RECITERS` in `js/audio.js`).

## 4. Was getestet ist – und was nicht

Mit Playwright (Chrome, Handy- und Desktop-Größe) geprüft, alles ohne Konsolenfehler: alle Ansichten, Suche, Karteikarten, alle Quiz-Arten
(Antworten gegen die Daten verglichen), Hifz-Trainer, Player, Offline-Start über den Service Worker ohne Netz, Audio-Speichern, ZIP-Export,
Import, Sicherung/Wiederherstellung/Zurücksetzen, Teilen (mit und ohne `navigator.share`, QR-Code wurde ausgelesen). Live-Seite: nur Dateien und Version geprüft.

Die Test-Skripte lagen in der Cloud-Umgebung (`/home/claude/work/test`) und sind **nicht im Repository**. Der Aufbau war: kleiner statischer
Server, Playwright mit Chrome, `route`-Mocks für Everyayah (kurze Stille-WAV), Konsolenfehler einsammeln. Es lohnt sich, daraus einen Ordner `tests/` zu machen.

**Offen, weil Everyayah in der Cloud-Umgebung nicht erreichbar war (bitte am echten Gerät prüfen):**

1. Erlaubt der Server das Speichern per `fetch` (CORS)? Wenn nicht, zeigt die App einen Hinweis; Streaming geht trotzdem, Import eigener Dateien ebenfalls.
2. Ob die Basmala als Aufnahme von 1:1 vor jeder Sure passt (Einstellung „Basmala vor jeder Sure“ lässt sich abschalten).
3. Die Größenangaben im Offline-Bereich sind eine grobe Schätzung (0,25 s je Buchstabe + 1 s je Vers × Bitrate) und noch nicht gegen echte Dateien geprüft.
4. Die Rezitatoren-Ordnernamen stammen aus der Everyayah-Liste, einzelne Ordner wurden nicht live abgerufen.

## 5. Daten und Lizenz

- Arabisch (Hafs): King-Fahd-Komplex über fawazahmed0/quran-api; Deutsch (Bubenheim & Elyas) und Umschrift von Tanzil.net;
  Schrift Amiri Quran (SIL OFL 1.1, im Repository); QR-Code: qrcode-generator (MIT). Programmcode: MIT.
- **Das Repository ist jetzt öffentlich.** Für Text, Übersetzung und Aufnahmen gelten die Bedingungen der Anbieter; sie wurden im README erwähnt,
  aber **nicht im Einzelnen geprüft** (besonders Tanzil-Übersetzung und Weitergabe der Daten). Das sollte vor einer breiteren Verbreitung nachgeholt werden.
- Ein Teil der Pflege: `python3 tools/build_data.py` erzeugt `data/*.json` neu (benötigt Internet; Quellen-Cache in `tools/.cache/`).

## 6. Ideen für nächste Schritte (Vorschläge, nichts davon ist beschlossen)

- Auf dem Handy die offenen Punkte aus Abschnitt 4 prüfen und danach Fehler beheben.
- `tests/` mit den Playwright-Skripten ins Repository und eine kleine GitHub-Action, die sie bei jedem Push ausführt.
- Weitere Übersetzungen (Englisch, Arabisch-Tafsir), Sprache der Oberfläche umschaltbar.
- Mushaf-Seitenansicht (604 Seiten) mit Sprung zu Seite/Juz, Tadschwid-Farben.
- Erinnerung an fällige Karteikarten (Benachrichtigung), Wochen-Statistik.
- Lighthouse-/Barrierefreiheits-Prüfung, Tastaturbedienung der Dialoge.
