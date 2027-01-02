# Koran – Lesen, Hören, Lernen

Eine Web-App (HTML + JavaScript, ohne Build-Schritt) zum Lesen, Anhören und Auswendiglernen des Korans.
Sie läuft im Browser, lässt sich wie eine App aufs Handy oder den Computer installieren und funktioniert
nach dem ersten Laden auch **ohne Internet**.

## Was die App kann

- **Lesen**: alle 114 Suren, auch nach Juz und Seite; arabischer Text (Hafs) in der Schrift *Amiri Quran*,
  deutsche Übersetzung (Bubenheim & Elyas) und Umschrift; Schriftgrößen, Hell/Sepia/Dunkel.
- **Hören**: Rezitation Vers für Vers von über 30 Rezitatoren ([everyayah.com](https://everyayah.com)),
  Wiederholung von Vers und Abschnitt, Geschwindigkeit, Schlaf-Timer, Steuerung über den Sperrbildschirm,
  das gerade gesprochene Wort ist markiert, Basmala vor jeder Sure, automatisch weiter zur nächsten Sure.
- **Leseplan**: den ganzen Koran in einer gewählten Zeit lesen (z. B. 30 Tage = ein Juz am Tag); jeden Tag der eigene
  Abschnitt, Fortschritt, Hinweis bei Vorsprung oder Rückstand, Abhaken für das Lesen im gedruckten Koran.
- **Lernen**
  - *Karteikarten* mit Wiederholungsplan (Leitner-System, Abstände von 1 bis 240 Tagen),
  - *Hifz-Trainer*: Abschnitt mehrfach vorspielen und dabei Wörter nach und nach ausblenden; *selbst aufsagen*:
    eigene Rezitation aufnehmen und mit dem Rezitator vergleichen,
  - *Quiz*: Wort ergänzen, nächster Vers, Übersetzung zuordnen, Sure erkennen, Hörquiz, Verse ordnen, Wörter ordnen
    (per Ziehen); eigene Quizlisten aus Suren, Juz oder Versbereichen; ein angefangenes Quiz läuft nach einem Neustart weiter.
- **Statistik**: wie viel vom Koran gelesen ist (je Sure und Juz), Aktivität der letzten Monate, Karteikarten, Quiz je Fragenart.
- **Suche** auf Arabisch (gewöhnliche oder Koran-Schreibweise, Vokalzeichen egal), Deutsch und in der Umschrift; Sprung mit `2:255`; zuletzt gesuchte Begriffe.
- **Lesezeichen und Notizen**, Sicherung/Wiederherstellung als Datei.
- **Auf allen Geräten** (freiwillig): derselbe Lernstand auf mehreren Geräten, verschlüsselt, mit einem persönlichen Code statt Konto (derselbe wie in den anderen Apps).
- **Teilen**: Link und QR-Code der App (und einzelner Verse) per WhatsApp, Telegram, E-Mail, SMS oder dem Teilen-Menü des Handys;
  ein Vers auch als schön gestaltetes **Bild** (drei Farben).
- **Barrierefreiheit**: ausreichende Kontraste in allen Farbschemata, Bedienung mit Tastatur und Vorleseprogramm.
- **Offline**: Text, Übersetzung, Schrift und App-Code liegen nach dem ersten Besuch auf dem Gerät.
  Audio lässt sich sure-weise auf dem Gerät speichern (*Mehr → Offline-Audio*), als ZIP sichern oder
  aus selbst heruntergeladenen Dateien importieren.

## Ausprobieren

Die App besteht nur aus Dateien. Zum Testen auf dem eigenen Rechner reicht in diesem Ordner:

```bash
python3 -m http.server 8000
```

und dann <http://localhost:8000> im Browser öffnen. (Ein Doppelklick auf `index.html` funktioniert nicht
richtig: Offline-Betrieb und Installation brauchen eine `http://`- oder `https://`-Adresse.)

## Im Internet veröffentlichen (GitHub Pages)

1. Auf GitHub im Repository **Settings → Pages** öffnen.
2. Unter *Build and deployment* bei *Source* **Deploy from a branch** wählen, Branch **main** und Ordner **/ (root)**, speichern.
3. Nach ein bis zwei Minuten steht dort die Adresse, z. B. `https://<benutzername>.github.io/koran-app/`.

Hinweis: GitHub Pages ist bei kostenlosen Konten in der Regel nur für **öffentliche** Repositories verfügbar.
Bevor du das Repository öffentlich machst, lies bitte den Abschnitt „Quellen und Lizenzen“.

## Ein-Datei-Version zum Doppelklicken

`python3 tools/build_single.py` erzeugt `dist/koran-offline.html`: Text, Übersetzung, Schrift, Stil und Code in
einer einzigen Datei (ca. 3 MB), die sich auf dem Computer per Doppelklick öffnen lässt. Die Rezitationen werden
dabei online abgespielt. Installation als App und Audio-Speicher fehlen in dieser Version.

## Auf dem Handy installieren

- **Android (Chrome)**: Seite öffnen → *Mehr* → *Installieren* (oder Browser-Menü → „App installieren“).
- **iPhone/iPad (Safari)**: Teilen-Symbol → „Zum Home-Bildschirm“.
- **Computer (Chrome/Edge)**: Installieren-Symbol in der Adressleiste.

## Aufbau

```
index.html            Einstiegsseite
manifest.webmanifest  App-Beschreibung (Name, Symbole)
sw.js                 Service Worker: legt die App für den Offline-Betrieb in den Cache
css/app.css           Gestaltung (Hell/Sepia/Dunkel, Handy und Desktop)
js/util.js            Hilfsfunktionen, Symbole, Dialoge
js/vendor/qrcode.js   QR-Code-Erzeugung (qrcode-generator, MIT)
js/store.js           Einstellungen, Lesezeichen, Lernstand (localStorage)
js/timing.js          Wortzeiten: gesprochenes Wort markieren, einzelne Wörter vorspielen
js/cloud.js           Lernstand zwischen Geräten zusammenführen
js/data.js            Koran-Daten laden, Suche
js/arabic.js          Wortschatz und Erklärung der arabischen Wörter
js/audio.js           Rezitatoren, Player, Offline-Audio (IndexedDB), ZIP
js/ui.js              wiederverwendbare Oberflächenteile
js/views-core.js      Start, Suren-Liste, Leser
js/views-learn.js     Lernen: Karteikarten, Hifz, Quiz, Lernliste
js/views-known.js     Übersicht „Auswendig gelernt“, „Weiterlernen“
js/views-arabic.js    „Arabisch verstehen“: Lektionen, kurze Suren, Wort für Wort
js/views-misc.js      Suche, Mehr, Lesezeichen, Offline-Audio, Einstellungen, Über
js/views-stats.js     Statistik
js/views-plan.js      Leseplan
js/verse-image.js     Vers als Bild
js/app.js             Navigation, Mini-Player, Installation, Start
tests/run.js          automatische Tests (siehe unten)
data/                 meta.json, ar.json, de.json, tr.json (erzeugt, siehe unten)
fonts/                Amiri Quran (SIL OFL 1.1)
icons/                App-Symbole
tools/                build_data.py (Daten erzeugen), make_icons.js
```

## Daten neu erzeugen

`python3 tools/build_data.py` lädt die Quelltexte (siehe unten) und schreibt `data/*.json` neu.
Die Dateien sind bereits im Repository, das ist nur nötig, wenn sich die Quellen ändern.

## Neue Version veröffentlichen

Nach jeder Änderung an App-Dateien in `sw.js` die Zeile `const VERSION = 'koran-v…'` erhöhen
(und passend dazu `Q.VERSION` in `js/views-misc.js`). Dann erscheint bei den Nutzern
„Neue Version verfügbar“. Neue Dateien außerdem in die Liste `FILES` in `sw.js` eintragen.

## Automatische Tests

```bash
npm install playwright axe-core     # einmalig (axe-core ist für die Prüfung der Barrierefreiheit)
npx playwright install chromium     # einmalig
node tests/run.js                   # alle Tests – oder z. B. node tests/run.js quiz
```

Das Skript startet selbst einen kleinen Webserver und prüft die App im Browser (Handy- und Desktop-Größe).
Auf GitHub laufen dieselben Tests bei jeder Änderung automatisch (Reiter **Actions**; grüner Haken = alles in Ordnung).

## Was getestet wurde – und was nicht

Getestet (automatisiert im Browser, Handy- und Desktop-Größe): alle Ansichten ohne Fehlermeldungen, in Hell und Dunkel;
Barrierefreiheit aller Seiten mit axe-core in allen drei Farbschemata; Leser (Wischen, Lesezeichen, Notizen); Suche;
Karteikarten; alle Quiz-Arten (auch in sehr kleinen Bereichen und ohne mehrdeutige Fragen) und das Fortsetzen nach einem Neustart;
Hifz-Trainer samt Aufnahme (Mikrofon simuliert); Statistik; Leseplan; Vers als Bild; Dialoge mit der Tastatur;
Wiedergabe-Steuerung; Offline-Audio (Speichern, Abspielen aus dem Gerätespeicher, ZIP-Export, Löschen);
Offline-Start der App ohne Netz; Sicherung, Wiederherstellung, Zurücksetzen.

**Nicht getestet** gegen den echten Server: Der Rezitations-Server everyayah.com war in der
Entwicklungsumgebung nicht erreichbar. Das Audio wurde daher mit nachgebauten Antworten geprüft.
Offen sind deshalb:

- Ob der Server das **Speichern der Aufnahmen in der App** erlaubt (Browser-Sicherheitsregel „CORS“).
  Falls nicht, zeigt die App einen Hinweis; Anhören im Stream funktioniert trotzdem, und selbst
  heruntergeladene Dateien lassen sich importieren.
- Ob die **Basmala** (Al-Fatiha 1:1) dort als eigene Aufnahme vor jeder Sure verwendet werden kann –
  die App nimmt das an und lässt sich das in *Einstellungen → Basmala vor jeder Sure* abschalten.

Bitte beides einmal auf dem Handy ausprobieren.

## Quellen und Lizenzen

| Was | Quelle |
| --- | --- |
| Arabischer Text (Hafs) | King-Fahd-Komplex, über [fawazahmed0/quran-api](https://github.com/fawazahmed0/quran-api) |
| Deutsche Übersetzung, Umschrift | Bubenheim & Elyas und Lautschrift von [Tanzil.net](https://tanzil.net) |
| Grundformen, Wurzeln, Wortteile (`data/words.json`) | [Quranic Arabic Corpus](http://corpus.quran.com) von Kais Dukes, GNU GPL, über [mustafa0x/quran-morphology](https://github.com/mustafa0x/quran-morphology); deutsche Bedeutungen (`tools/arabisch/`) mit KI-Hilfe geschrieben, verglichen mit der englischen Wort-für-Wort-Übersetzung von [quran.com](https://quran.com) (npm-Paket [holy-quran-word-by-word-full-data](https://www.npmjs.com/package/@kmaslesa/holy-quran-word-by-word-full-data); der englische Text ist nicht enthalten), noch nicht fachlich geprüft |
| Wortzeiten (`data/zeit/`) | [quran-align](https://github.com/cpfair/quran-align) von Colin Fair und [Quran Word Timings](https://github.com/muslimappuz/quran-word-timings), beide [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), umgerechnet mit `tools/build_timing.py` |
| Rezitationen | [everyayah.com](https://everyayah.com) (werden abgespielt, nicht im Repository gespeichert) |
| QR-Code | [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) von Kazuhiko Arase, MIT-Lizenz (`js/vendor/qrcode.js`) |
| Schrift | [Amiri Quran](https://github.com/aliftype/amiri-quran), SIL Open Font License 1.1 (`fonts/AmiriQuran-OFL.txt`) |

Der **Programmcode** steht unter der MIT-Lizenz (`LICENSE`). Für die **Texte, Übersetzung und Aufnahmen**
gelten die Bedingungen der jeweiligen Anbieter – bitte dort nachlesen, bevor das Repository öffentlich
gemacht oder die App weiterverbreitet wird.

Die App ist eine Lernhilfe. Aussprache und Rezitationsregeln (Tadschwid) lernt man am besten bei einer
qualifizierten Lehrerin oder einem Lehrer.
