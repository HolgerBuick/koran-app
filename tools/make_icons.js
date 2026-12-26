#!/usr/bin/env node
/* Erzeugt die App-Symbole (SVG + PNG): aufgeschlagener Koran auf dem Buchständer (Rehal). Benötigt Playwright/Chromium.
   Aufruf: node tools/make_icons.js */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const DIR = path.join(__dirname, '..', 'icons');

const half = `
<path d="M256 352 L118 420" stroke="url(#gold)" stroke-width="30" stroke-linecap="round"/>
<path d="M256 188 C214 146 146 134 74 146 L74 324 C146 312 214 324 256 366 Z" fill="url(#gold)"/>
<path d="M256 170 C218 130 158 118 94 128 L94 298 C158 288 218 300 256 340 Z" fill="url(#page)"/>
<g fill="none" stroke="#0f6a58" stroke-width="13" stroke-linecap="round">
<path d="M126 170 C162 168 196 177 224 196"/><path d="M126 211 C162 209 196 218 224 237"/><path d="M126 252 C162 250 196 259 224 278"/>
</g>`;
const svg = (scale, r) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14806a"/><stop offset="1" stop-color="#083a31"/></linearGradient>
<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="130" x2="0" y2="430"><stop offset="0" stop-color="#f3dc92"/><stop offset="1" stop-color="#c39a35"/></linearGradient>
<linearGradient id="page" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fffdf6"/><stop offset=".8" stop-color="#fbf3dd"/><stop offset="1" stop-color="#e2d3a8"/></linearGradient>
</defs>
<rect width="512" height="512" rx="${r}" fill="url(#g)"/>
<g transform="translate(256 256) scale(${scale}) translate(-256 -277)">
<g>${half}</g>
<g transform="matrix(-1 0 0 1 512 0)">${half}</g>
</g>
</svg>
`;

(async () => {
  fs.writeFileSync(path.join(DIR, 'icon.svg'), svg(1, 112));
  const browser = await chromium.launch();
  const png = async (code, name, size) => {
    const pg = await browser.newPage({ viewport: { width: size, height: size } });
    await pg.setContent('<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>' + code);
    await pg.screenshot({ path: path.join(DIR, name), omitBackground: true });
    await pg.close();
  };
  await png(svg(1, 112), 'icon-192.png', 192);
  await png(svg(1, 112), 'icon-512.png', 512);
  await png(svg(0.76, 0), 'icon-maskable-512.png', 512); // Android schneidet den Rand rund ab
  await png(svg(0.92, 0), 'apple-touch-icon.png', 180);
  await browser.close();
})();
