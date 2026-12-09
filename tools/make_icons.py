#!/usr/bin/env python3
"""Erzeugt die App-Icons (SVG + PNG). Benötigt rsvg-convert."""
import subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent / "icons"
ROOT.mkdir(exist_ok=True)

def svg(scale=1.0, rounded=True):
    r = 112 if rounded else 0
    s = 120 * scale
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14806a"/><stop offset="1" stop-color="#083a31"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dc92"/><stop offset="1" stop-color="#c39a35"/></linearGradient>
</defs>
<rect width="512" height="512" rx="{r}" fill="url(#g)"/>
<g transform="translate(256 256)" fill="none" stroke="url(#gold)" stroke-width="{14*scale:.1f}" stroke-linejoin="round">
<rect x="{-s}" y="{-s}" width="{2*s}" height="{2*s}" rx="10"/>
<rect x="{-s}" y="{-s}" width="{2*s}" height="{2*s}" rx="10" transform="rotate(45)"/>
</g>
<circle cx="256" cy="256" r="{52*scale:.1f}" fill="url(#gold)"/>
<circle cx="256" cy="256" r="{26*scale:.1f}" fill="#0a4d40"/>
</svg>'''

(ROOT / "icon.svg").write_text(svg(), encoding="utf-8")
(ROOT / "_maskable.svg").write_text(svg(0.74, rounded=False), encoding="utf-8")
(ROOT / "_apple.svg").write_text(svg(0.9, rounded=False), encoding="utf-8")
def png(src, out, size):
    subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), str(ROOT / src), "-o", str(ROOT / out)], check=True)
png("icon.svg", "icon-192.png", 192)
png("icon.svg", "icon-512.png", 512)
png("_maskable.svg", "icon-maskable-512.png", 512)
png("_apple.svg", "apple-touch-icon.png", 180)
for f in ("_maskable.svg", "_apple.svg"):
    (ROOT / f).unlink()
print("ok")
