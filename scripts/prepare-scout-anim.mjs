// GUG-043: cuts the owner's Scout animation sheet into per-clip, per-direction strips.
//   node scripts/prepare-scout-anim.mjs [--dry]
// Source: docs/design-bible/reference/animation/scout-animation-sheet.png (copy of the owner's
// "Brittany Spaniel Animation Sprite Sheet-2.png"). Output: src/assets/art/characters/anim/scout-<clip>-<dir>.png
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHEET = path.join(root, 'docs/design-bible/reference/animation/scout-animation-sheet.png');
const OUT = path.join(root, 'src/assets/art/characters/anim');
const dry = process.argv.includes('--dry');

/** Frame cell in source px (drawn at exactly half, S-5) and where the paws and body centre sit in it. */
const CELL = { width: 76, height: 56 };
const STATIC_PAW_BOTTOM = 54; // last ink row of the approved static Scout (72 x 56)
const STATIC_INK_HEIGHT = 54; // and its ink height (y 1-54)

/**
 * Where each clip's rows are on the sheet. Blocks by x/y; rows inside a block run top to bottom in
 * the order given; the frame count is what the sheet holds.
 */
const BLOCKS = [
  { clip: 'idle', box: [0, 0, 440, 430], rows: ['south', 'east', 'north', 'west'], frames: [4, 4, 4, 4] },
  { clip: 'walk', box: [440, 0, 1010, 430], rows: ['south', 'east', 'north', 'west'], frames: [6, 6, 6, 6] },
  { clip: 'sniff', box: [1010, 0, 1536, 400], rows: ['south', 'east', 'west'], frames: [6, 5, 5] },
  { clip: 'sit', box: [0, 430, 770, 730], rows: ['south', 'east', 'west'], frames: [8, 8, 8] },
  { clip: 'sleep', box: [770, 490, 1536, 730], rows: ['east', 'west'], frames: [8, 8] },
  { clip: 'excited', box: [370, 730, 1160, 1024], rows: ['south', 'east', 'west'], frames: [6, 6, 6] },
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('about:blank');
const sheet64 = fs.readFileSync(SHEET).toString('base64');

const result = await page.evaluate(
  async ({ sheet64, BLOCKS, CELL, STATIC_PAW_BOTTOM, STATIC_INK_HEIGHT }) => {
    const load = async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); return i; };
    const img = await load(sheet64);
    const W = img.width, H = img.height;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
    const d = cx.getImageData(0, 0, W, H).data;
    const solid = (p) => d[p * 4 + 3] > 150;

    // connected components of solid pixels
    const lab = new Int32Array(W * H).fill(-1); const comps = [];
    for (let p0 = 0; p0 < W * H; p0++) {
      if (!solid(p0) || lab[p0] >= 0) continue;
      const id = comps.length, st = [p0]; lab[p0] = id;
      let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
      while (st.length) {
        const q = st.pop(); n++; const qx = q % W, qy = (q / W) | 0;
        if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = qx + dx, ny = qy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const nq = ny * W + nx; if (solid(nq) && lab[nq] < 0) { lab[nq] = id; st.push(nq); }
        }
      }
      comps.push({ id, n, x0, x1, y0, y1 });
    }
    // Small bits (a tail tip, the antenna) belong to the nearest big component.
    const big = comps.filter((k) => k.n >= 1200), small = comps.filter((k) => k.n < 1200 && k.n >= 25);
    const owner = new Map(big.map((k) => [k.id, k.id]));
    const near = (a, b) => Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1)) + Math.max(0, Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1));
    for (const s of small) {
      let best = null, bd = 1e9; for (const b of big) { const dd = near(s, b); if (dd < bd) { bd = dd; best = b; } }
      if (best && bd <= 14) owner.set(s.id, best.id);
    }
    const groups = new Map(big.map((k) => [k.id, { ids: new Set([k.id]) }]));
    for (const s of small) if (owner.has(s.id)) groups.get(owner.get(s.id)).ids.add(s.id);
    const frames = [...groups.values()].map((g) => { const ks = [...g.ids].map((id) => comps[id]); return { ids: g.ids, x0: Math.min(...ks.map((k) => k.x0)), x1: Math.max(...ks.map((k) => k.x1)), y0: Math.min(...ks.map((k) => k.y0)), y1: Math.max(...ks.map((k) => k.y1)) }; });

    const report = []; const strips = {};
    for (const block of BLOCKS) {
      const [bx0, by0, bx1, by1] = block.box;
      const inBox = frames.filter((f) => { const mx = (f.x0 + f.x1) / 2, my = (f.y0 + f.y1) / 2; return mx >= bx0 && mx < bx1 && my >= by0 && my < by1; });
      // rows: cluster by vertical centre
      inBox.sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1));
      const rows = [];
      for (const f of inBox) { const my = (f.y0 + f.y1) / 2; const last = rows[rows.length - 1]; if (last && my - last.my < 40) { last.fs.push(f); last.my = (last.my * (last.fs.length - 1) + my) / last.fs.length; } else rows.push({ my, fs: [f] }); }
      report.push(`${block.clip}: ${rows.length} rows (expected ${block.rows.length}): counts ${rows.map((r) => r.fs.length).join(',')} (expected ${block.frames.join(',')})`);
      rows.forEach((r, ri) => {
        const dir = block.rows[ri]; if (!dir) return;
        r.fs.sort((a, b) => a.x0 - b.x0);
        strips[`${block.clip}-${dir}`] = r.fs;
      });
    }
    // ---- scale, anchor and draw each strip ----
    // One scale per direction, from the idle frame 0 ink height to the static sprite's (so he is
    // the approved size). Frames sit on one ground row (the lowest paw in the strip), centred on
    // the body's mass so a wagging tail doesn't shift him.
    const inkH = (f) => f.y1 - f.y0 + 1;
    const scaleFor = {};
    for (const dir of ['south', 'east', 'north', 'west']) { const idle = strips[`idle-${dir}`]; if (idle) scaleFor[dir] = STATIC_INK_HEIGHT / inkH(idle[0]); }
    // East and west are the same view mirrored in the sheet's art; draw them at one size.
    if (scaleFor.east && scaleFor.west) scaleFor.east = scaleFor.west = (scaleFor.east + scaleFor.west) / 2;
    const out = {}; const needs = {};
    for (const [key, fs] of Object.entries(strips)) {
      const dir = key.split('-')[1]; const sc = scaleFor[dir];
      const ground = Math.max(...fs.map((f) => f.y1));
      const strip = document.createElement('canvas'); strip.width = CELL.width * fs.length; strip.height = CELL.height;
      const sx = strip.getContext('2d'); sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      let half = 0;
      fs.forEach((f, i) => {
        const fw = f.x1 - f.x0 + 1, fh = f.y1 - f.y0 + 1;
        // the figure alone, fully opaque, at its own size
        const fig = document.createElement('canvas'); fig.width = fw; fig.height = fh; const fx = fig.getContext('2d'); const fid = fx.createImageData(fw, fh);
        let mass = 0, mx = 0;
        for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) { const p = (f.y0 + y) * W + (f.x0 + x); if (lab[p] >= 0 && f.ids.has(lab[p])) { const q = (y * fw + x) * 4; fid.data[q] = d[p*4]; fid.data[q+1] = d[p*4+1]; fid.data[q+2] = d[p*4+2]; fid.data[q+3] = 255; mass++; mx += x; } }
        fx.putImageData(fid, 0, 0);
        const cxm = (mx / mass) * sc; // centroid in scaled px from the figure's left edge
        const dw = fw * sc, dh = fh * sc;
        const left = CELL.width / 2 - cxm, top = STATIC_PAW_BOTTOM + 1 - dh - (ground - f.y1) * sc;
        half = Math.max(half, cxm, dw - cxm);
        sx.drawImage(fig, i * CELL.width + left, top, dw, dh);
        if (left < 0 || left + dw > CELL.width || top < 0) needs[`${key}#${i}`] = { left: +left.toFixed(1), right: +(left + dw - CELL.width).toFixed(1), top: +top.toFixed(1) };
      });
      out[key] = { png: strip.toDataURL('image/png'), frames: fs.length, half: +half.toFixed(1) };
    }
    return { report, scaleFor, needs, out };
  },
  { sheet64, BLOCKS, CELL, STATIC_PAW_BOTTOM, STATIC_INK_HEIGHT },
);
console.log(result.report.join('\n'));
console.log('scale per direction', JSON.stringify(result.scaleFor));
console.log('cells overflowing:', JSON.stringify(result.needs));
console.log('max half-extent per strip (cell half = ' + CELL.width / 2 + '):', Object.entries(result.out).map(([k, v]) => k + '=' + v.half).join(' '));
if (!dry) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [k, v] of Object.entries(result.out)) fs.writeFileSync(path.join(OUT, `scout-${k}.png`), Buffer.from(v.png.split(',')[1], 'base64'));
  console.log(`wrote ${Object.keys(result.out).length} strips to ${path.relative(root, OUT)}`);
}
await browser.close();
