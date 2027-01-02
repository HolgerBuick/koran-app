#!/usr/bin/env python3
"""
Baut aus der App eine einzelne HTML-Datei (dist/koran-offline.html), die sich per Doppelklick öffnen lässt.
Text, Übersetzung, Umschrift, Schrift, Stil und Code stecken in der Datei. Rezitationen werden online abgespielt.

Aufruf:  python3 tools/build_single.py
"""
import base64, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "koran-offline.html"


def b64(path, mime):
    return f"data:{mime};base64," + base64.b64encode((ROOT / path).read_bytes()).decode()


def safe_script(text):
    # verhindert, dass ein "</script" im Inhalt das Script-Element beendet
    return re.sub(r"</(script)", r"<\\/\1", text, flags=re.I)


html = (ROOT / "index.html").read_text(encoding="utf-8")

# Stil mit eingebetteten Schriften
css = (ROOT / "css" / "app.css").read_text(encoding="utf-8")
css = css.replace("url(../fonts/amiri-quran-latin.woff2)", f"url({b64('fonts/amiri-quran-latin.woff2', 'font/woff2')})")
css = css.replace("url(../fonts/amiri-quran-arabic.woff2)", f"url({b64('fonts/amiri-quran-arabic.woff2', 'font/woff2')})")
assert "../fonts/" not in css
css = css.replace("url(../icons/icon.svg)", f"url({b64('icons/icon.svg', 'image/svg+xml')})")
assert "../icons/" not in css

# Kopfzeilen: Manifest/Preload weg, Symbol eingebettet
html = re.sub(r'\s*<link rel="manifest"[^>]*>', "", html)
html = re.sub(r'\s*<link rel="preload"[^>]*>', "", html)
html = re.sub(r'\s*<link rel="apple-touch-icon"[^>]*>', "", html)
html = html.replace('href="icons/icon.svg"', f'href="{b64("icons/icon.svg", "image/svg+xml")}"')
html = html.replace('<link rel="stylesheet" href="css/app.css">', "<style>\n" + css + "\n</style>")

# Was aus der Konsole (/baukasten/) käme, gibt es in der einzelnen Datei nicht
html = re.sub(r'\s*<script src="/baukasten/[^>]*></script>', "", html)

# Daten
data = {n: json.loads((ROOT / "data" / f"{n}.json").read_text(encoding="utf-8")) for n in ("meta", "ar", "de", "tr", "words", "suche-ar")}
inline = "window.QURAN_INLINE=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";"

# Skripte in der Reihenfolge aus index.html
def repl(m):
    src = m.group(1)
    return "<script>\n" + safe_script((ROOT / src).read_text(encoding="utf-8")) + "\n</script>"

first = html.index('<script src="')
html = html[:first] + "<script>\n" + safe_script(inline) + "\n</script>\n  " + html[first:]
html, n = re.subn(r'<script src="([^"]+)"></script>', repl, html)
assert n == html.count('<script>') - 1 and n >= 9, n
assert 'src="js/' not in html and 'href="css/' not in html

OUT.parent.mkdir(exist_ok=True)
OUT.write_text(html, encoding="utf-8")
print(f"{OUT}  {OUT.stat().st_size/1e6:.2f} MB")
