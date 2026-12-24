#!/usr/bin/env python3
"""
Erzeugt data/words.json für „Arabisch verstehen“: zu jedem Wort im Koran Grundform, Wurzel und Bestandteile.

Quelle: Quranic Arabic Corpus (Kais Dukes, http://corpus.quran.com, GNU GPL) in der Fassung
        https://github.com/mustafa0x/quran-morphology
Bedeutungen: tools/arabisch/woerter.tsv (Wortschatz der Lektionen) und tools/arabisch/weitere.tsv (alle übrigen), eigene Arbeit

Aufruf:  python3 tools/build_words.py      (benötigt beim ersten Mal Internet)

Aufbau: v  = Wortschatz [Arabisch, Umschrift, Bedeutung, Gruppe, Formen?]; die Nummer (= Zeile) wird gespeichert, also nie umsortieren
        l  = Grundformen [Grundform, Wurzel, Anzahl, Nummer im Wortschatz oder -1, 1 = Eigenname, Bedeutung?, Formen?]
        p  = Bestandteile "Vorsilben|Kern|Nachsilbe"
        c  = Paare [Nummer in l, Nummer in p]
        w  = je Vers eine Zeichenkette, je Wort 3 Zeichen (Nummer in c, Basis 36; "zzz" = unbekannt)
"""
import collections, difflib, json, re, sys, unicodedata, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools" / "arabisch")); sys.dont_write_bytecode = True
from beugen import forms
from umschrift import voll
SRC = ROOT / "tools" / ".cache" / "quran-morphology.txt"
URL = "https://raw.githubusercontent.com/mustafa0x/quran-morphology/master/quran-morphology.txt"
if not SRC.exists():
    SRC.parent.mkdir(parents=True, exist_ok=True)
    SRC.write_bytes(urllib.request.urlopen(URL).read())
ar = json.loads((ROOT / "data/ar.json").read_text(encoding="utf-8"))
meta = json.loads((ROOT / "data/meta.json").read_text(encoding="utf-8"))
start = [x[6] for x in meta["s"]]

seg = collections.defaultdict(lambda: collections.defaultdict(list))
for line in SRC.read_text(encoding="utf-8").splitlines():
    p = line.split("\t")
    if len(p) < 4: continue
    s, a, k, _ = map(int, p[0].split(":"))
    t = p[3].split("|")
    seg[start[s - 1] + a - 1][k].append((p[1], p[2], set(t), {x.split(":")[0]: x.split(":", 1)[1] for x in t if ":" in x}))

PERS = re.compile(r"^[123][MF]?[SDP]$")
person = lambda s: next((x for x in s[2] if PERS.match(x)), "")
strip = lambda t: "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) == "Lo" and c not in "ٱآأإاىيءئؤو")

def prefix(s):
    t, lem = s[2], s[3].get("LEM", "")
    if "DET" in t: return "D"
    if "ATT" in t: return ""
    if lem == "و": return "S" if "P" in t else "w"
    if lem == "ف": return "f"
    if lem == "ب": return "b"
    if lem == "ت": return "S"
    if lem == "ك": return "k"
    if lem == "س": return "s"
    if lem == "أ": return "q"
    if lem == "ي": return "y"
    if lem == "ل": return "L" if "EMPH" in t else "m" if "PRP" in t else "M" if "IMPV" in t else "l"
    raise SystemExit(("Unbekannte Vorsilbe", s))

def analyse(ss):
    """-> (Grundform, Art, Wurzel, Muster)"""
    pre = [s for s in ss if "PREF" in s[2]]
    suf = [s for s in ss if "SUFF" in s[2] and "PRON" in s[2]]
    core = [s for s in ss if "PREF" not in s[2] and "SUFF" not in s[2]]
    x = next((s for s in core if "LEM" in s[3]), core[0] if core else None)
    if x and "LEM" not in x[3] and "PRON" in x[2]:                         # بِهِ, لَهُم  oder  هُوَ
        hs = [s for s in pre if s[3].get("LEM") in ("ب", "ل", "ك") and "EMPH" not in s[2] and "P" in s[2]]
        if hs: return "@" + hs[-1][3]["LEM"], "X", "", "".join(prefix(s) for s in pre if s is not hs[-1]) + "||" + person(x)
        return "@" + person(x), "X", "", "".join(map(prefix, pre)) + "||"
    if not x:
        hs = [s for s in pre if "LEM" in s[3]]; x = hs[-1]; pre = [s for s in pre if s is not x]
    t, kind, info = x[2], x[1], ""
    if kind == "V":
        info = "v" + ("P" if "PERF" in t else "M" if "IMPV" in t else "I") + person(x) + ("x" if "PASS" in t else "")
        # Endung, die nur die handelnde Person wiederholt („wir“ in خَلَقْنَا), ist kein eigenes Fürwort
        same = lambda s: person(s)[:1] == person(x)[:1] and person(s)[-1:] == person(x)[-1:]
        if suf and same(suf[0]) and not suf[0][0].startswith(("ه", "ك", "نِ")): suf = suf[1:]
    elif kind == "N":
        info = "n" + ("p" if t & {"MP", "FP", "P"} else "d" if t & {"MD", "FD", "D"} else "")
        if "ADDR" in t or any("ADDR" in s[2] for s in ss): info = "j"        # jener
    else: info = "a"
    lem, end = x[3].get("LEM", "?"), person(suf[0]) if suf else ""
    if lem == "إِيّا": end = person(x)
    two = next((s[3].get("LEM") for s in core if s is not x and "LEM" in s[3]), "")   # zusammengezogen: مِمَّا = مِنْ + مَا
    if not end and two in ("ما", "لا", "مَن"):
        if two == "ما" and lem in ("إِنّ", "أَنّ"): lem = "@إنما"; kind = "X"
        else: end = "+" + two
    return lem, kind + ("*" if "PN" in t else ""), x[3].get("ROOT", ""), "".join(map(prefix, pre)) + "|" + info + "|" + end

voc, vkey, alias = [], {}, {}
for line in (ROOT / "tools/arabisch/woerter.tsv").read_text(encoding="utf-8").splitlines():
    if not line or line[0] == "#": continue
    p = line.split("\t")
    if p[0] == "=": alias[(p[1], p[2])] = (p[3], p[4]); continue
    vkey[(p[0], p[1])] = len(voc); voc.append([p[3], p[4], p[5], p[2]] + p[6:7])

def gloss(kind, g):
    de, _, many = g.partition("+"); f = forms(g) if kind == "V" else many
    return [de.replace("|", "").lstrip("~=")] + ([f] if f else [])
more = {}                                                                   # kurze Bedeutung für alles, was nicht in den Lektionen steht
for line in (ROOT / "tools/arabisch/weitere.tsv").read_text(encoding="utf-8").splitlines():
    if not line or line[0] == "#": continue
    lem, kind, g = line.split("\t")
    assert (lem, kind) not in vkey and (lem, kind) not in more, line
    more[(lem, kind)] = gloss(kind, g)

# einzelne Stellen, an denen die Quelle irrt oder das Wort dort etwas anderes bedeutet
at = lambda s, a, k: (start[s - 1] + a - 1, k)
FIX = {at(106, 4, 5): lambda key, pat: (("@آمن2", "X"), pat),                # „gewährt ihnen Sicherheit“
       at(7, 23, 9): lambda key, pat: (key, pat.replace("3FS", "2MS"))}
def person_fix(old, new):
    def f(key, pat): assert old in pat, (key, pat); return key, pat.replace(old, new)
    return f
for x in [(9, 40, 20), (25, 45, 2), (28, 76, 24), (9, 84, 2), (33, 37, 20)]: FIX[at(*x)] = person_fix("3FS", "2MS")     # „du“ statt „sie“
for x in [(3, 122, 6), (35, 41, 7)]: FIX[at(*x)] = person_fix("I2D", "I3FD")                                           # „sie beide“ statt „ihr beide“
for x in [(2, 167, 11), (7, 38, 21), (48, 25, 34)]: FIX[at(*x)] = person_fix("vM2MP", "vP3MP")                         # kein Befehl
FIX[at(79, 32, 2)] = person_fix("I1S", "P3MS"); FIX[at(80, 10, 3)] = person_fix("P3MS", "I2MS")
FIX[at(69, 25, 9)] = person_fix("3FS", "1S")
# Wörter mit mehreren Bedeutungen: Schlüssel bekommt an diesen Stellen eine Nummer als dritten Teil
other = {}
for n, line in enumerate((ROOT / "tools/arabisch/stellen.tsv").read_text(encoding="utf-8").splitlines()):
    if not line or line[0] == "#": continue
    lem, kind, g, places = line.split("\t"); more[(lem, kind, n)] = gloss(kind, g)
    for x in places.split(): s, a, k = map(int, x.split(":")); other[at(s, a, k)] = (lem, kind, n)

res, count, roots = {}, collections.Counter(), {}
for i in range(6236):
    res[i] = []
    for k in sorted(seg[i]):
        lem, kind, root, pat = analyse(seg[i][k])
        key = alias.get((lem, kind), (lem, kind))
        if (i, k) in FIX: key, pat = FIX[(i, k)](key, pat)
        if (i, k) in other:
            assert key == other[(i, k)][:2], (key, other[(i, k)]); key = other[(i, k)]
        count[key] += 1; roots.setdefault(key, root)
        res[i].append((key, pat))
base = {k[:2] for k in count}; missing = [k for k in vkey if k not in base] + [k for k in more if k not in count and k not in base]
assert not missing, missing
# Diese Stellen sollen vollständig erklärt sein („Suren verstehen“)
for s, a, b in [(1, 1, 7), (2, 255, 255), *((n, 1, meta["s"][n - 1][4]) for n in range(78, 115))]:
    for i in range(start[s - 1] + a - 1, start[s - 1] + b):
        for key, _ in res[i]: assert key[:2] in vkey, ("Bedeutung fehlt", s, i - start[s - 1] + 1, key)
lem_ids = {k: n for n, (k, _) in enumerate(count.most_common())}
pats = {p: n for n, (p, _) in enumerate(collections.Counter(p for r in res.values() for _, p in r).most_common())}
combo = {c: n for n, (c, _) in enumerate(collections.Counter((lem_ids[k], pats[p]) for r in res.values() for k, p in r).most_common())}

def b36(n):
    d = "0123456789abcdefghijklmnopqrstuvwxyz"; return d[n // 1296] + d[n // 36 % 36] + d[n % 36]
words, unknown = [], 0
for i in range(6236):
    codes = [b36(combo[(lem_ids[k], pats[p])]) for k, p in res[i]]
    toks = ar[i].split()
    if len(toks) != len(codes):                                             # 7 Verse sind anders getrennt
        A = [strip(t) for t in toks]; B = [strip("".join(s[0] for s in seg[i][k])) for k in sorted(seg[i])]
        out = ["zzz"] * len(toks)
        for m in difflib.SequenceMatcher(None, A, B, False).get_matching_blocks():
            for d in range(m.size): out[m.a + d] = codes[m.b + d]
        codes = out; unknown += out.count("zzz")
    words.append("".join(codes))

data = {"src": "Quranic Arabic Corpus, Kais Dukes, http://corpus.quran.com (GNU GPL)", "v": voc,
        "l": [[voll(k[0]) if k in more else k[0], roots[k], n, vkey.get(k[:2], -1)] + ([int("*" in k[1])] + more[k] if k in more else [1] if "*" in k[1] else []) for k, n in count.most_common()],
        "p": list(pats), "c": [list(c) for c in combo], "w": words}
OUT = ROOT / "data/words.json"
OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
tot = sum(count.values()); h, m = (sum(c for k, c in count.items() if k[:2] in vkey and voc[vkey[k[:2]]][3] in x) for x in ("h", "hm")); al = sum(c for k, c in count.items() if k[:2] in vkey or k in more)
print("ohne Bedeutung:", [k for k in count if k[:2] not in vkey and k not in more][:20])
print(f"{len(voc)} Wörter, häufige: {100*h/tot:.1f} %, mit den Aufbau-Lektionen: {100*m/tot:.1f} %, alle: {100*al/tot:.1f} %, Grundformen {len(count)}, Muster {len(pats)}, Paare {len(combo)}, ohne Zuordnung {unknown}, {OUT.stat().st_size//1024} KB")
