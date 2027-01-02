# Koran-App – Projektnotizen und Übergabe für Claude Code

## Gehört zur Konsole
Die App heißt in der Oberfläche **Quran** (App-Namen sind englisch). Sie steht als App `koran` im Katalog der Console.
**Vertrag** (Konsole, `VERTRAG.md`, „Die Konsole und ihre Apps“): Diese App läuft auch allein, wird aber zuerst für die Konsole entworfen und geprüft. Fertig ist sie erst, wenn sie dort läuft.
**Daten ergänzen**: erst `DATEN.md` in der Konsole (`HolgerBuick/baukasten`) lesen.
- `js/konsole.js` ist die ganze Verbindung: Adresse `#s=quran/<Sure>[-<Vers>]`, Meldungen `bereit` und `gewaehlt {id}`, Suche (`window.hbSuche`). Nicht umbenennen, ohne in der Konsole mitzuändern.
- `aussehen.js`, `stand.js`, `menue.js` kommen aus `/baukasten/` (Tests: Ordner `../baukasten`). Hell/dunkel ist gemeinsam; Reiter sind `hb-werk`.
- Welche Verse zu welchen Begriffen gehören, steht in der Konsole (`inhalte/querverweise.json`).
- Der Lernstand geht weiter über „Online speichern“ dieser App, nicht über den Code der Console.

Stand: 2. Januar 2027 · Version 1.56.0 · Branch `main`

## 1. Worum es geht

Holger (Deutsch, **kein Programmierer**) wollte eine schöne Koran-Web-App in HTML und JavaScript mit
Everyayah.com als Grundlage für die gesprochenen Verse: lesen, hören, lernen, auch zum Herunterladen
und offline nutzbar. Danach kamen Teilen (Link, QR-Code), ein ausgebautes Quiz, Karteikarten, Statistik,
Leseplan und mehr dazu.

- Repository (öffentlich): <https://github.com/HolgerBuick/koran-app>
- Live (GitHub Pages, von Holger selbst eingeschaltet): <https://holgerbuick.github.io/koran-app/>
- Die App ist fertig, getestet und veröffentlicht. Jetzt geht es um Weiterentwicklung.

**Zusammenarbeit mit Holger:** Antworten auf Deutsch, ohne Fachjargon. Er will fertige, vollständige Lösungen
statt Bruchstücke und genaue Anweisungen, wo er etwas anklicken oder einfügen muss. Architektur und
Programmierung übernimmst du, und du schlägst sinnvolle nächste Schritte von dir aus vor.

**Veröffentlichen ohne Rückfrage (seine Anweisung: „Tu das, immer ohne zu fragen“):** Jede fertige Änderung
kommt ohne Nachfrage direkt auf `main`: committen und pushen, keine eigenen Zweige, kein Pull Request, auch wenn eine
Sitzung einen Branch vorschlägt. Vor jedem Push `git pull --rebase origin main`, nie Force-Push.
Vorher immer die Tests laufen lassen (Abschnitt 4).

## 2. Technik in Kürze

Statische PWA, **kein Build-Schritt, kein Framework**. Klassische Skripte teilen sich ein globales Objekt `window.Q`.
Navigation per Hash (`#/read/2/255`). Alles Sichtbare ist deutsch.

```
index.html            lädt css/app.css und die Skripte in dieser Reihenfolge:
js/util.js            Q.h (DOM-Helfer), Symbole (Q.icon/iconBtn), Formatierer, bus, toast, sheet (Fokus-Falle, Escape,
                      Option focus), confirm, saveBlob, linkLabels (verbindet <label> mit dem folgenden Feld)
js/vendor/qrcode.js   qrcode-generator (MIT) – nur fürs Teilen
js/store.js           Q.Store: Einstellungen, Lesezeichen, Notizen, Lernstand, gelesene Verse, Leseplan (localStorage "quran-app/v1")
js/cloud.js           Q.Cloud: Lernstand online speichern (Code, Verschlüsselung, Zusammenführen)
js/data.js            Q.Data: Koran-Daten laden, Suche (Falten von Arabisch/Umschrift/Deutsch), Hervorhebung
js/arabic.js          Q.Arabic: Wortschatz, Lektionen, Erklärung einzelner Wörter (data/words.json, erst bei Bedarf geladen)
js/audio.js           Q.RECITERS, Q.Player, Q.Offline (IndexedDB "koran-offline"), ZIP-Export
js/timing.js          Q.Timing: Wortzeiten laden, gesprochenes Wort markieren, einzelnes Wort vorspielen (T.say)
js/ui.js              Q.ui: topbar, seg, Einstellungszeilen, Vers-Menü, Player-Sheet, Teilen (Q.share, ui.shareSheet)
js/views-core.js      Q.Views: home, library, reader (inkl. Lese-Erfassung und Leseplan-Hinweis)
js/views-learn.js     review (Karteikarten abfragen), hifz (mit „Selbst aufsagen“), quiz, learnList (Karteikarten-Bereich), learn (Übersicht)
js/views-known.js     known (Übersicht „Auswendig gelernt“); Q.hifzCard/hifzNext/hifzFirst (Weiterlernen, nächster Abschnitt)
js/views-arabic.js    arabic (Übersicht), arabicLesson, arabicReview, arabicSura; ui.wordSheet(i), Q.arabicCard()
js/views-misc.js      search (mit „Zuletzt gesucht“), more, bookmarks, offline (Download-Verwaltung), settings, about
js/views-stats.js     stats (Statistik); stellt Q.viz bereit (Diagramm-Helfer, auch vom Leseplan genutzt)
js/views-plan.js      Q.Plan (Rechnen) und Views.plan (Leseplan); Q.Plan.homeCard() für die Startseite
js/verse-image.js     ui.verseImage(i): Vers als Bild (Canvas → PNG), drei Farben
js/app.js             Router, Navigation, Mini-Player, Installieren/Update-Ablauf, Tastenkürzel, Start
sw.js                 Service Worker: Cache-first, Liste FILES, Version "koran-vX.Y.Z"
data/                 meta.json, ar.json, de.json, tr.json (6236 Verse, Index 0..6235) – erzeugt mit tools/build_data.py
tools/build_single.py Ein-Datei-Version nach dist/koran-offline.html (dist/ ist in .gitignore)
tests/run.js          automatische Tests (Playwright), siehe Abschnitt 4
.github/workflows/tests.yml  führt die Tests bei jedem Push/PR auf GitHub aus
```

**Routen:** `/`, `/quran[/juz|/page]`, `/read/<sure>[/<vers>]`, `/juz/<n>[/<k>]`, `/page/<n>[/<k>]` (k = k-ter Vers der Seite),
`/learn`, `/learn/review`, `/learn/hifz?s=&from=&to=&go=1`, `/learn/hifz?weiter=1`, `/learn/known`, `/learn/quiz[?auswendig=1]`, `/learn/list`,
`/learn/arabic`, `/learn/arabic/lektion/<n>`, `/learn/arabic/sure/<n>[/lernen]`, `/learn/arabic/wiederholen`, `/stats`, `/plan`,
`/search?q=`, `/more`, `/bookmarks`, `/offline`, `/settings`, `/online`, `/about`.
Jede Ansicht ist eine Funktion `Q.Views.x()` und gibt `{el, title, mounted?, destroy?, noScrollReset?}` zurück.

**Gespeicherter Zustand (`Q.Store.state`)** – alles lokal, kommt mit in die Sicherung:
`settings` (dazu `imgTheme`, `imgDe` fürs Vers-Bild), `bookmarks`, `notes`, `last`, `srs` (Karteikarten), `act` (Aktivität je Tag:
l=Sekunden gehört, v, r, q, c, h), `quiz` (gespielt/Bestwert), `quizKinds` ({Art: [richtig, gesamt]}), `quizModes`, `quizLists`, `quizSel`,
`quizActive`, `quizRun` (angefangenes Quiz), `read` (gelesene Verse als Bit-Liste, base64), `plan` ({start, days, from, bits, done}),
`recent` (zuletzt gesucht), `quizKnown` (bekannte Quiz-Arten), `known` (auswendig gelernte Verse als Bit-Liste), `hifz` (letzter Hifz-Abschnitt samt Stelle),
`words` (Arabisch: {Nummer im Wortschatz: [Stufe, fällig am Tag]}),
`bmGroups` ({Versindex: Farbe 1–5}, 0 = Standard steht nicht drin), `bmNames` (eigene Namen der Farben).
Gelesen: Ein Vers zählt, wenn er im Leser ~1,5 s größtenteils sichtbar war (`S.markRead`, erst ab Version 1.21 erfasst).

**Audio:** Streaming per `<audio>` von `https://everyayah.com/data/<ordner>/<SSS><AAA>.mp3`. Offline-Speicher: `fetch` → Blob in IndexedDB,
Schlüssel `"<ordner>/<globalerVersIndex>"`. Der Player spielt Elemente `{i, bsm?}`; die Basmala ist ein eigenes Element mit der Aufnahme von
Al-Fatiha 1:1 (Index 0). Player-Kontexte (`opts.ctx`): `read`, `hifz`, `hifz-one`, `hifz-cmp` (Vergleich mit eigener Aufnahme), `review`,
`quiz`, `bm`, `votd`. Bei Kontexten, die mit `hifz`, `review`, `quiz` beginnen, wird der Mini-Player ausgeblendet.
Offline-Kopie der App: `sw.js` hat `repair()` (fehlende Dateien aus `FILES` nachladen), ausgelöst per `Q.repairOffline()` (4 s nach dem Start mit Internet und per Knopf „Prüfen“ in den Einstellungen).
Notfall: Findet der Service Worker für eine Seitenanfrage weder Cache noch Netz, liefert er `OFFLINE_PAGE`; ist das Gerät online, meldet diese Seite den Service Worker ab, leert die `koran-*`-Caches und lädt neu (einmal je Sitzung, Merker `sessionStorage['koran-reset']`). Ein neuer Worker überspringt das Warten, wenn keine brauchbare alte Kopie existiert.
Offline-Audio: Speicherort entweder IndexedDB oder eigener Ordner (`showDirectoryPicker`, z. B. SD-Karte) mit Unterordnern je Rezitator (`<Ordner>/<Rezitator-ID>/SSSAAA.mp3`; `scanDir` erkennt auch andere Schreibweise und einen direkt gewählten Rezitator-Ordner; eine Datei zählt schon beim Auflisten als vorhanden, die Größen werden im Hintergrund gelesen; `afterScan()` stellt den Rezitator um, wenn für den gewählten nichts gefunden wurde). Seite Offline-Audio (seit 1.31 bewusst einfach, Holgers Wunsch): oben **eine** Karte (Rezitator, „X von 6236 Versen gespeichert“, Zeile „Speicherort … Ändern“, Knöpfe Juz Amma / Ganzer Koran), darunter die Suren-Liste, alles Seltene (Prüfen, Gespeichert nach Rezitator, ZIP, Import) zusammengeklappt in „Weitere Möglichkeiten“ (`details.more-box`). Speicherort wählen im Fenster `placeSheet()` – auch beim ersten Download (Einstellung `storeAsked`). Nach Neustart fragt der Browser erneut nach der Erlaubnis: `Offline.askAccess()` wird beim Abspielen aufgerufen. `fail()` im Player meldet je Ladeversuch nur einmal (sonst Endlosschleife der Meldung).
Downloads: `runDownloads` überspringt vollständige Suren (Meldung „… ist schon vollständig gespeichert“), Dateien unter 300 Byte gelten als fehlend und werden neu geladen; ein angefangener Download steht in `localStorage['koran-dl-pending']` und wird auf der Seite Offline-Audio mit „Fortsetzen“ angeboten. Größenangaben zeigen nur die noch fehlende Menge.
Seit 1.33 (Holger: „hängt irgendwo, erkennt Dateien nicht“): `fetch` je Aufnahme mit Zeitlimit (`Offline.fetchTimeout`, 45 s, dann neuer Versuch), Speichern mit 30 s Zeitlimit, Speicherfehler beendet den Download (`code 'store'`); „Abbrechen“ beendet nach 5 s zwangsweise (`abortDl`, Lauf-Nummer `DL.run`). `scanDir()` läuft nur einmal gleichzeitig, übernimmt das Ergebnis erst am Ende und blockiert den App-Start nicht mehr (`Offline.scanning`, `whenScanned()`); `Offline.exists(key)` sieht im Ordner direkt nach (Download und Player). Läuft ein Download, werden weitere Suren desselben Rezitators an `DL.queue` angehängt. Seit 1.34 (Holger: „Speichern klappt nicht / dauert so lange“ auf der SD-Karte): Im Ordner-Modus schreibt `put()` zuerst ins IndexedDB-Zwischenlager (Store `stage`, DB-Version 3, Map `staged`) – sofort abspielbar (`get` liest zuerst dort) –, der Kopierer `mover()` schreibt dann einzeln mit Zeitlimit (`Offline.moveTimeout`, 120 s) in den Ordner und löscht danach aus `stage`; nach 3 Fehlern in Folge pausiert er (`Offline.moveError`, Knopf „Nochmal versuchen“ → `retryMove()`). Beim Wechsel auf „Im Browser“ wandern die noch nicht kopierten Verse in den normalen Speicher. Seit 1.35: Der Player sieht im Ordner nur noch nach (`Offline.exists`, max. 1,5 s), wenn weder eingelesen noch kopiert wird; gestreamte Verse (nicht gespeichert) werden über `Offline.cacheLater()` nebenbei geladen und mit Vorrang (`prio`) gespeichert – im Ordner-Modus zuerst ins Zwischenlager, der Kopierer nimmt `prio`-Verse zuerst (höchstens 2 solche Ladevorgänge gleichzeitig, nur online). Seit 1.36 (Holger: „gespeicherte Sure spielt nicht, Löschen geht nicht“): `Offline.del()` nimmt die Verse sofort aus der Anzeige (`sizes`), merkt sie in `gone` (Einlesen, `exists` und Kopierer lassen sie nicht wiederauftauchen) und löscht die Dateien danach mit 4 Arbeitern/20 s Zeitlimit; Rückgabe = Zahl nicht löschbarer Dateien. Der Player verwirft gespeicherte Dateien unter 300 Byte oder bei Abspielfehler (`Offline.forget`) und streamt stattdessen (`storedKey` in `fail()`); `get()` gibt im Ordner immer einen Blob mit Typ audio/* zurück. Die Seite baut während des Downloads nicht mehr ständig neu (sonst gingen Taps ins Leere): obere Karte per Signatur `topSig`, Suren-Zeilen per `rowCache`.
Prüfen: Knopf „Alle gespeicherten Verse prüfen“ (`Offline.check()`) öffnet jede Datei; als beschädigt gelten nur unlesbare, leere (< 300 Byte) oder Webseiten/Text (beginnt mit „<“ oder „{“, `looksLikePage`) – diese werden entfernt, „Beschädigte Verse neu laden“ lädt die betroffenen Suren nach. Beim Download wird eine Webseite (WLAN-Anmeldeseite, `code 'portal'`) nicht gespeichert, der Download stoppt mit Hinweis.
„Nur dieser Vers“: Im Leser hat jeder Vers neben dem Abspiel-Knopf (`.pbtn`) einen zweiten Knopf (`.obtn`), der mit `opts.single` nur diesen Vers spielt;
erneutes Antippen spielt ihn nach dem Ende noch einmal. „Alles abspielen“ ist immer fortlaufend.

**Hifz (seit 1.37):** Play/Pause und Vor/Zurück liegen in einer festen Leiste `.hifz-float` (an `body`, wird beim Verlassen entfernt). Pause nach jedem Vers: Einstellung `hifzGap` ('0','1','2','3','5','8' Sekunden oder 'verse' = Verslänge), an den Player als `opts.gap` (kein Gap bei Basmala, Einzelvers, letztem Durchlauf; `gapT`/`afterGap`/`clearGap()`). `advance()` ignoriert `ended` des kurzen `data:`-Entsperrtons (Verdacht auf „startet bei Vers 2“). Seit 1.37.1: `play()` setzt den stummen Ton nur beim ersten Mal (`unlocked`), sonst `el.pause()` – gegen ein abgebrochenes Stück Stimme beim Antippen. Seit 1.37.2: das `playing`-Ereignis des stummen `data:`-Tons setzt den Zustand nicht mehr auf „spielt“ (sonst stoppte ein zweites Tippen im Quiz `playToggle` mitten im Laden; `playToggle` stoppt nur noch bei echtem Abspielen).

**Weiterlernen (seit 1.40):** Bei jedem Vers merkt sich der Trainer Abschnitt, Vers und Durchgang (`S.setHifz`), `play()` steigt mit `opts.start` und `opts.block` dort wieder ein. `Q.hifzCard(maxDays)` zeigt „weiter“ oder den nächsten Abschnitt (Startseite: 14 Tage). Einstellung `hifzAuto`: je Durchgang eine Stufe mehr verbergen. Eintragen als auswendig macht immer der Nutzer selbst, nie die App.

**Player (seit 1.38):** `load()` hält den alten Vers sofort an; `pause()` während des Ladens bricht das Laden ab (`needLoad`, „Weiter“ lädt dann neu); `retry()` lädt nach Fehlern nur, wenn noch geladen wird. `prefetch()` holt beim Abspielen den nächsten Vers im Voraus (gespeichert: `ahead`, sonst `Offline.cacheLater`). Rezitatorwechsel übernimmt sofort denselben Vers (`settings`-Ereignis). Schlaf-Timer: `P.sleep` = Minuten oder `'surah'`; angehalten wird in `advance()` am Versende. Der Mini-Player wird einmal gebaut und nur noch aktualisiert (`Q.playState` = Symbol + Lade-Ring `.busy`), damit kein Tippen verloren geht. Leser: Fortschrittslinie `.read-prog`.

**Leser „Wie im Buch“ (seit 1.39):** Einstellung `flow`; `buildFlow()` in `V.reader` baut je Medina-Seite einen Rahmen `.flow-page` mit fortlaufendem Text, jeder Vers ist ein `span.fv` in `els[i]` (gleiche Funktionen wie sonst: Gelesen, Mitscrollen, Markierung). Antippen öffnet unten die Karte `.flow-card` (Übersetzung, Knöpfe, Notiz); sie wandert beim Hören mit. Umschalter über dem Text und im Fenster „Darstellung“. Die Zeilen brechen je nach Schriftgröße um, sind also nicht zeilengleich mit dem Druck.
**Router (seit 1.39):** `trackEntry()` merkt die Scrollstelle je Verlaufseintrag (`history.state.k`), „Zurück“ stellt sie wieder her; `Q.rerender()` baut die aktuelle Seite neu auf; offene Fenster schließen beim Seitenwechsel (nicht bei `Q.replace`), auf Android auch per Zurück-Taste (`CloseWatcher`). Nach neuer Version wird beim Zurückkommen in die App höchstens stündlich gesehen. `cacheLater` pausiert nach 3 Fehlern 10 Minuten.

**Wiederholungszeiten (seit 1.55, Holgers Wunsch):** Leitner-Wiederholung für Vers-Karten und Wörter. Standard: feste Abstände `[1,3,7,14,30,60,120]` Tage, danach immer wieder alle 240. Eigener Plan in `state.rhythm` `{steps, cycle}` (`cycle` 0 = Karte ist danach fertig, fällig am Tag 999999); Stufe 0 = neu, 1…n = Abstände, n+1 = danach. „Nicht gewusst“ → Stufe 1. `S.setRhythm` zieht Termine nur vor, nie nach hinten. Fenster `ui.rhythmSheet()`; wird online mit abgeglichen. Die Lern-App (`colab-knowledge-graph`) hat dieselbe Einstellung. Hifz blendet Wörter deterministisch aus.
Quiz-Arten: `cloze` (Wort ergänzen), `end` (Vers weiterführen: Anfang gezeigt, Ende wählen), `next` (nächster Vers), `prev` (Vers davor),
`trans` (Übersetzung → arabischer Vers), `meaning` (arabischer Vers → deutsche Bedeutung), `surah` (Sure erkennen), `order` (Verse ordnen),
`words` (Wörter ordnen), `listen` (Hörquiz). Neue Arten werden bei gespeicherter Auswahl einmal automatisch eingeschaltet (`quizKnown` merkt,
welche Arten es schon gab – Tests, die `quizModes` setzen, müssen `quizKnown` mitgeben). Im Ergebnis: „Falsche nochmal üben“ (`play(uniq)`). Fragen werden so gewählt, dass sie eindeutig sind (gleich lautende Verse werden vermieden);
in sehr kleinen Bereichen fällt eine Frageart auf „Übersetzung“ zurück.

**Auswendiges prüfen (seit 1.41):** `testKnown()` im Quiz spielt nur mit `S.knownList()`; `quizRun.known` merkt das über Neustarts. Fehler gehen sofort über `S.recall()` in die Karteikarten (neu oder heute fällig). Quizlisten kennen dafür den Bereich `{t:'k'}`. Ein angefangenes Quiz hat auch hier Vorrang.
**Aussehen (seit 1.41):** Startseite mit Datum samt islamischem Datum (`dateLine()`, berechnet über `Intl`, Umm-al-Qura), Sternmuster in `.hero`/`.surah-banner`, Trennlinien in Listen per `::after`.

**Lesezeichen (seit 1.42):** sechs feste Farben (`--bm0`…`--bm5`, Namen `Q.BM_NAMES`, umbenennbar). Antippen setzt sofort (`ui.bmTap`, Meldung mit „Farbe wählen“), Entfernen mit „Rückgängig“ (`S.dropBookmark` liefert die Umkehrung); Farbe über `ui.bmSheet(i)`.
**Vers des Tages (seit 1.42):** ausgesuchte Liste `VOTD` in `views-core.js` (116 Verse, die für sich allein verständlich sind); die Schrittweite 47 muss teilerfremd zur Länge bleiben.

**Arabisch verstehen (seit 1.43, Holgers Wunsch „Koran-Arabisch lernen, um zu verstehen“):** `tools/build_words.py` erzeugt `data/words.json` aus dem Quranic Arabic Corpus und `tools/arabisch/woerter.tsv` (Bedeutungen, eigene Arbeit). **Die Zeilennummer in der TSV ist die gespeicherte Nummer des Worts: nie umsortieren oder löschen, neue Wörter nur vor den `=`-Zeilen anhängen.** Gruppe `h` = häufig (30 Lektionen, nach Häufigkeit sortiert), `s` = nur für die kurzen Suren. Spalte 7 = deutsche Formen; daraus bildet `verb()` in `js/arabic.js` „wir versorgten sie“. Das Bauskript bricht ab, wenn in den angebotenen Suren (`SURAS`) eine Bedeutung fehlt. Die Suren-Seite zeigt sofort alles Wort für Wort, neue Wörter lernt man zu je 8. Eine Fachperson hat die Bedeutungen noch nicht geprüft.
Seit 1.44 hat jedes Wort eine Bedeutung, verglichen mit der englischen Wort-für-Wort-Übersetzung von quran.com (npm `@kmaslesa/holy-quran-word-by-word-full-data`, nur zum Nachschlagen, nicht im Repository). Gruppe `m` = Aufbau (Lektionen 32–61, stehen immer hinter `h`, damit die ersten 31 Lektionen gleich bleiben). `tools/arabisch/weitere.tsv` = kurze Bedeutungen für alle Wörter ohne Lektion (Reihenfolge egal; wer ein Wort in `woerter.tsv` aufnimmt, löscht es dort). `stellen.tsv` = Wörter mit mehreren Bedeutungen, Stelle für Stelle (z. B. عين „Quelle“ statt „Auge“). `beugen.py` bildet die deutschen Zeitwort-Formen aus der Grundform, `umschrift.py` die Umschrift. Verwechselte Personen in der Quelle berichtigt `FIX` in `build_words.py`.

**Wörter hören (seit 1.46, Holger: „baue das mit quran-align ein“):** `tools/build_timing.py` erzeugt `data/zeit/<Rezitator>.bin` (je gut 250 KB, erst bei Bedarf geladen, im Service-Worker-Speicher `zeiten-koran-1`, der neue Versionen überlebt; bei geänderten Dateien `TIMES` in `sw.js` hochzählen). Alafasy aus quran-align, alle anderen aus Quran Word Timings (beide CC BY 4.0, Nennung in „Über die App“ muss bleiben). Ohne Zeiten: Ibrahim Al-Akhdar, Ayman Suwaid und einzelne Suren (Quelle nutzte dort andere Aufnahmen) – dann keine Markierung, einzelne Wörter spricht Alafasy. Markiert wird per CSS Custom Highlight (`::highlight(wort)`, ohne Umbau des Texts; ältere Browser zeigen einfach nichts) und an den Kacheln mit `.now`. `T.say` spielt stumm bis zur Stelle, falls der Server kein Springen erlaubt. Einstellungen `wordMark`, `wordTap`. `grasp()` in `views-arabic.js` rechnet aus, wie viel man von einer Sure versteht; vorgeschlagen wird die mit den wenigsten fehlenden Wörtern.

Seit 1.47: Markierung auch im Hifz-Trainer (`#h<i> .w`), „Ganze Sure hören“ auf der Suren-Seite, Fragen nach Gehör (`t: 'ohr'`, ohne Ton oder bei abgeschaltetem `wordTap` stattdessen Lesefrage), Übersicht zusammengeklappt, Statistik `wordsCard()`.

Seit 1.48: ganz Juz Amma (78–114) dabei. `SURAS` steht in der vorgeschlagenen Reihenfolge, nicht nach Nummer. In `stellen.tsv` heißt „=“ am Anfang: fester Text statt gebeugtem Zeitwort („=verflucht sei“).

**Suche (seit 1.49):** `data/suche-ar.json` = Arabisch in gewöhnlicher Schreibweise (aus `ara-quransimple`, erzeugt `build_data.py`), Wort für Wort passend zum angezeigten Text; erst bei arabischer Eingabe geladen (`D.loadSimple`), durchsucht wird beides. `D.highlightAr` markiert ganze Wörter. `ß` wird wie `ss` behandelt, Surennamen über `D.nameMatch`.
**Lange Suren (seit 1.50):** `.verses > .verse` hat `content-visibility: auto` (nur hinter `@supports (overflow-anchor: auto)`, also nicht in Safari). Höhen sind dadurch erst geschätzt: Zum Springen immer `Q.settle()` benutzen (rückt ein paar Bilder lang nach), „Zurück“ merkt sich zusätzlich zur Pixelzahl den obersten Vers.
**Weiter in der Sure (seit 1.51):** `/read/<sure>` ohne Vers zeigt `.resume-bar`, wenn `S.places` in dieser Sure eine Stelle ab Vers 4 hat; solange man oben bleibt, wird sie nicht überschrieben.
**Erinnerung (seit 1.50):** Leseplan → „Täglich erinnern“ (`P.reminder`, `P.ics`): Google-Kalender-Link oder `.ics`-Datei. Auf echten Handys noch nicht geprüft.

**Gleiche Adresse (seit 1.52):** Ein Link auf die aktuelle Adresse löst im Browser nichts aus. `app.js` fängt solche Klicks auf `a[href^="#/"]` ab und baut die Seite neu auf; aus Code `Q.open(pfad)` statt `Q.go` benutzen, wenn man schon dort sein kann.

**Quiz-Rückmeldung (seit 1.53, Holgers Wunsch: nicht scrollen müssen):** `.q-done` klebt nach jeder Antwort per `position: sticky` am unteren Rand (Ergebnis, Anhören, „Weiter“); richtig = grün (`--ok`, `.notice.good`), falsch = rot, nie gelb. App-Symbol: Koran auf dem Buchständer, erzeugt mit `node tools/make_icons.js` (die zwei verdrehten Quadrate wollte Holger dafür nicht).

**Wörterlernen (seit 1.54, Holgers Wunsch):** „Weiter“ klebt unten (`.ar-next` bei neuen Wörtern, `.q-done` nach einer Antwort). Am Ende einer Lektion steht das App-Symbol (`.done-icon`).

**Zwei Fenster (seit 1.49):** `takeOver()` in `store.js` übernimmt den Stand des anderen Fensters (`storage`-Ereignis und vor jedem Speichern) und führt eigene, ungespeicherte Änderungen mit `C.merge` zusammen. Geladenes und Eingespieltes läuft durch `clean()`; ein unlesbarer Stand bleibt als `quran-app/v1.defekt` liegen. `places` = zuletzt gelesene Stellen (nur auf dem Gerät).

**Online speichern (seit 1.45, Holgers Wunsch „auf Hetzner Server wie bei der Study-App“):** nutzt den vorhandenen Speicherdienst der Study-App (`https://insel.tsoo.de/api/lernstand`, Code `learning-app/server/lernstand.mjs` im Repository `colab-knowledge-graph`, eingerichtet mit dessen `install.sh`); am Server war nichts zu ändern. Freiwillig, 16-stelliger Code statt Konto, AES-GCM auf dem Gerät, eigene Kennung (`koran-id:`/`koran-key:`), daher getrennt von der Study-App. `C.pack()` macht aus dem Lernstand einzelne Einträge, `C.merge(l, r, b)` führt sie mit dem letzten gemeinsamen Stand `state.cloud.base` zusammen (steht bewusst im selben Speicher-Eintrag wie der Lernstand). Neue Felder in `Q.Store.state`, die mitwandern sollen, in `pack`, `unpack` und `OWN` eintragen. Nicht abgeglichen: Einstellungen, angefangenes Quiz, Suchverlauf. Zurücksetzen trennt die Verbindung; der Code steht nie in der Sicherungsdatei. Am echten Server und auf echten Handys noch nicht geprüft.

**Leseplan:** 604 Seiten (ab Seite `from`) gleichmäßig auf `days` Tage verteilt, Tag k = Seiten `from+floor(n·(k-1)/d)` bis `from+floor(n·k/d)-1`.
Eine Seite gilt als geschafft, wenn alle ihre Verse seit Planstart gelesen wurden (eigene Bit-Liste `plan.bits`). Abhaken (`S.markRange`) ist
mit Rückgängig möglich.

## 3. Regeln beim Weiterarbeiten

- **Jede Änderung an App-Dateien:** in `sw.js` `VERSION` erhöhen **und** `Q.VERSION` in `js/views-misc.js`. Neue Dateien in `FILES` in `sw.js`
  und als `<script>` in `index.html` eintragen, sonst fehlen sie offline (und `cache.addAll` bricht ab, wenn eine Datei nicht existiert).
- Vor jeder Veröffentlichung `node tests/run.js` – alle Tests müssen grün sein. Neue Funktionen bekommen einen eigenen Test.
- Neue Funktionen in einem Satz unter „Was ist neu“ auf der Seite *Über die App* eintragen (`V.about` in `js/views-misc.js`, neueste oben, ältere
  Einträge nach etwa fünf Versionen entfernen).
- Nach Änderungen die Ein-Datei-Version neu bauen, falls Holger sie braucht (`python3 tools/build_single.py`); das Skript liest die Skripte aus `index.html`.
- Neue Texte auf Deutsch, kurz und ohne Fachwörter.
- Farben: Graue Nebentexte (`--muted`) und Knöpfe müssen den Kontrast 4,5 : 1 einhalten – der axe-Test prüft das in allen drei Farbschemata.
- Stolperstellen: `Q.replace('/x')` auf dieselbe Adresse löst keine Neuzeichnung aus (stattdessen `hashchange` auslösen, siehe `rerender` in `views-misc.js`).
  `Q.h(tag, attrs, …kinder)` lässt `null`/`false` als Kind weg, `0` bleibt erhalten; natives `append/replaceChildren` schreibt `null` dagegen als Text.
- Wenn die Aufnahmen-Ordner/Rezitatoren erweitert werden: Ordnernamen stammen aus der Liste von Everyayah (`Q.RECITERS` in `js/audio.js`).

**Wünsche von Holger, die weiter gelten (aus früheren Rückmeldungen):**
- Keine unnötigen Zwischenschritte/Zwischenfenster. Aus dem Quiz in den Leser und zurück geht über die normalen Zurück-Knöpfe; ein
  angefangenes Quiz läuft immer weiter (auch nach Neustart), Neubeginn nur über „Quiz beenden / neu beginnen“.
- Keine „Tage in Folge“-Anzeige (wurde auf seinen Wunsch entfernt); stattdessen gibt es die ausführliche Statistik.
- Sortieren (Verse/Wörter ordnen) per **Ziehen** (ohne Griff-Symbol): Elemente gleiten statt zu springen; verschoben wird erst beim Loslassen.
  Zwei unabhängige Striche: der Strich beim Ziehen zeigt die Zielstelle; der schwächer gefärbte Ablegestrich markiert, wo zuletzt ein Wort
  abgelegt wurde (nur nach echtem Verschieben, bleibt beim nächsten Ziehen sichtbar und exakt an seiner Stelle). Auf ein anderes Wort ziehen
  tauscht beide (sichtbar markiert); bei „Verse ordnen“ ebenso: genau auf die Mitte eines Verses ziehen tauscht, an den Rand ziehen schiebt ein. Bei „Verse ordnen“ steht das Kopfhörer-Symbol am Ende des letzten Wortes. Ist alles richtig, scrollt der
  ganze Bildschirm normal mit dem Finger. Einzelheiten im Code (`views-learn.js`, Sortier-Fragen).
- Bei den Sortier-Fragen lässt sich die Übersetzung je Frage einblenden; wer ohne sie löst, bekommt einen Bonuspunkt.

## 4. Tests

`node tests/run.js` (oder `node tests/run.js leseplan` für einzelne Tests; schneller in drei Teilen gleichzeitig: `TEIL=1/3`, `2/3`, `3/3` davorsetzen). Das Skript startet einen eigenen kleinen Webserver, öffnet die App mit
Playwright/Chromium (Handy- und Desktop-Größe), ersetzt everyayah.com durch eine stille WAV-Datei und simuliert das Mikrofon. Geprüft werden u. a.:
alle Seiten (hell und dunkel, keine Fehler, kein „undefined/NaN“, nichts steht seitlich über), Leser (Wischen, Lesezeichen, Notiz), Player,
Suche (mit Verlauf), Karteikarten, jede Quiz-Art, sehr kleine Bereiche, eindeutige Fragen, Quiz-Fortsetzung nach Neustart, Hifz (auch Aufnahme),
Dialoge (Tab/Escape), Statistik, Leseplan, Vers als Bild, Offline-Audio (Speichern, Abspielen, ZIP, Löschen), Sicherung, Offline-Start,
**Barrierefreiheit mit axe-core** (alle Seiten × 3 Farbschemata;
lokal nur, wenn `npm install axe-core` gemacht wurde – `node_modules/` ist in `.gitignore`).
Auf GitHub laufen die Tests bei jedem Push/PR (Reiter „Actions“).

**Offen, weil Everyayah in der Cloud-Umgebung nicht erreichbar war (bitte am echten Gerät prüfen):**

1. Erlaubt der Server das Speichern per `fetch` (CORS)? Wenn nicht, zeigt die App einen Hinweis; Streaming geht trotzdem, Import eigener Dateien ebenfalls.
2. Ob die Basmala als Aufnahme von 1:1 vor jeder Sure passt (Einstellung „Basmala vor jeder Sure“ lässt sich abschalten).
3. Die Größenangaben im Offline-Bereich sind eine grobe Schätzung (0,25 s je Buchstabe + 1 s je Vers × Bitrate) und noch nicht gegen echte Dateien geprüft.
4. Die Rezitatoren-Ordnernamen stammen aus der Everyayah-Liste, einzelne Ordner wurden nicht live abgerufen.
5. Neu: „Vers als Bild → Teilen“ (Dateien teilen) und „Selbst aufsagen“ (Mikrofon) wurden nur im Test-Browser geprüft – bitte auf Android und iPhone ausprobieren.

## 5. Daten und Lizenz

- Arabisch (Hafs): King-Fahd-Komplex über fawazahmed0/quran-api; Deutsch (Bubenheim & Elyas) und Umschrift von Tanzil.net;
  Schrift Amiri Quran (SIL OFL 1.1, im Repository); QR-Code: qrcode-generator (MIT). Programmcode: MIT.
- Wortanalyse (`data/words.json`): Quranic Arabic Corpus, Kais Dukes, <http://corpus.quran.com>, GNU GPL – Quelle und Link müssen in der App genannt bleiben (steht in „Über die App“).
- Wortzeiten (`data/zeit/`): quran-align (Colin Fair) und Quran Word Timings (muslimappuz), beide CC BY 4.0, umgerechnet.
- **Das Repository ist öffentlich.** Für Text, Übersetzung und Aufnahmen gelten die Bedingungen der Anbieter; sie wurden im README erwähnt,
  aber **nicht im Einzelnen geprüft** (besonders Tanzil-Übersetzung und Weitergabe der Daten). Das sollte vor einer breiteren Verbreitung nachgeholt werden.
  Das Vers-Bild nennt Quelle und Übersetzung (Bubenheim & Elyas) unten im Bild.
- Ein Teil der Pflege: `python3 tools/build_data.py` erzeugt `data/*.json` neu (benötigt Internet; Quellen-Cache in `tools/.cache/`).

## 6. Ideen für nächste Schritte (Vorschläge, nichts davon ist beschlossen)

- Auf dem Handy die offenen Punkte aus Abschnitt 4 prüfen und danach Fehler beheben.
- Weitere Übersetzungen (Englisch, Arabisch-Tafsir), Sprache der Oberfläche umschaltbar.
- „Arabisch verstehen“: weitere Suren (z. B. Juz 29, Ya-Sin, Al-Mulk), kleine Grammatik-Lektionen, Bedeutungen fachlich prüfen lassen.
- Tadschwid-Farben in der Ansicht „Wie im Buch“ (bräuchte geprüfte Daten).
- Erinnerung an fällige Karteikarten oder den Leseplan (Benachrichtigung; im Web nur eingeschränkt möglich).
