#!/usr/bin/env python3
"""Erzeugt data/zeit/<Rezitator>.bin: wann in der Aufnahme eines Verses welches Wort gesprochen wird.

Quellen (beide CC BY 4.0, müssen in der App genannt bleiben):
  quran-align, Colin Fair, https://github.com/cpfair/quran-align        -> Alafasy
  Quran Word Timings, https://github.com/muslimappuz/quran-word-timings -> alle anderen; bei Alafasy die Verse mit wiederholten Wörtern

Aufruf:  python3 tools/build_timing.py <Ordner quran-word-timings> <Alafasy_128kbps.json von quran-align>

Aufbau je Vers: Anzahl, dann je Wort: Sprung zur erwarteten Wortnummer, Abstand zum Ende davor, Dauer.
Alles in Hundertstelsekunden als Zahlen wechselnder Länge (7 Bit je Byte); gelesen wird das in js/timing.js."""
import gzip, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QWT, ALIGN = Path(sys.argv[1]), Path(sys.argv[2])
ar = json.loads((ROOT / "data/ar.json").read_text(encoding="utf-8"))
meta = json.loads((ROOT / "data/meta.json").read_text(encoding="utf-8"))["s"]
simple = json.loads((QWT / "text/quran-simple-tanzil.json").read_text(encoding="utf-8"))
ids = re.findall(r"\{ id: '([^']+)'", (ROOT / "js/audio.js").read_text(encoding="utf-8"))
n_words = [len(t.split()) for t in ar]
keys = [(s[0], a) for s in meta for a in range(1, s[4] + 1)]

# Die Quelle schreibt einige Wörter getrennt (يَا أَيُّهَا), der Text der App zusammen: Nummern umrechnen
BY_HAND = {(15, 7): [0, 0], (20, 94): [0, 1, 1, 1], (27, 20): [0, 1, 2, 3, 3], (36, 22): [0, 0], (72, 16): [0, 0]}
bare = lambda w: re.sub("[^\u0621-\u064a]", "", w)
maps = []
for (s, a), n in zip(keys, n_words):
    x = [w for w in simple[s - 1][a - 1].split() if re.search("[\u0621-\u064a]", w)]
    m = list(BY_HAND.get((s, a), [])); q = m[-1] + 1 if m else 0
    for k in range(len(m), len(x)):
        m.append(q)
        if not (len(x) - k > n - q and bare(x[k]) in ("يا", "ويا", "ها")): q += 1
    assert q == n, (s, a, q, n)
    maps.append(m)

def zz(v): return v * 2 if v >= 0 else -v * 2 - 1
def varint(out, v):
    while v > 127: out.append(v & 127 | 128); v >>= 7
    out.append(v)

align = {(e["surah"], e["ayah"]): e["segments"] for e in json.loads(ALIGN.read_text())}
OUT = ROOT / "data/zeit"; OUT.mkdir(exist_ok=True)
for rec in ids:
    src = QWT / f"data/{rec}.json.gz"
    if not src.exists(): print("keine Zeiten:", rec); continue
    t = json.loads(gzip.open(src).read())
    # Suren, deren Zeiten aus einer anderen Aufnahme stammen, passen nicht sicher zu unseren Dateien
    skip = {int(s) for k in ("~s", "~u") for s in t.get(k, {})}
    out, words = bytearray(), 0
    for i, key in enumerate(keys):
        raw = [] if key[0] in skip else t.get(f"{key[0]}:{key[1]}", [])
        seg = []
        for k in range(0, len(raw), 4):
            for w in range(raw[k], raw[k + 1]):
                w = maps[i][w]
                if seg and seg[-1][0] == w: seg[-1][2] = max(seg[-1][2], raw[k + 3])
                else: seg.append([w, raw[k + 2], raw[k + 3]])
        repeats = any(y[0] <= x[0] for x, y in zip(seg, seg[1:]))
        if rec == "Alafasy_128kbps" and not repeats:
            other = [[w, b, e] for p, q, b, e in align[key] for w in range(p, q)]
            if {w for w, *_ in other} == set(range(n_words[i])): seg = other   # 13:1 und einige andere zählt die Quelle anders
        assert all(0 <= w < n_words[i] for w, *_ in seg), key
        varint(out, len(seg)); pw, pe = -1, 0
        for w, b, e in seg:
            b, e = round(b / 10), max(round(e / 10), round(b / 10) + 1)
            varint(out, zz(w - pw - 1)); varint(out, zz(b - pe)); varint(out, e - b); pw, pe = w, e
        words += len({w for w, *_ in seg})
    (OUT / f"{rec}.bin").write_bytes(out)
    print(f"{rec}: {len(out) // 1024} KB, {100 * words / sum(n_words):.1f} % der Wörter" + (f", ohne Sure {sorted(skip)}" if skip else ""))
