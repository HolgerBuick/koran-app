"""Umschrift aus vollständig vokalisiertem Arabisch, in der Schreibweise von woerter.tsv (au/ai, ā ī ū, ʿ, ʾ)."""
import re, unicodedata
C = dict(zip("بتثجحخدذرزسشصضطظعغفقكلمنهويءأإؤئ", "b t th j ḥ kh d dh r z s sh ṣ ḍ ṭ ẓ ʿ gh f q k l m n h w y ʾ ʾ ʾ ʾ ʾ".split()))
F, D, K, FN, DN, KN, SH, SU, DA = "\u064e\u064f\u0650\u064b\u064c\u064d\u0651\u0652\u0670"
VOW = {F: "a", D: "u", K: "i", FN: "an", DN: "un", KN: "in"}

def voll(t):
    """ergänzt Zeichen, die in den Grundformen des Corpus fehlen: قالَ -> قَالَ, أَنزَلَ -> أَنْزَلَ"""
    t = re.sub(rf"([ء-يؤئأ])({SH}?)(?=[اى])", lambda m: m[0] if m[1] in "اىآ" else m[0] + F, t)
    t = re.sub(r"ن(?=[ء-ي])(?!ا)", "ن" + SU, t)
    t = re.sub(rf"([ء-ي])({SH}?)ة", lambda m: m[0] if m[1] in "اىآ" else m[1] + m[2] + F + "ة", t)
    return unicodedata.normalize("NFC", t)

def umschrift(t):
    if " " in t: return " ".join(map(umschrift, t.split()))
    o, i, n = [], 0, len(t)
    while i < n:
        c = t[i]; i += 1; m = ""
        while i < n and t[i] in F + D + K + FN + DN + KN + SH + SU + DA: m += t[i]; i += 1
        v = next((VOW[x] for x in m if x in VOW), ""); long_ = DA in m; last = o[-1] if o else ""
        if c == "آ": o.append(("ʾ" if o else "") + "ā"); continue
        if c == "ا" or c == "ٱ":
            if not o: o.append(v or "i")
            elif last.endswith("a"): o[-1] = last[:-1] + "ā"
            elif last.endswith("an"): pass
            continue
        if c == "ى":
            if last.endswith("a"): o[-1] = last[:-1] + "ā"
            continue
        if c == "ة": o.append("" if last.endswith(("a",)) else "t" if last.endswith("ā") else "a"); continue
        if c == "و" and not v and SH not in m and not long_ and last.endswith("u"): o[-1] = last[:-1] + "ū"; continue
        if c == "و" and not v and SH not in m and last.endswith("a"): o.append("u"); continue
        if c == "ي" and not v and SH not in m and last.endswith("i"): o[-1] = last[:-1] + "ī"; continue
        if c == "ي" and not v and SH not in m and last.endswith("a"): o.append("i"); continue
        if c == "ي" and SH in m and last.endswith("i"):
            o[-1] = last[:-1] + "ī"; o.append(("y" + v) if v or i < n else ""); continue
        k = C.get(c, "")
        if k == "ʾ" and not o: k = ""
        if SH in m: k += k
        o.append(k + ("ā" if long_ else v))
    return "".join(o)
