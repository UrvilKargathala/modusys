// Builds the Modusys logo kit: every file has its lettering as outlines (no fonts needed to open it).
// Run: node build-logos.js <outDir>
const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');

const OUT = process.argv[2];
// Manrope, the app's own font (mobile/assets/fonts).
const FONTS = path.join(__dirname, '../../../../mobile/assets/fonts');
const F600 = opentype.loadSync(path.join(FONTS, 'Manrope-Bold.ttf'));
const F500 = opentype.loadSync(path.join(FONTS, 'Manrope-SemiBold.ttf'));

// The app's colours (mobile/src/theme/tokens.ts, web/app/globals.css).
const C = {
  blue: '#288AB8', navy: '#182634', sky: '#ADDEF5', light: '#F7F8F9', tint: '#EAF7FC',
  text: '#262626', border: '#E2E4E8', white: '#FFFFFF', black: '#000000',
};

// ---- Symbol on a 12 x 10 module grid (u = module). Square A at (0,0) 8x8, B at (4,2) 8x8, radius 2.2u.
// Overlap is removed (even-odd), handle on B at x 9.7u.
function rr(x, y, s, r) {
  const f = (n) => +n.toFixed(2);
  return `M${f(x + r)} ${f(y)}H${f(x + s - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + s)} ${f(y + r)}V${f(y + s - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + s - r)} ${f(y + s)}H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + s - r)}V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`;
}
function symbol(u, ox, oy, ink, cut) {
  const d = `${rr(ox, oy, 8 * u, 2.2 * u)} ${rr(ox + 4 * u, oy + 2 * u, 8 * u, 2.2 * u)}`;
  const h = `<rect x="${(ox + 9.7 * u).toFixed(2)}" y="${(oy + 4.8 * u).toFixed(2)}" width="${(0.5 * u).toFixed(2)}" height="${(2.6 * u).toFixed(2)}" rx="${(0.25 * u).toFixed(2)}" fill="${cut}"/>`;
  return `<path d="${d}" fill="${ink}" fill-rule="evenodd"/>${h}`;
}

// ---- Wordmark "Modusys", Manrope Bold, tracking -2%.
const TRACK = -0.02;
const WORD = 'Modusys'; // capital M (finalised 02/12/2026)
function textPath(font, str, x, y, size, track = 0) {
  let cx = x;
  const parts = [];
  const glyphs = font.stringToGlyphs(str);
  glyphs.forEach((g, i) => {
    parts.push(g.getPath(cx, y, size).toPathData(2));
    let adv = (g.advanceWidth / font.unitsPerEm) * size;
    if (i < glyphs.length - 1) adv += (font.getKerningValue(g, glyphs[i + 1]) / font.unitsPerEm) * size;
    cx += adv + track * size;
  });
  return { d: parts.join(''), width: cx - x - track * size };
}
// Size so the ascender of "d" equals the symbol height.
const dTop = F600.charToGlyph('d').getBoundingBox().y2 / F600.unitsPerEm;

function lockupH(u, colors) {
  const { ink, cut, bg } = colors;
  const symH = 10 * u, symW = 12 * u, gap = 3 * u, pad = 4 * u;
  const size = (symH * 0.8) / dTop;
  const xh = F600.charToGlyph('x').getBoundingBox().y2 / F600.unitsPerEm;
  const base = pad + symH / 2 + (xh * size) / 2;
  const wm = textPath(F600, WORD, pad + symW + gap, base, size, TRACK);
  const W = Math.ceil(pad + symW + gap + wm.width + pad), H = Math.ceil(Math.max(pad * 2 + symH, base + 0.24 * size + pad));
  return svg(W, H, bg, `${symbol(u, pad, pad, ink, bg || cut)}<path d="${wm.d}" fill="${ink}"/>`);
}
function lockupV(u, colors) {
  const { ink, cut, bg } = colors;
  const symH = 10 * u, symW = 12 * u, pad = 4 * u;
  const size = symH * 0.62 / dTop;
  const probe = textPath(F600, WORD, 0, 0, size, TRACK);
  const W = Math.ceil(Math.max(symW, probe.width) + pad * 2);
  const base = pad + symH + 3 * u + dTop * size;
  const wm = textPath(F600, WORD, (W - probe.width) / 2, base, size, TRACK);
  const H = Math.ceil(base + 0.25 * size + pad);
  return svg(W, H, bg, `${symbol(u, (W - symW) / 2, pad, ink, bg || cut)}<path d="${wm.d}" fill="${ink}"/>`);
}
function wordmark(size, colors) {
  const { ink, bg } = colors;
  const pad = size * 0.3;
  const probe = textPath(F600, WORD, 0, 0, size, TRACK);
  const W = Math.ceil(probe.width + pad * 2), H = Math.ceil(size * 1.05 + pad * 2);
  const wm = textPath(F600, WORD, pad, pad + dTop * size, size, TRACK);
  return svg(W, H, bg, `<path d="${wm.d}" fill="${ink}"/>`);
}
function symbolOnly(u, colors) {
  const pad = 2 * u;
  return svg(12 * u + pad * 2, 10 * u + pad * 2, colors.bg, symbol(u, pad, pad, colors.ink, colors.bg || colors.cut));
}

// ---- Text along a circle (glyph outlines placed one by one).
function arcText(font, str, cx, cy, r, size, track, where) {
  const glyphs = font.stringToGlyphs(str);
  const advs = glyphs.map((g) => (g.advanceWidth / font.unitsPerEm) * size + track * size);
  const total = advs.reduce((a, b) => a + b, 0) - track * size;
  let s = -total / 2;
  return glyphs.map((g, i) => {
    const mid = s + (advs[i] - track * size) / 2;
    s += advs[i];
    const phi = mid / r;
    const deg = (phi * 180) / Math.PI;
    const gw = (g.advanceWidth / font.unitsPerEm) * size;
    const d = g.getPath(-gw / 2, 0, size).toPathData(2);
    if (where === 'top') {
      const x = cx + r * Math.sin(phi), y = cy - r * Math.cos(phi);
      return `<path d="${d}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${deg.toFixed(2)})"/>`;
    }
    const x = cx + r * Math.sin(phi), y = cy + r * Math.cos(phi);
    return `<path d="${d}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(-deg).toFixed(2)})"/>`;
  }).join('');
}
function badge(colors) {
  const { ink, acc, bg } = colors;
  const S = 400, c = 200;
  const u = 9.5, symW = 12 * u, symH = 10 * u;
  const inner = `
  <circle cx="${c}" cy="${c}" r="190" fill="${bg || 'none'}" stroke="${ink}" stroke-width="6"/>
  <circle cx="${c}" cy="${c}" r="142" fill="none" stroke="${acc}" stroke-width="2.5"/>
  <g fill="${ink}">${arcText(F600, 'MODUSYS', c, c, 154, 30, 0.22, 'top')}</g>
  <g fill="${acc}">${arcText(F500, 'MODULAR INTERIORS · SURAT', c, c, 177, 15, 0.22, 'bottom')}</g>
  <circle cx="${c - 166}" cy="${c}" r="4" fill="${acc}"/><circle cx="${c + 166}" cy="${c}" r="4" fill="${acc}"/>
  ${symbol(u, c - symW / 2, c - symH / 2, ink, bg || C.white)}`;
  return svg(S, S, null, inner);
}
function appIcon(tile, fg) {
  const S = 1024, u = 46, w = 12 * u, h = 10 * u;
  return svg(S, S, null, `<rect width="${S}" height="${S}" rx="0" fill="${tile}"/>${symbol(u, (S - w) / 2, (S - h) / 2, fg, tile)}`);
}
function featureGraphic() {
  const W = 1024, H = 500, u = 13;
  const symH = 10 * u, symW = 12 * u, size = (symH * 0.8) / dTop;
  const xh = F600.charToGlyph('x').getBoundingBox().y2 / F600.unitsPerEm;
  const wm = textPath(F600, WORD, 0, 0, size, TRACK);
  const total = symW + 3 * u + wm.width;
  const symTop = H / 2 - symH / 2 - 24;
  const x0 = (W - total) / 2, base = symTop + symH / 2 + (xh * size) / 2;
  const word = textPath(F600, WORD, x0 + symW + 3 * u, base, size, TRACK);
  const tagSize = 19;
  const tag = textPath(F500, 'MODULAR KITCHENS · WARDROBES · INTERIORS', 0, 0, tagSize, 0.18);
  const tagP = textPath(F500, 'MODULAR KITCHENS · WARDROBES · INTERIORS', (W - tag.width) / 2, symTop + symH + 62, tagSize, 0.18);
  return svg(W, H, C.blue, `${symbol(u, x0, symTop, C.white, C.blue)}<path d="${word.d}" fill="${C.white}"/><path d="${tagP.d}" fill="${C.sky}"/>`);
}

function svg(W, H, bg, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${bg ? `<rect width="${W}" height="${H}" fill="${bg}"/>` : ''}${body}</svg>\n`;
}

// ---- Write the kit
const ways = {
  'blue': { ink: C.blue, cut: C.white, bg: null },
  'white-on-blue': { ink: C.white, cut: C.blue, bg: C.blue },
  'navy': { ink: C.navy, cut: C.white, bg: null },
  'black': { ink: C.black, cut: C.white, bg: null },
  'white-on-black': { ink: C.white, cut: C.black, bg: C.black },
};
const files = {};
const put = (name, s) => { files[name] = s; fs.writeFileSync(path.join(OUT, name), s); };
fs.mkdirSync(OUT, { recursive: true });
for (const [k, v] of Object.entries(ways)) {
  put(`modusys-logo-horizontal-${k}.svg`, lockupH(10, v));
  put(`modusys-logo-stacked-${k}.svg`, lockupV(10, v));
  put(`modusys-symbol-${k}.svg`, symbolOnly(10, v));
  put(`modusys-wordmark-${k}.svg`, wordmark(100, v));
}
put('modusys-badge-blue.svg', badge({ ink: C.blue, acc: C.navy, bg: C.white }));
put('modusys-badge-white-on-blue.svg', badge({ ink: C.white, acc: C.sky, bg: C.blue }));
put('modusys-badge-black.svg', badge({ ink: C.black, acc: C.black, bg: C.white }));
put('modusys-app-icon.svg', appIcon(C.blue, C.white));
put('play-feature-graphic.svg', featureGraphic());

console.log(Object.keys(files).length + ' files');

// ---- Path data for the website's <BrandSymbol> / <BrandWordmark> (web/components/shared/brand-paths.ts).
// Symbol at u = 10 (viewBox 0 0 120 100), the handle as a hole so it works on any background.
if (process.argv[3]) {
  const u = 10;
  const hx = 9.7 * u, hy = 4.8 * u, hw = 0.5 * u, hh = 2.6 * u, hr = hw / 2;
  const handlePath = `M${hx + hr} ${hy}A${hr} ${hr} 0 0 1 ${hx + hw} ${hy + hr}V${hy + hh - hr}A${hr} ${hr} 0 0 1 ${hx} ${hy + hh - hr}V${hy + hr}A${hr} ${hr} 0 0 1 ${hx + hr} ${hy}Z`;
  const symbolD = `${rr(0, 0, 8 * u, 2.2 * u)} ${rr(4 * u, 2 * u, 8 * u, 2.2 * u)} ${handlePath}`;
  // Wordmark alone, trimmed to its outline.
  const p = F600.getPath(WORD, 0, 0, 100);
  const bb = p.getBoundingBox();
  const wm = textPath(F600, WORD, -bb.x1, -bb.y1, 100, TRACK);
  const wW = Math.ceil(wm.width + 2), wH = Math.ceil(bb.y2 - bb.y1);
  // Horizontal lockup, same maths as lockupH() with no padding: symbol 120 x 100, gap 30, name sized and
  // centred on the lowercase.
  const symH = 10 * u, symW = 12 * u, gap = 3 * u;
  const hs = (symH * 0.8) / dTop;
  const xh = F600.charToGlyph('x').getBoundingBox().y2 / F600.unitsPerEm;
  const hBase = symH / 2 + (xh * hs) / 2;
  const hWord = textPath(F600, WORD, symW + gap, hBase, hs, TRACK);
  const hDesc = F600.getPath(WORD, 0, hBase, hs).getBoundingBox().y2;
  const hView = `0 0 ${Math.ceil(symW + gap + hWord.width + 2)} ${Math.ceil(Math.max(symH, hDesc))}`;
  // Stacked lockup: name 62% of the symbol height, 3 modules under it, both centred.
  const ss = (symH * 0.62) / dTop;
  const sProbe = textPath(F600, WORD, 0, 0, ss, TRACK);
  const sW = Math.ceil(Math.max(symW, sProbe.width));
  const sBase = symH + gap + dTop * ss;
  const sw = textPath(F600, WORD, (sW - sProbe.width) / 2, sBase, ss, TRACK);
  const sDesc = F600.getPath(WORD, 0, sBase, ss).getBoundingBox().y2;
  const sSym = (sW - symW) / 2;
  const sView = `0 0 ${sW} ${Math.ceil(sDesc)}`;
  const ts = `// Generated by docs/brand/kit/source/build-logos.js — do not edit by hand.
// The Modusys logo (refined P3 symbol + "Modusys" in Manrope Bold), finalised 02/12/2026.
// Holes (overlap and handle) use the even-odd rule, so one fill colour works on any background.
export const SYMBOL_VIEWBOX = "0 0 120 100";
export const SYMBOL_PATH = "${symbolD}";
export const WORDMARK_VIEWBOX = "0 0 ${wW} ${wH}";
export const WORDMARK_PATH = "${wm.d}";
export const LOCKUP_H_VIEWBOX = "${hView}";
export const LOCKUP_H_WORDMARK_PATH = "${hWord.d}";
export const LOCKUP_V_VIEWBOX = "${sView}";
export const LOCKUP_V_SYMBOL_X = ${sSym.toFixed(2)};
export const LOCKUP_V_WORDMARK_PATH = "${sw.d}";
`;
  fs.writeFileSync(process.argv[3], ts);
  console.log('wrote', process.argv[3]);
}
