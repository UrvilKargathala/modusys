// Builds docs/brand/kit/brand-guidelines.html from the logo files made by build-logos.js.
const fs = require('fs');
const path = require('path');
const KIT = process.argv[2];
const L = (n) => fs.readFileSync(path.join(KIT, 'logo', n), 'utf8').trim();
const C = { blue: '#288AB8', white: '#FFFFFF', accent: '#2D9CCF', sky: '#ADDEF5', navy: '#182634', text: '#262626', border: '#E2E4E8', tint: '#EAF7FC', light: '#F7F8F9' };

// Make a logo file scalable inside the page (drop fixed width/height).
const fluid = (s, cls = '') => s.replace(/ width="[\d.]+" height="[\d.]+"/, ` class="${cls}" role="img" aria-label="Modusys logo"`);
// Place a logo file inside another SVG at x,y with width w.
function place(s, x, y, w) {
  const vb = s.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const h = (w * vb[3]) / vb[2];
  return s.replace(/<svg [^>]*>/, `<svg x="${x}" y="${y}" width="${w}" height="${h.toFixed(1)}" viewBox="${vb.join(' ')}">`);
}
const symF = L('modusys-symbol-blue.svg'), symC = L('modusys-symbol-white-on-blue.svg');
const horF = L('modusys-logo-horizontal-blue.svg'), horC = L('modusys-logo-horizontal-white-on-blue.svg');
const stF = L('modusys-logo-stacked-blue.svg'), badgeF = L('modusys-badge-blue.svg');

// ---- Construction grid: symbol at u = 30 on its 12 x 10 grid.
function constructionSVG() {
  const u = 30, ox = 60, oy = 40, W = 12 * u + 120, H = 10 * u + 110;
  let g = '';
  for (let i = 0; i <= 12; i++) g += `<line x1="${ox + i * u}" y1="${oy}" x2="${ox + i * u}" y2="${oy + 10 * u}" class="gl"/>`;
  for (let j = 0; j <= 10; j++) g += `<line x1="${ox}" y1="${oy + j * u}" x2="${ox + 12 * u}" y2="${oy + j * u}" class="gl"/>`;
  const rr = (x, y, s, r) => `M${x + r} ${y}H${x + s - r}A${r} ${r} 0 0 1 ${x + s} ${y + r}V${y + s - r}A${r} ${r} 0 0 1 ${x + s - r} ${y + s}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + s - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  const A = rr(ox, oy, 8 * u, 2.2 * u), B = rr(ox + 4 * u, oy + 2 * u, 8 * u, 2.2 * u);
  return `<svg viewBox="0 0 ${W} ${H}" class="diagram" role="img" aria-label="Symbol construction on a 12 by 10 module grid">
  ${g}
  <path d="${A} ${B}" fill="${C.blue}" fill-opacity="0.9" fill-rule="evenodd"/>
  <rect x="${ox + 9.7 * u}" y="${oy + 4.8 * u}" width="${0.5 * u}" height="${2.6 * u}" rx="${0.25 * u}" fill="${C.white}"/>
  <path d="${A}" fill="none" class="guide"/><path d="${B}" fill="none" class="guide"/>
  <circle cx="${ox + 2.2 * u}" cy="${oy + 2.2 * u}" r="${2.2 * u}" fill="none" class="guide-b"/>
  <text x="${ox + 2.2 * u}" y="${oy + 2.2 * u + 4}" class="lbl" text-anchor="middle">r 2.2</text>
  <text x="${ox + 4 * u}" y="${oy + 10 * u + 26}" class="lbl" text-anchor="middle">8 × 8</text>
  <text x="${ox + 8 * u}" y="${oy + 10 * u + 26}" class="lbl" text-anchor="middle">offset 4 → 2 ↓</text>
  <text x="${ox + 12 * u + 10}" y="${oy + 6.1 * u}" class="lbl">handle</text>
  <text x="${ox - 12}" y="${oy + 5 * u + 4}" class="lbl" text-anchor="end">10</text>
  <text x="${ox + 6 * u}" y="${oy - 14}" class="lbl" text-anchor="middle">12 modules</text>
</svg>`;
}

// ---- Clear space: 4 modules (one overlap window wide) on every side.
function clearSpaceSVG() {
  const vb = horF.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number); // logo built at u=10 with 40 padding
  const s = 0.62, W = vb[2] * s + 40, H = vb[3] * s + 40;
  const pad = 40 * s;
  return `<svg viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" class="diagram" role="img" aria-label="Clear space around the horizontal logo">
  <rect x="20" y="20" width="${(vb[2] * s).toFixed(1)}" height="${(vb[3] * s).toFixed(1)}" class="zone"/>
  <rect x="${20 + pad}" y="${20 + pad}" width="${(vb[2] * s - 2 * pad).toFixed(1)}" height="${(vb[3] * s - 2 * pad).toFixed(1)}" class="inner"/>
  ${place(horF, 20, 20, vb[2] * s)}
  <text x="${20 + pad / 2}" y="${20 + vb[3] * s / 2 + 4}" class="lbl" text-anchor="middle">4</text>
  <text x="${20 + vb[2] * s / 2}" y="${20 + pad / 2 + 4}" class="lbl" text-anchor="middle">4 modules</text>
</svg>`;
}

// ---- Layout grid on an A4 page (210 x 297 mm): 15 mm margins, 12 columns, 5 mm gutters.
function a4GridSVG() {
  const S = 1.6, W = 210 * S, H = 297 * S, m = 15 * S, g = 5 * S, col = (W - 2 * m - 11 * g) / 12;
  let cols = '';
  for (let i = 0; i < 12; i++) cols += `<rect x="${(m + i * (col + g)).toFixed(1)}" y="${m}" width="${col.toFixed(1)}" height="${H - 2 * m}" class="col"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="diagram a4" role="img" aria-label="A4 layout grid with 12 columns">
  <rect width="${W}" height="${H}" fill="${C.white}" stroke="${C.border}"/>${cols}
  ${place(horF, m - 4, m - 4, 72 * S * 0.62)}
  <rect x="${m}" y="${H - m - 6}" width="${W - 2 * m}" height="1" fill="${C.accent}"/>
  <text x="${m}" y="${H - 8}" class="lbl">15 mm margins · 12 columns · 5 mm gutters</text>
</svg>`;
}

// ---- Applications
function businessCard() {
  const W = 340, H = 195; // 89 x 51 mm (3.5 x 2 in, the Indian standard)
  const front = `<svg viewBox="0 0 ${W} ${H}" class="mock" role="img" aria-label="Business card front"><rect width="${W}" height="${H}" rx="6" fill="${C.blue}"/>${place(horC, 70, 62, 200)}</svg>`;
  const back = `<svg viewBox="0 0 ${W} ${H}" class="mock" role="img" aria-label="Business card back"><rect width="${W}" height="${H}" rx="6" fill="${C.white}"/>
  ${place(symF, 278, 18, 44)}
  <text x="22" y="92" class="m-name">Your Name</text>
  <text x="22" y="110" class="m-role">Design Consultant</text>
  <rect x="22" y="124" width="28" height="1.5" fill="${C.accent}"/>
  <text x="22" y="146" class="m-small">+91 00000 00000</text>
  <text x="22" y="161" class="m-small">name@modusys.co.in</text>
  <text x="22" y="176" class="m-small">modusys.co.in · Surat, Gujarat</text></svg>`;
  return { front, back };
}
function letterhead() {
  const S = 1.3, W = 210 * S, H = 297 * S, m = 15 * S;
  const lines = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<rect x="${m}" y="${110 + i * 14}" width="${i === 8 ? 120 : W - 2 * m}" height="4" rx="2" fill="${C.border}"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="mock" role="img" aria-label="A4 letterhead"><rect width="${W}" height="${H}" fill="${C.white}" stroke="${C.border}"/>
  ${place(horF, m - 3, m - 3, 98)}
  <text x="${W - m}" y="${m + 12}" class="m-tiny" text-anchor="end">THE FURN PROJECTS LLP</text>
  <text x="${W - m}" y="${m + 23}" class="m-tiny" text-anchor="end">Surat, Gujarat · modusys.co.in</text>
  <text x="${m}" y="92" class="m-small">01/12/2026</text>${lines}
  <rect x="0" y="${H - 10}" width="${W}" height="10" fill="${C.blue}"/><rect x="0" y="${H - 12}" width="${W}" height="2" fill="${C.sky}"/></svg>`;
}
function quoteHeader() {
  const W = 600, H = 210;
  const row = (y, a, b) => `<text x="24" y="${y}" class="m-small">${a}</text><text x="${W - 24}" y="${y}" class="m-small num" text-anchor="end">${b}</text><rect x="24" y="${y + 8}" width="${W - 48}" height="1" fill="${C.border}"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="mock" role="img" aria-label="Quote PDF header"><rect width="${W}" height="${H}" fill="${C.white}" stroke="${C.border}"/>
  <rect width="${W}" height="64" fill="${C.blue}"/>${place(horC, 14, 13, 150)}
  <text x="${W - 24}" y="30" class="m-head-r" text-anchor="end">QUOTATION</text><text x="${W - 24}" y="47" class="m-tiny-c" text-anchor="end">Q-2026-0142 · 01/12/2026</text>
  ${row(96, 'Kitchen · L-shape, matte white shutters', '₹2,15,200')}${row(126, 'Wardrobe · 3-door sliding', '₹1,12,500')}${row(156, 'Hardware and installation', '₹38,400')}
  <text x="24" y="192" class="m-name">Total</text><text x="${W - 24}" y="192" class="m-name num" text-anchor="end">₹3,66,100</text></svg>`;
}
function phoneIcon() {
  const tile = (x, fill, inner = '') => `<rect x="${x}" y="40" width="64" height="64" rx="15" fill="${fill}"/>${inner}`;
  const icon = L('modusys-app-icon.svg');
  return `<svg viewBox="0 0 360 150" class="mock" role="img" aria-label="App icon on a phone home screen"><rect width="360" height="150" rx="16" fill="#2B3A35"/>
  ${tile(28, '#5B6B66')}${tile(108, '#7D8A86')}<g clip-path="url(#ic)">${place(icon, 188, 40, 64)}</g>${tile(268, '#5B6B66')}
  <defs><clipPath id="ic"><rect x="188" y="40" width="64" height="64" rx="15"/></clipPath></defs>
  <text x="220" y="124" class="m-icon" text-anchor="middle">Modusys</text></svg>`;
}
function social() {
  const W = 360, H = 360;
  return `<svg viewBox="0 0 ${W} ${H}" class="mock" role="img" aria-label="Social media post"><rect width="${W}" height="${H}" fill="${C.blue}"/>
  ${place(symC, 24, 24, 44)}
  <text x="24" y="190" class="m-post">Every kitchen</text><text x="24" y="226" class="m-post">starts with a</text><text x="24" y="262" class="m-post key">module.</text>
  <text x="24" y="330" class="m-tiny-c">modusys.co.in</text></svg>`;
}
function avatar() {
  return `<svg viewBox="0 0 160 160" class="mock small" role="img" aria-label="Profile picture"><defs><clipPath id="av"><circle cx="80" cy="80" r="76"/></clipPath></defs>
  <g clip-path="url(#av)"><rect width="160" height="160" fill="${C.blue}"/>${place(symC, 30, 37, 100)}</g></svg>`;
}
function signboard() {
  const W = 600, H = 170;
  return `<svg viewBox="0 0 ${W} ${H}" class="mock" role="img" aria-label="Shop fascia signboard"><rect width="${W}" height="${H}" fill="#C9C2B6"/>
  <rect x="20" y="22" width="${W - 40}" height="96" rx="4" fill="${C.blue}"/>${place(horC, 160, 38, 280)}
  <rect x="20" y="118" width="${W - 40}" height="6" fill="${C.navy}"/><rect x="40" y="124" width="${W - 80}" height="46" fill="#A79F92"/></svg>`;
}
function emailSig() {
  return `<svg viewBox="0 0 520 120" class="mock" role="img" aria-label="Email signature"><rect width="520" height="120" fill="${C.white}" stroke="${C.border}"/>
  ${place(symF, 20, 28, 64)}<rect x="100" y="24" width="1.5" height="72" fill="${C.accent}"/>
  <text x="116" y="44" class="m-name">Your Name</text><text x="116" y="62" class="m-role">Design Consultant · Modusys</text>
  <text x="116" y="84" class="m-small">+91 00000 00000 · modusys.co.in</text></svg>`;
}
function dont(label, inner) {
  return `<figure class="dont"><svg viewBox="0 0 220 110" role="img" aria-label="${label}"><rect width="220" height="110" fill="${C.white}"/>${inner}</svg><figcaption>${label}</figcaption></figure>`;
}
const vbH = horF.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
const ph = (s, x, y, w, extra = '') => place(s, x, y, w).replace('<svg ', `<svg ${extra} `);
const donts = [
  dont('Don’t stretch or squash it', `<g transform="translate(10 30) scale(1.25 0.6)">${place(horF, 0, 0, 160)}</g>`),
  dont('Don’t use other colours', place(horF.replaceAll(C.blue, '#D7263D'), 20, 30, 180)),
  dont('Don’t rotate it', `<g transform="rotate(-12 110 55)">${place(horF, 20, 30, 180)}</g>`),
  dont('Don’t add shadows or effects', `<defs><filter id="sh"><feDropShadow dx="4" dy="4" stdDeviation="2" flood-opacity="0.5"/></filter></defs><g filter="url(#sh)">${place(horF, 20, 30, 180)}</g>`),
  dont('Don’t rearrange the parts', `${place(symF, 150, 20, 50)}<g>${place(L('modusys-wordmark-blue.svg'), 14, 52, 130)}</g>`),
  dont('Don’t place it on busy photos', `<defs><pattern id="bz" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#8B6F4E"/><circle cx="4" cy="4" r="4" fill="#C9A26B"/><rect x="8" y="8" width="6" height="6" fill="#3E5A4C"/></pattern></defs><rect width="220" height="110" fill="url(#bz)"/>${place(horF, 20, 30, 180)}`),
];

const card = businessCard();
const swatch = (name, hex, rgb, cmyk, use, dark) => `<div class="sw"><div class="chip" style="background:${hex}${hex === C.white ? ';box-shadow:inset 0 0 0 1px #D8D0C2' : ''}"><span style="color:${dark ? C.white : C.text}">${name}</span></div><dl><dt>HEX</dt><dd>${hex}</dd><dt>RGB</dt><dd>${rgb}</dd><dt>CMYK</dt><dd>${cmyk}</dd></dl><p>${use}</p></div>`;
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const cmyk = (h) => { const [r, g, b] = hexRgb(h).map((v) => v / 255); const k = 1 - Math.max(r, g, b); if (k === 1) return '0 0 0 100'; return [r, g, b].map((v) => Math.round(((1 - v - k) / (1 - k)) * 100)).concat(Math.round(k * 100)).join(' '); };
const sw = (n, k, use, dark) => swatch(n, C[k], hexRgb(C[k]).join(' '), cmyk(C[k]), use, dark);

const html = `<title>Modusys Brand Guidelines</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap">
<style>
/* Layout: one 1080px column on a 12-column grid. Single light look on purpose: this page shows the brand as it prints. Colours and type are the app's own (Modusys blue, Manrope). */
:root{
  --blue:${C.blue};--onblue:${C.white};--accent:${C.accent};--sky:${C.sky};--navy:${C.navy};--charcoal:${C.text};--stone:${C.border};--mist:${C.tint};--white:${C.white};
  --ink-2:#5D6772;--bg:${C.light};
  --display:"Manrope","Avenir Next","Helvetica Neue",Arial,sans-serif;--body:"Manrope","Helvetica Neue",Arial,sans-serif;
  color-scheme:light;
}
*{box-sizing:border-box}
body{background:var(--bg);color:var(--charcoal);font-family:var(--body);font-size:15px;line-height:1.65}
.wrap{max-width:1080px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
header.hero{background:var(--blue);color:var(--onblue);margin-top:calc(-1*env(safe-area-inset-top,0px));padding-top:calc(env(safe-area-inset-top,0px) + 56px);padding-bottom:56px}
.hero .wrap{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:40px;align-items:center}
.hero .logo-big{width:100%;max-width:440px}
.hero h1{font-family:var(--display);font-weight:500;font-size:clamp(28px,4vw,44px);line-height:1.15;margin:0 0 12px;text-wrap:balance}
.hero p{margin:0;color:#EAF7FC;max-width:46ch}.hero .eyebrow{color:var(--sky)}
.eyebrow{font-family:var(--display);font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--accent);margin:0 0 8px}
section{padding-block:56px;border-bottom:1px solid var(--stone)}
h2{font-family:var(--display);font-weight:600;font-size:28px;line-height:1.2;margin:0 0 6px;color:var(--blue);text-wrap:balance}
h3{font-family:var(--display);font-weight:500;font-size:18px;margin:0 0 8px;color:var(--blue)}
.lead{color:var(--ink-2);max-width:62ch;margin:0 0 28px}
.grid{display:grid;gap:20px}.g2{grid-template-columns:repeat(2,minmax(0,1fr))}.g3{grid-template-columns:repeat(3,minmax(0,1fr))}.g4{grid-template-columns:repeat(4,minmax(0,1fr))}
.tile{background:var(--white);border:1px solid var(--stone);border-radius:10px;padding:24px;display:flex;flex-direction:column;gap:12px;min-width:0}
.tile.dark{background:var(--blue);border-color:var(--blue)}.tile.black{background:#000;border-color:#000}
.tile .art{display:flex;align-items:center;justify-content:center;min-height:150px}
.tile .art svg{max-width:100%;height:auto;max-height:150px}
.cap{font-size:13px;color:var(--ink-2);margin:0}.tile.dark .cap,.tile.black .cap{color:#D6EFFA}
.cap b{font-family:var(--display);font-weight:600;color:var(--blue)}.tile.dark .cap b,.tile.black .cap b{color:var(--onblue)}
code{font-family:ui-monospace,Menlo,monospace;font-size:12.5px;background:var(--mist);padding:1px 6px;border-radius:4px}
.diagram{width:100%;height:auto;display:block}
.diagram .gl{stroke:#C9D3CD;stroke-width:1}.diagram .guide{stroke:var(--accent);stroke-width:1.5;stroke-dasharray:4 4}.diagram .guide-b{stroke:var(--accent);stroke-width:1.5}
.diagram .lbl{font:500 12px var(--display);fill:var(--ink-2)}
.diagram .zone{fill:#EFE7D6;stroke:var(--accent);stroke-dasharray:5 4}.diagram .inner{fill:var(--white)}
.diagram .col{fill:#E7EEEA}
.a4{max-width:340px;margin:0 auto}
.spec{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;margin:0;font-size:14px}.spec dt{font-family:var(--display);font-weight:600;color:var(--blue)}.spec dd{margin:0;color:var(--ink-2)}
.sw{background:var(--white);border:1px solid var(--stone);border-radius:10px;overflow:hidden;display:flex;flex-direction:column;min-width:0}
.sw .chip{height:120px;display:flex;align-items:flex-end;padding:14px;font-family:var(--display);font-weight:600}
.sw dl{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:14px 14px 4px;font-size:13px;font-variant-numeric:tabular-nums}.sw dt{color:var(--ink-2)}.sw dd{margin:0;font-family:ui-monospace,Menlo,monospace}
.sw p{margin:6px 14px 16px;font-size:13px;color:var(--ink-2)}
.ratio{display:flex;height:22px;border-radius:6px;overflow:hidden;margin-top:20px}.ratio span{display:block}
.type-sample{background:var(--white);border:1px solid var(--stone);border-radius:10px;padding:24px;min-width:0}
.scale{display:flex;flex-direction:column;gap:14px}.scale div{display:grid;grid-template-columns:90px 1fr;align-items:baseline;gap:16px;border-bottom:1px solid var(--mist);padding-bottom:10px}
.scale small{font-size:12px;color:var(--ink-2);font-variant-numeric:tabular-nums}
.mock{width:100%;height:auto;display:block;border-radius:6px}.mock.small{max-width:160px}
.mock .m-name{font:600 15px var(--display);fill:var(--blue)}.mock .m-role{font:500 11px var(--body);fill:var(--ink-2)}
.mock .m-small{font:500 10.5px var(--body);fill:#3A403C}.mock .num{font-variant-numeric:tabular-nums}
.mock .m-tiny{font:600 7px var(--body);fill:#5A625D;letter-spacing:.08em}.mock .m-tiny-c{font:500 10px var(--body);fill:#D6EFFA;letter-spacing:.06em}
.mock .m-head-r{font:600 16px var(--display);fill:var(--onblue);letter-spacing:.14em}
.mock .m-icon{font:500 12px var(--body);fill:#F2F2F2}
.mock .m-post{font:600 32px var(--display);fill:var(--white)}.mock .key{fill:var(--sky)}
.app{display:flex;flex-direction:column;gap:10px;min-width:0}.app h3{margin:0}
.dont{margin:0;background:var(--white);border:1px solid var(--stone);border-radius:10px;overflow:hidden;position:relative}
.dont svg{display:block;width:100%;height:auto}.dont figcaption{padding:10px 14px;font-size:13px;color:#8C2A2A;border-top:1px solid var(--stone)}
.dont::after{content:"";position:absolute;top:10px;right:10px;width:18px;height:18px;border-radius:50%;background:#B3261E;
  -webkit-mask:linear-gradient(45deg,transparent 44%,#000 44% 56%,transparent 56%),linear-gradient(-45deg,transparent 44%,#000 44% 56%,transparent 56%)}
.files{columns:2;column-gap:32px;font-size:13.5px;margin:0;padding-left:18px}.files li{break-inside:avoid;margin-bottom:4px}
footer{padding-block:40px;color:var(--ink-2);font-size:13px}
@media (max-width:820px){.hero .wrap,.g2,.g3,.g4{grid-template-columns:minmax(0,1fr)}.g4.keep2{grid-template-columns:repeat(2,minmax(0,1fr))}.files{columns:1}}
</style>

<header class="hero"><div class="wrap">
  <div><p class="eyebrow">Brand guidelines · v1.1 · 01/12/2026</p><h1>Two modules, one system.</h1>
  <p>The Modusys mark is two cabinet modules locking together, in Modusys blue. The space they share is cut away, because every Modusys project is about the room the furniture makes. One door carries a handle, so the mark always reads as furniture, never as a software icon.</p></div>
  <div>${fluid(horC, 'logo-big')}</div>
</div></header>

<main>
<section><div class="wrap">
  <p class="eyebrow">01 · Logo</p><h2>Logo versions</h2>
  <p class="lead">Use the horizontal logo by default. Use the stacked logo where space is square or narrow, the symbol alone where the name is already nearby (app icon, profile picture, stamps), and the badge for seals, packaging and site boards. Every file has its lettering as shapes, so it looks the same on any computer.</p>
  <div class="grid g2">
    <div class="tile"><div class="art">${fluid(horF)}</div><p class="cap"><b>Horizontal</b> · primary · <code>modusys-logo-horizontal-*.svg</code></p></div>
    <div class="tile"><div class="art">${fluid(stF)}</div><p class="cap"><b>Stacked</b> · square and narrow spaces · <code>modusys-logo-stacked-*.svg</code></p></div>
    <div class="tile"><div class="art">${fluid(symF)}</div><p class="cap"><b>Symbol</b> · app icon, avatar, stamp · <code>modusys-symbol-*.svg</code></p></div>
    <div class="tile"><div class="art">${fluid(badgeF)}</div><p class="cap"><b>Badge</b> · seals, packaging, site boards · <code>modusys-badge-*.svg</code></p></div>
  </div>
  <h3 style="margin-top:36px">Colour versions</h3>
  <div class="grid g4 keep2">
    <div class="tile"><div class="art">${fluid(horF)}</div><p class="cap"><b>Blue</b> on white or light grey · default</p></div>
    <div class="tile dark"><div class="art">${fluid(horC)}</div><p class="cap"><b>White on blue</b> · signs, covers, app</p></div>
    <div class="tile"><div class="art">${fluid(L('modusys-logo-horizontal-black.svg'))}</div><p class="cap"><b>Black</b> · one-colour print, stamps, engraving</p></div>
    <div class="tile black"><div class="art">${fluid(L('modusys-logo-horizontal-white-on-black.svg'))}</div><p class="cap"><b>White</b> · on dark photos, laser cut</p></div>
  </div>
</div></section>

<section><div class="wrap">
  <p class="eyebrow">02 · Grid system</p><h2>Construction</h2>
  <p class="lead">The symbol is drawn on a grid of 12 × 10 modules. Each square is 8 × 8 modules with a corner radius of 2.2. The second square sits 4 modules right and 2 modules down, and the area they share is cut out. The handle is 0.5 × 2.6 modules, 9.7 modules from the left edge. The module is the unit for every spacing rule below.</p>
  <div class="grid g2">
    <div class="tile">${constructionSVG()}</div>
    <div class="tile"><h3>Logo proportions</h3><dl class="spec">
      <dt>Module</dt><dd>1/10 of the symbol height</dd>
      <dt>Symbol</dt><dd>12 × 10 modules</dd>
      <dt>Gap to name</dt><dd>3 modules</dd>
      <dt>Name size</dt><dd>“d” ascender = 8 modules, lowercase centred on the symbol</dd>
      <dt>Typeface</dt><dd>Manrope Bold, tracking −2%, set as shapes</dd>
      <dt>Corner radius</dt><dd>2.2 modules (22% of a square), also used for cards and buttons</dd>
    </dl></div>
  </div>
  <h3 style="margin-top:36px">Clear space and minimum size</h3>
  <div class="grid g2">
    <div class="tile">${clearSpaceSVG()}<p class="cap">Keep <b>4 modules</b> (the width of the cut-out window) empty on every side. Nothing else goes inside this area.</p></div>
    <div class="tile"><dl class="spec">
      <dt>Horizontal logo</dt><dd>at least 30 mm wide in print, 120 px on screen</dd>
      <dt>Stacked logo</dt><dd>at least 18 mm wide, 72 px</dd>
      <dt>Symbol</dt><dd>at least 6 mm, 24 px (below 32 px the handle may disappear; that is acceptable)</dd>
      <dt>Badge</dt><dd>at least 20 mm, 96 px, so the ring text stays readable</dd>
    </dl></div>
  </div>
  <h3 style="margin-top:36px">Layout grids</h3>
  <div class="grid g2">
    <div class="tile">${a4GridSVG()}</div>
    <div class="tile"><dl class="spec">
      <dt>A4 print</dt><dd>15 mm margins, 12 columns, 5 mm gutters, 5 mm baseline. Logo top-left, inside the margin, horizontal version at 45–55 mm wide.</dd>
      <dt>Business card</dt><dd>89 × 51 mm (3.5 × 2 in), 5 mm margin, 6 columns.</dd>
      <dt>Website</dt><dd>12 columns in a 1200 px container, 24 px gutters; 4 columns and 16 px margins on phones.</dd>
      <dt>Spacing</dt><dd>Steps of 8 px: 8, 16, 24, 32, 48, 64, 96. Print uses steps of 2.5 mm.</dd>
      <dt>Social posts</dt><dd>1080 × 1080 and 1080 × 1350, 72 px margins, symbol top-left at 96 px.</dd>
    </dl></div>
  </div>
</div></section>

<section><div class="wrap">
  <p class="eyebrow">03 · Colour</p><h2>Palette</h2>
  <p class="lead">The same colours as the Modusys website and app. Modusys blue leads, navy gives weight, white and light grey give space, and sky blue is the accent on blue backgrounds. CMYK values are starting points; ask the printer for a proof.</p>
  <div class="grid g3">
    ${sw('Modusys blue', 'blue', 'Primary. Logo, headings, buttons, app icon.', true)}
    ${sw('Navy', 'navy', 'One-colour logo, dark surfaces, strong text.', true)}
    ${sw('Sky', 'sky', 'Accent on blue: lines, labels, badge ring.', false)}
    ${sw('Charcoal', 'text', 'Body text.', true)}
    ${sw('Light grey', 'light', 'Page backgrounds.', false)}
    ${sw('Tint', 'tint', 'Soft panels, highlighted rows, info strips.', false)}
  </div>
  <div class="ratio" aria-label="Colour proportions"><span style="flex:50;background:var(--bg);box-shadow:inset 0 0 0 1px var(--stone)"></span><span style="flex:28;background:var(--blue)"></span><span style="flex:12;background:var(--navy)"></span><span style="flex:7;background:var(--charcoal)"></span><span style="flex:3;background:var(--sky)"></span></div>
  <p class="cap" style="margin-top:8px">Rough proportions on a page: light grey and white 50 · blue 28 · navy 12 · charcoal 7 · sky 3.</p>
</div></section>

<section><div class="wrap">
  <p class="eyebrow">04 · Typography</p><h2>Typefaces</h2>
  <p class="lead">One typeface for everything: <b>Manrope</b>, the font the Modusys app already uses for numbers and prices. Bold for the logo and headings, SemiBold for labels, Regular for text. Prices and tables use tabular figures so columns line up.</p>
  <div class="grid g2">
    <div class="type-sample"><p class="eyebrow">Manrope Bold · logo and headings</p><p style="font:700 48px/1.1 var(--display);color:var(--blue);margin:0 0 10px">Aa Kitchens</p><p style="font:600 18px var(--display);margin:0">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz 0123456789 ₹</p></div>
    <div class="type-sample"><p class="eyebrow">Manrope Regular · text</p><p style="font:400 48px/1.1 var(--body);color:var(--charcoal);margin:0 0 10px">Aa Interiors</p><p style="font:400 15px var(--body);margin:0">Every Modusys kitchen is planned in modules, quoted line by line and installed by our own team. Shutters, hardware and finishes are listed with their prices, from <span style="font-variant-numeric:tabular-nums">₹2,15,200</span>.</p></div>
  </div>
  <div class="type-sample" style="margin-top:20px"><div class="scale">
    <div><small>Display 48</small><span style="font:700 48px/1.1 var(--display);color:var(--blue)">Modular kitchens</span></div>
    <div><small>H1 32</small><span style="font:700 32px/1.2 var(--display);color:var(--blue)">Your kitchen, in modules</span></div>
    <div><small>H2 24</small><span style="font:500 24px/1.25 var(--display)">Shutters and finishes</span></div>
    <div><small>H3 18</small><span style="font:500 18px var(--display)">Hardware</span></div>
    <div><small>Body 15</small><span style="font:400 15px var(--body)">Soft-close hinges on every door, with a 10-year warranty.</span></div>
    <div><small>Label 11</small><span style="font:600 11px var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--blue)">Modular interiors · Surat</span></div>
  </div></div>
</div></section>

<section><div class="wrap">
  <p class="eyebrow">05 · Applications</p><h2>The brand at work</h2>
  <p class="lead">The same few rules everywhere: blue or white ground, logo in a corner or centred with clear space, one accent detail.</p>
  <div class="grid g2">
    <div class="app"><h3>Business card</h3><div class="grid g2">${card.front}${card.back}</div><p class="cap">89 × 51 mm, 350 gsm matte. Front: white logo on blue. Back: details on white.</p></div>
    <div class="app"><h3>App icon</h3>${phoneIcon()}<p class="cap">White symbol on Modusys blue. <code>modusys-app-icon.svg</code> is 1024 × 1024 for Play, iPhone and Android.</p></div>
    <div class="app"><h3>Letterhead</h3><div style="max-width:300px">${letterhead()}</div><p class="cap">A4. Logo top-left, company line top-right, blue band with a sky line at the foot.</p></div>
    <div class="app"><h3>Quote PDF</h3>${quoteHeader()}<p class="cap">Blue header with white logo; prices right-aligned in tabular figures.</p></div>
    <div class="app"><h3>Social post and profile picture</h3><div style="display:flex;gap:16px;align-items:flex-start"><div style="flex:1;min-width:0">${social()}</div>${avatar()}</div><p class="cap">Symbol top-left, one short line in Manrope, sky on the key word.</p></div>
    <div class="app"><h3>Shop signboard</h3>${signboard()}<p class="cap">Blue fascia, white logo centred, navy strip below. Lit from the front, never a lightbox in other colours.</p></div>
    <div class="app"><h3>Email signature</h3>${emailSig()}<p class="cap">Symbol 64 px, blue divider, name in Manrope Bold.</p></div>
    <div class="app"><h3>Play Store feature graphic</h3>${fluid(L('play-feature-graphic.svg'), 'mock')}<p class="cap">1024 × 500. <code>play-feature-graphic.svg</code></p></div>
  </div>
</div></section>

<section><div class="wrap">
  <p class="eyebrow">06 · Misuse</p><h2>What not to do</h2>
  <p class="lead">Always use the supplied files. Don’t redraw, retype or edit the logo.</p>
  <div class="grid g3">${donts.join('')}</div>
</div></section>

<section><div class="wrap">
  <p class="eyebrow">07 · Files</p><h2>The kit</h2>
  <p class="lead">All files are in the project at <code>docs/brand/kit/logo/</code>. Each logo comes in five colourways: <code>blue</code>, <code>white-on-blue</code>, <code>navy</code>, <code>black</code>, <code>white-on-black</code>.</p>
  <ul class="files">
    <li><code>modusys-logo-horizontal-*.svg</code> · primary logo</li>
    <li><code>modusys-logo-stacked-*.svg</code> · stacked logo</li>
    <li><code>modusys-symbol-*.svg</code> · symbol only</li>
    <li><code>modusys-wordmark-*.svg</code> · name only</li>
    <li><code>modusys-badge-*.svg</code> · badge (blue, white-on-blue, black)</li>
    <li><code>modusys-app-icon.svg</code> · 1024 × 1024 app icon</li>
    <li><code>play-feature-graphic.svg</code> · 1024 × 500 for Google Play</li>
    <li><code>docs/brand/kit/source/</code> · the script that builds every file</li>
  </ul>
</div></section>
</main>
<footer><div class="wrap">Modusys is a brand of THE FURN PROJECTS LLP, Surat, Gujarat. Guidelines v1.1, 01/12/2026.</div></footer>
`;
fs.writeFileSync(path.join(KIT, 'brand-guidelines.html'), html);
console.log('ok', (html.length / 1024).toFixed(0) + ' KB');
