#!/usr/bin/env python3
"""
Erzeugt die Daten-Dateien der App (data/meta.json, ar.json, de.json, tr.json).

Quellen (alle über https://github.com/fawazahmed0/quran-api, Branch "1"):
  - ara-quranuthmanihaf   Arabischer Text (Hafs, King Fahd Complex)
  - deu-asfbubenheimand   Deutsche Übersetzung Bubenheim & Elyas (Tanzil.net)
  - ara-quranphoneticst-la  Lautschrift/Umschrift (Tanzil.net)
  - info.json             Metadaten (Suren, Juz, Seiten, Sadschda)

Aufruf:  python3 tools/build_data.py
"""
import json, re, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "tools" / ".cache"
BASE = "https://raw.githubusercontent.com/fawazahmed0/quran-api/1"
EDITIONS = {
    "ar": f"{BASE}/editions/ara-quranuthmanihaf.json",
    "de": f"{BASE}/editions/deu-asfbubenheimand.json",
    "tr": f"{BASE}/editions/ara-quranphoneticst-la.json",
    "info": f"{BASE}/info.json",
}

# Internationale Umschrift der Sure-Namen
TR_NAMES = """Al-Fatiha|Al-Baqara|Al Imran|An-Nisa|Al-Ma'ida|Al-An'am|Al-A'raf|Al-Anfal|At-Tawba|Yunus|Hud|Yusuf|Ar-Ra'd|Ibrahim|Al-Hijr|An-Nahl|Al-Isra|Al-Kahf|Maryam|Ta-Ha|Al-Anbiya|Al-Hajj|Al-Mu'minun|An-Nur|Al-Furqan|Ash-Shu'ara|An-Naml|Al-Qasas|Al-Ankabut|Ar-Rum|Luqman|As-Sajda|Al-Ahzab|Saba|Fatir|Ya-Sin|As-Saffat|Sad|Az-Zumar|Ghafir|Fussilat|Ash-Shura|Az-Zukhruf|Ad-Dukhan|Al-Jathiya|Al-Ahqaf|Muhammad|Al-Fath|Al-Hujurat|Qaf|Adh-Dhariyat|At-Tur|An-Najm|Al-Qamar|Ar-Rahman|Al-Waqi'a|Al-Hadid|Al-Mujadila|Al-Hashr|Al-Mumtahana|As-Saff|Al-Jumu'a|Al-Munafiqun|At-Taghabun|At-Talaq|At-Tahrim|Al-Mulk|Al-Qalam|Al-Haqqa|Al-Ma'arij|Nuh|Al-Jinn|Al-Muzzammil|Al-Muddaththir|Al-Qiyama|Al-Insan|Al-Mursalat|An-Naba|An-Nazi'at|Abasa|At-Takwir|Al-Infitar|Al-Mutaffifin|Al-Inshiqaq|Al-Buruj|At-Tariq|Al-A'la|Al-Ghashiya|Al-Fajr|Al-Balad|Ash-Shams|Al-Layl|Ad-Duha|Ash-Sharh|At-Tin|Al-Alaq|Al-Qadr|Al-Bayyina|Az-Zalzala|Al-Adiyat|Al-Qari'a|At-Takathur|Al-Asr|Al-Humaza|Al-Fil|Quraysh|Al-Ma'un|Al-Kawthar|Al-Kafirun|An-Nasr|Al-Masad|Al-Ikhlas|Al-Falaq|An-Nas""".split("|")

# Deutsche Bedeutung der Sure-Namen
DE_NAMES = """Die Eröffnung|Die Kuh|Das Haus Imran|Die Frauen|Der Tisch|Das Vieh|Die Höhen|Die Beute|Die Reue|Jonas|Hud|Josef|Der Donner|Abraham|Das Felsengebirge|Die Biene|Die Nachtreise|Die Höhle|Maria|Ta-Ha|Die Propheten|Die Pilgerfahrt|Die Gläubigen|Das Licht|Die Unterscheidung|Die Dichter|Die Ameisen|Die Geschichte|Die Spinne|Die Römer|Luqman|Die Niederwerfung|Die Verbündeten|Saba|Der Schöpfer|Ya-Sin|Die in Reihen Stehenden|Sad|Die Scharen|Der Vergebende|Ausführlich dargelegt|Die Beratung|Der Prunk|Der Rauch|Die Kniende|Die Sanddünen|Muhammad|Der Sieg|Die Gemächer|Qaf|Die Zerstreuenden|Der Berg|Der Stern|Der Mond|Der Allerbarmer|Das Ereignis|Das Eisen|Die Streitende|Die Versammlung|Die Geprüfte|Die Reihe|Der Freitag|Die Heuchler|Die gegenseitige Übervorteilung|Die Scheidung|Das Verbot|Die Herrschaft|Die Schreibfeder|Die Unausweichliche|Die Stufenleitern|Noah|Die Dschinn|Der Eingehüllte|Der Zugedeckte|Die Auferstehung|Der Mensch|Die Entsandten|Die Kunde|Die Entreißenden|Er runzelte die Stirn|Das Zusammenrollen|Das Zerbersten|Die Betrüger|Das Zerreißen|Die Sternbilder|Der Nachtstern|Der Höchste|Die Überwältigende|Die Morgenröte|Das Land|Die Sonne|Die Nacht|Der Vormittag|Das Weiten|Die Feige|Das Anklammernde|Die Bestimmung|Der klare Beweis|Das Erdbeben|Die Rennenden|Das Pochende|Das Wetteifern|Die Zeit|Der Stichler|Der Elefant|Quraisch|Die Hilfeleistung|Die Fülle|Die Ungläubigen|Die Hilfe|Die Palmfasern|Die Aufrichtigkeit|Das Morgengrauen|Die Menschen""".split("|")

AR_NAMES = """الفاتحة|البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|الأنفال|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|الشعراء|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الصف|الجمعة|المنافقون|التغابن|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الانفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس""".split("|")

assert len(TR_NAMES) == 114 and len(DE_NAMES) == 114 and len(AR_NAMES) == 114

DIAC = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿـ]")


def fetch(name, url):
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / f"{name}.json"
    if not f.exists():
        print("lade", url)
        with urllib.request.urlopen(url, timeout=120) as r:
            f.write_bytes(r.read())
    return json.loads(f.read_text(encoding="utf-8"))


def fix_ar(t: str) -> str:
    """Offene Tanwin-Zeichen (U+08F0..2) in Standard-Tanwin umwandeln, damit jede
    Unicode-Schrift (hier Amiri Quran) sie korrekt darstellt; RLM entfernen."""
    t = re.sub(r"([ࣰ-ࣲ])\s+(?=[اى])", r"\1", t)
    t = t.translate({0x08F0: 0x064B, 0x08F1: 0x064C, 0x08F2: 0x064D})
    return t.replace("‏", "").strip()


def main():
    src = {k: fetch(k, u) for k, u in EDITIONS.items()}
    texts = {}
    for k in ("ar", "de", "tr"):
        rows = src[k]["quran"]
        assert len(rows) == 6236, (k, len(rows))
        texts[k] = {(r["chapter"], r["verse"]): r["text"].strip() for r in rows}

    chapters = src["info"]["chapters"]
    assert len(chapters) == 114
    surahs, order = [], []
    idx = 0
    prev_juz, prev_page = 0, 0
    juz_starts, page_starts = [], []
    for ch in chapters:
        n = ch["chapter"]
        verses = ch["verses"]
        ar_name = AR_NAMES[n - 1]
        surahs.append([n, ar_name, TR_NAMES[n - 1], DE_NAMES[n - 1], len(verses),
                       "M" if ch["revelation"].lower().startswith("mecca") else "D", idx])
        for v in verses:
            key = (n, v["verse"])
            order.append(key)
            if v["juz"] != prev_juz:
                assert v["juz"] == prev_juz + 1
                juz_starts.append(idx); prev_juz = v["juz"]
            if v["page"] != prev_page:
                assert v["page"] == prev_page + 1
                page_starts.append(idx); prev_page = v["page"]
            idx += 1
    assert idx == 6236 and len(juz_starts) == 30 and len(page_starts) == 604

    start_of = {s[0]: s[6] for s in surahs}
    sajda = sorted(start_of[r["chapter"]] + r["verse"] - 1 for r in src["info"]["sajdas"]["references"])

    meta = {"s": surahs, "j": juz_starts, "p": page_starts, "sj": sajda}
    out = ROOT / "data"
    out.mkdir(exist_ok=True)
    dump = lambda name, obj: (out / name).write_text(
        json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    dump("meta.json", meta)
    dump("ar.json", [fix_ar(texts["ar"][k]) for k in order])
    dump("de.json", [texts["de"][k] for k in order])
    dump("tr.json", [texts["tr"][k] for k in order])
    for f in sorted(out.glob("*.json")):
        print(f.name, f.stat().st_size, "Bytes")


if __name__ == "__main__":
    sys.exit(main())
