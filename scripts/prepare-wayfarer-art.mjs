// GUG-044: cuts the owner's Wayfarer interior asset sheet into runtime PNGs.
//   node scripts/prepare-wayfarer-art.mjs [--dry]
// Source: docs/design-bible/reference/wayfarer/wayfarer-asset-sheet.png (copy of the owner's
// "Wayfarer Ship Interior Asset Collection-2.png"). Output: src/assets/art/wayfarer/<name>.png
// Every PNG is exactly 2x its display size (S-5); the display size is the crop at SCALE.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHEET = path.join(root, 'docs/design-bible/reference/wayfarer/wayfarer-asset-sheet.png');
const OUT = path.join(root, 'src/assets/art/wayfarer');
const dry = process.argv.includes('--dry');

/** World units per sheet pixel. Fixes the furniture against the cowgirl's 46 units (a seat about 58 tall). */
const SCALE = 0.34;

/**
 * name: [x, y, w, h] on the sheet. `soft` keeps the sheet's own alpha (glow, light, wear); the rest
 * are cut out fully opaque from the components inside the rectangle. `even` rounds the display size
 * up to even units, so the PNG (2x) stays whole.
 */
const SPEC = {
  'wayfarer-rug': { r: [203, 18, 93, 182] },
  'wayfarer-wall-base': { r: [309, 166, 186, 33] },
  'wayfarer-bow': { r: [516, 6, 530, 199] },
  'wayfarer-stern': { r: [1068, 33, 454, 168] },
  'wayfarer-bulkhead-west': { r: [25, 218, 98, 183] },
  'wayfarer-bulkhead-east': { r: [224, 218, 99, 183] },
  'wayfarer-rib-west': { r: [348, 218, 138, 185] },
  'wayfarer-rib-east': { r: [542, 218, 135, 185] },
  'wayfarer-sky-day': { r: [719, 218, 689, 102] },
  'wayfarer-sky-night': { r: [719, 306, 689, 103] },
  'wayfarer-helm': { r: [31, 416, 289, 170] },
  'wayfarer-seat': { r: [366, 414, 131, 177] },
  'wayfarer-chart-table': { r: [545, 432, 278, 163] },
  'wayfarer-rack-dark': { r: [868, 405, 116, 190] },
  'wayfarer-rack-lit': { r: [1015, 405, 126, 191] },
  'wayfarer-bunk': { r: [1194, 423, 304, 177] },
  'wayfarer-galley': { r: [14, 594, 286, 231] },
  'wayfarer-locker': { r: [319, 601, 96, 227] },
  'wayfarer-bench': { r: [426, 607, 300, 226] },
  'wayfarer-dog-bed': { r: [751, 668, 174, 113] },
  'wayfarer-mug-cream': { r: [936, 652, 56, 51] },
  'wayfarer-mug-blue': { r: [1008, 655, 64, 53] },
  'wayfarer-lantern': { r: [1089, 632, 59, 91] },
  'wayfarer-tool-roll': { r: [1162, 655, 87, 56] },
  'wayfarer-charts': { r: [1262, 645, 90, 71] },
  'wayfarer-boot': { r: [1367, 642, 76, 75] },
  'wayfarer-plant': { r: [1444, 630, 72, 95] },
  'wayfarer-pennant': { r: [958, 730, 170, 64], soft: true },
  'wayfarer-glow': { r: [62, 844, 182, 159], soft: true },
  'wayfarer-canopy-light': { r: [278, 853, 356, 141], soft: true },
  'wayfarer-scuff': { r: [320, 36, 156, 123], soft: true },
};
/** The deck plating is cropped inside its chamfered corners so it tiles; 3 x 3 plates of 32 units. */
const FLOOR = { name: 'wayfarer-floor', r: [34, 28, 148, 148], tile: 96 };

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('about:blank');
const sheet64 = fs.readFileSync(SHEET).toString('base64');
const out = await page.evaluate(async ({ sheet64, SPEC, FLOOR, SCALE }) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + sheet64; await img.decode();
  const W = img.width, H = img.height;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, W, H).data;
  const solid = (p) => d[p * 4 + 3] > 150;
  const lab = new Int32Array(W * H).fill(-1); const comps = [];
  for (let p0 = 0; p0 < W * H; p0++) {
    if (!solid(p0) || lab[p0] >= 0) continue;
    const id = comps.length, st = [p0]; lab[p0] = id; let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    while (st.length) { const q = st.pop(); n++; const qx = q % W, qy = (q / W) | 0; if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = qx + dx, ny = qy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const nq = ny * W + nx; if (solid(nq) && lab[nq] < 0) { lab[nq] = id; st.push(nq); } } }
    comps.push({ n, x0, x1, y0, y1 });
  }
  const results = {};
  const emit = (name, canvas, extra) => { results[name] = { png: canvas.toDataURL('image/png'), ...extra }; };
  const scaled = (src, sw, sh, dw, dh) => { const o = document.createElement('canvas'); o.width = dw; o.height = dh; const g = o.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, sw, sh, 0, 0, dw, dh); return o; };
  for (const [name, spec] of Object.entries(SPEC)) {
    const [rx, ry, rw, rh] = spec.r;
    let x0 = W, x1 = 0, y0 = H, y1 = 0; const keep = new Set();
    if (spec.soft) { x0 = rx; x1 = rx + rw - 1; y0 = ry; y1 = ry + rh - 1; }
    else {
      comps.forEach((k, i) => { if (k.n >= 25 && k.x0 >= rx && k.x1 < rx + rw && k.y0 >= ry && k.y1 < ry + rh) { keep.add(i); x0 = Math.min(x0, k.x0); x1 = Math.max(x1, k.x1); y0 = Math.min(y0, k.y0); y1 = Math.max(y1, k.y1); } });
      if (!keep.size) { results[name] = { error: 'no components in rect' }; continue; }
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const fig = document.createElement('canvas'); fig.width = w; fig.height = h; const fx = fig.getContext('2d'); const id = fx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y0 + y) * W + (x0 + x); const q = (y * w + x) * 4;
      if (spec.soft) { id.data[q] = d[p*4]; id.data[q+1] = d[p*4+1]; id.data[q+2] = d[p*4+2]; id.data[q+3] = d[p*4+3]; }
      else if (lab[p] >= 0 && keep.has(lab[p])) { id.data[q] = d[p*4]; id.data[q+1] = d[p*4+1]; id.data[q+2] = d[p*4+2]; id.data[q+3] = 255; } }
    fx.putImageData(id, 0, 0);
    const dw = Math.round(w * SCALE), dh = Math.round(h * SCALE);
    emit(name, scaled(fig, w, h, dw * 2, dh * 2), { display: [dw, dh], crop: [w, h] });
  }
  // deck plating tile: opaque inner crop scaled to tile x 2 px
  { const [rx, ry, rw, rh] = FLOOR.r; const fig = document.createElement('canvas'); fig.width = rw; fig.height = rh; const fx = fig.getContext('2d'); fx.drawImage(img, rx, ry, rw, rh, 0, 0, rw, rh);
    const fid = fx.getImageData(0, 0, rw, rh); for (let p = 3; p < fid.data.length; p += 4) fid.data[p] = 255; fx.putImageData(fid, 0, 0);
    emit(FLOOR.name, scaled(fig, rw, rh, FLOOR.tile * 2, FLOOR.tile * 2), { display: [FLOOR.tile, FLOOR.tile], crop: [rw, rh] }); }
  return results;
}, { sheet64, SPEC, FLOOR, SCALE });
const rows = [];
for (const [name, r] of Object.entries(out)) {
  if (r.error) { rows.push(`${name}: ${r.error}`); continue; }
  rows.push(`${name}: display ${r.display[0]}x${r.display[1]} (crop ${r.crop[0]}x${r.crop[1]})`);
  if (!dry) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(r.png.split(',')[1], 'base64')); }
}
console.log(rows.join('\n'));
if (!dry) console.log(`\nwrote ${rows.filter((r) => !r.includes('no components')).length} files to ${path.relative(root, OUT)}`);
await browser.close();
