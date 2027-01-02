// GUG-042: turns the owner's four cowgirl animation sheets into runtime strips.
//
//   npm run art:anim          (writes src/assets/art/characters/anim/)
//   npm run art:anim -- --dry (prints the measurements only)
//
// Each sheet (docs/design-bible/reference/animation/cowgirl-<direction>-sheet.png) is one row of
// frames for a direction. The generator left red and olive fringe pixels around every figure, so:
//   1. each frame is the connected shape of the figure (alpha > 150, 8-neighbour): everything else
//      is dropped, with the figure's own pixels made fully opaque;
//   2. every frame of a direction is scaled by one factor, chosen so the first idle frame is as tall
//      as the approved static sprite (A-1), or the tallest frame fits the cell if that is smaller,
//      so the figure keeps its size and the motion its range;
//   3. frames are placed in a fixed cell: the head/shoulder line centred, the soles on row 91 (the
//      same ground line as the static sprite), so the game's origin and shadow keep working;
//   4. sage and orbit recolour the jacket only, through a lightness ramp learned from the approved
//      static sprites (the neckerchief, cuffs, hair and boots are untouched);
//   5. one strip per clip, direction and outfit: frames left to right, exactly 2× the display size.
// Outputs are committed, so the build and CI never run this script. Chromium's canvas does the
// pixel work (already installed for the e2e suite), so no image library is needed.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'docs/design-bible/reference/animation';
const STATIC = 'src/assets/art/characters';
const OUT = 'src/assets/art/characters/anim';
const DRY = process.argv.includes('--dry');

/** Must match src/content/assets/characterAnimation.ts (a unit test checks the PNG sizes). */
const CELL = { width: 60, height: 92 };
const DIRECTIONS = ['south', 'east', 'north', 'west'];
const OUTFITS = ['rust', 'sage', 'orbit'];
/** Frame ranges in each sheet (the west sheet has a 7-frame run, so its later clips sit 2 frames on). */
const CLIPS = {
  south: { idle: [0, 3], walk: [4, 9], use: [15, 19], crouch: [20, 24] },
  east: { idle: [0, 3], walk: [4, 9], use: [15, 19], crouch: [20, 24] },
  north: { idle: [0, 3], walk: [4, 9], use: [15, 19], crouch: [20, 24] },
  west: { idle: [0, 3], walk: [4, 9], use: [17, 21], crouch: [22, 26] },
};
const SHEET_FRAMES = { south: 25, east: 25, north: 25, west: 27 };

const b64 = (file) => fs.readFileSync(file).toString('base64');
const sheets = Object.fromEntries(DIRECTIONS.map((d) => [d, b64(path.join(SRC, `cowgirl-${d}-sheet.png`))]));
const statics = Object.fromEntries(
  OUTFITS.flatMap((o) => DIRECTIONS.map((d) => [`${o}-${d}`, b64(path.join(STATIC, `cowgirl-${o}-${d}.png`))])),
);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('about:blank');

const result = await page.evaluate(
  async ({ sheets, statics, CELL, DIRECTIONS, OUTFITS, CLIPS, SHEET_FRAMES }) => {
    const load = async (data) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0);
      return { c, x, w: img.width, h: img.height, id: x.getImageData(0, 0, img.width, img.height) };
    };
    const toHsl = (r, g, b) => {
      r /= 255; g /= 255; b /= 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
      let h = 0, s = 0;
      if (mx !== mn) {
        const d = mx - mn;
        s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
        h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
        h *= 60;
      }
      return [h, s, l];
    };
    const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

    // ---- the jacket: which colours, and the lightness ramp for each outfit ----
    // In the new frames the jacket is a muted rust (hue 12-22, medium saturation), the neckerchief a
    // brighter, more vivid red (measured on all four directions), and the hair a browner hue (21+) or
    // darker. The neckerchief, cuffs, hair and boots must keep their colours in every outfit. The
    // ramps come from the approved static sprites: the pixels that differ between rust and both other
    // outfits are the jacket, and their lightness picks the target colour (shading is kept).
    const BIN = 0.02, NB = 51;
    const ramps = {};
    const acc = { sage: Array.from({ length: NB }, () => [0, 0, 0, 0]), orbit: Array.from({ length: NB }, () => [0, 0, 0, 0]) };
    for (const d of DIRECTIONS) {
      const R = (await load(statics[`rust-${d}`])).id, S = (await load(statics[`sage-${d}`])).id, O = (await load(statics[`orbit-${d}`])).id;
      for (let i = 0; i < R.width * R.height; i++) {
        if (R.data[i * 4 + 3] < 200) continue;
        const hr = toHsl(R.data[i * 4], R.data[i * 4 + 1], R.data[i * 4 + 2]);
        const hs = toHsl(S.data[i * 4], S.data[i * 4 + 1], S.data[i * 4 + 2]);
        const ho = toHsl(O.data[i * 4], O.data[i * 4 + 1], O.data[i * 4 + 2]);
        const jacket = hueDist(hr[0], hs[0]) > 30 && hueDist(hr[0], ho[0]) > 30 && hr[1] > 0.2;
        if (!jacket) continue;
        const bin = Math.min(NB - 1, Math.round(hr[2] / BIN));
        for (const [name, D] of [['sage', S], ['orbit', O]]) { const a = acc[name][bin]; a[0] += D.data[i * 4]; a[1] += D.data[i * 4 + 1]; a[2] += D.data[i * 4 + 2]; a[3]++; }
      }
    }
    for (const name of ['sage', 'orbit']) {
      const raw = acc[name].map((a) => (a[3] >= 3 ? [a[0] / a[3], a[1] / a[3], a[2] / a[3]] : null));
      ramps[name] = raw.map((v, i) => {
        if (v) return v;
        let best = null, bd = 99;
        raw.forEach((w, j) => { if (w && Math.abs(i - j) < bd) { bd = Math.abs(i - j); best = w; } });
        return best;
      });
    }
    /**
     * Jacket mask for one strip: the jacket's colours, less the neckerchief, smoothed. The
     * neckerchief shares the jacket's reds in some views, so it is found by position as well: vivid
     * red close to the neck line (21-40 px below the top of that frame's figure, within 15 px of the
     * head/shoulder centre the frames are aligned to).
     */
    const jacketMask = (dd, w, h, cellW) => {
      const m = new Uint8Array(w * h);
      const frames = Math.round(w / cellW);
      const tops = [];
      for (let f = 0; f < frames; f++) {
        let top = h;
        for (let y = 0; y < h && top === h; y++) for (let x = 0; x < cellW; x++) if (dd[(y * w + f * cellW + x) * 4 + 3] > 0) { top = y; break; }
        tops.push(top);
      }
      for (let p = 0; p < w * h; p++) {
        if (dd[p * 4 + 3] === 0) continue;
        const [hh, ss, ll] = toHsl(dd[p * 4], dd[p * 4 + 1], dd[p * 4 + 2]);
        if (!(hh >= 12.5 && hh <= 22 && ss >= 0.4 && ss <= 0.95 && ll >= 0.22 && ll <= 0.56)) continue;
        const x = p % w, y = (p / w) | 0, f = Math.floor(x / cellW), lx = x - f * cellW;
        const vivid = hh < 17.5 && ss >= 0.58 && ll >= 0.3;
        const nearNeck = y >= tops[f] + 21 && y <= tops[f] + 40 && Math.abs(lx - cellW / 2) <= 15;
        m[p] = vivid && nearNeck ? 0 : 1;
      }
      // 3x3 majority: fills speckle inside the jacket and drops stray hits elsewhere
      const sm = new Uint8Array(w * h);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (dd[p * 4 + 3] === 0) continue;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n += m[p + dy * w + dx];
        sm[p] = n >= 5 ? 1 : 0;
      }
      return sm;
    };

    // ---- static sprite size per direction ----
    const staticBox = {};
    for (const d of DIRECTIONS) {
      const R = (await load(statics[`rust-${d}`])).id;
      let t = 1e9, b = 0;
      for (let y = 0; y < R.height; y++) for (let x = 0; x < R.width; x++) if (R.data[(y * R.width + x) * 4 + 3] > 128) { t = Math.min(t, y); b = Math.max(b, y); }
      staticBox[d] = { top: t, bottom: b, height: b - t + 1 };
    }

    // ---- frames per direction ----
    const out = { report: {}, strips: {} };
    for (const d of DIRECTIONS) {
      const sheet = await load(sheets[d]);
      const { w: W, h: H } = sheet, data = sheet.id.data;
      const solid = new Uint8Array(W * H);
      for (let p = 0; p < W * H; p++) solid[p] = data[p * 4 + 3] > 150 ? 1 : 0;
      const lab = new Int32Array(W * H).fill(-1);
      const comps = [];
      for (let p = 0; p < W * H; p++) {
        if (!solid[p] || lab[p] >= 0) continue;
        const id = comps.length, st = [p], px = [];
        lab[p] = id;
        let x0 = W, x1 = 0, y0 = H, y1 = 0;
        while (st.length) {
          const q = st.pop(); px.push(q);
          const qx = q % W, qy = (q / W) | 0;
          if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = qx + dx, ny = qy + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const nq = ny * W + nx;
            if (solid[nq] && lab[nq] < 0) { lab[nq] = id; st.push(nq); }
          }
        }
        comps.push({ px, x0, x1, y0, y1 });
      }
      const frames = comps.filter((c) => c.px.length > 3000).sort((a, b) => a.x0 - b.x0);
      if (frames.length !== SHEET_FRAMES[d]) throw new Error(`${d}: expected ${SHEET_FRAMES[d]} frames, found ${frames.length}`);
      // the figure alone, on its own canvas
      const cutouts = frames.map((f) => {
        const w = f.x1 - f.x0 + 1, h = f.y1 - f.y0 + 1;
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); const id = x.createImageData(w, h);
        for (const q of f.px) { const qx = (q % W) - f.x0, qy = ((q / W) | 0) - f.y0, o = (qy * w + qx) * 4, s = q * 4; id.data[o] = data[s]; id.data[o + 1] = data[s + 1]; id.data[o + 2] = data[s + 2]; id.data[o + 3] = 255; }
        x.putImageData(id, 0, 0);
        return { c, w, h };
      });
      const idle0 = cutouts[CLIPS[d].idle[0]];
      // Match the static sprite's height, unless a frame in use stands taller than the cell allows.
      const usedTallest = Math.max(...Object.values(CLIPS[d]).flatMap(([a, b]) => cutouts.slice(a, b + 1).map((c) => c.h)));
      const scale = Math.min(staticBox[d].height / idle0.h, CELL.height / usedTallest);
      const placed = cutouts.map((cut) => {
        const w = Math.max(1, Math.round(cut.w * scale)), h = Math.max(1, Math.round(cut.h * scale));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
        x.drawImage(cut.c, 0, 0, w, h);
        // anchor: the centre of the head and shoulders (top third), which stays put while legs swing
        const id = x.getImageData(0, 0, w, h); let lo = w, hi = 0;
        for (let y = 0; y < Math.ceil(h * 0.3); y++) for (let xx = 0; xx < w; xx++) if (id.data[(y * w + xx) * 4 + 3] > 128) { lo = Math.min(lo, xx); hi = Math.max(hi, xx); }
        return { c, w, h, anchor: (lo + hi) / 2 };
      });
      // measurements
      let needLeft = 0, needRight = 0, tallest = 0;
      for (const p of placed) { needLeft = Math.max(needLeft, p.anchor); needRight = Math.max(needRight, p.w - p.anchor); tallest = Math.max(tallest, p.h); }
      out.report[d] = { frames: frames.length, scale: +scale.toFixed(4), staticHeight: staticBox[d].height, tallest, needLeft: +needLeft.toFixed(1), needRight: +needRight.toFixed(1), cellHalf: CELL.width / 2 };
      if (tallest > CELL.height) throw new Error(`${d}: a frame is ${tallest}px tall, over the ${CELL.height}px cell`);
      if (needLeft > CELL.width / 2 + 0.5 || needRight > CELL.width / 2 + 0.5) throw new Error(`${d}: frames need ${needLeft.toFixed(1)} / ${needRight.toFixed(1)} px either side, over the ${CELL.width / 2}px half-cell`);

      // strips, per outfit
      for (const outfit of OUTFITS) {
        for (const [clip, [a, b]] of Object.entries(CLIPS[d])) {
          const n = b - a + 1;
          const strip = document.createElement('canvas'); strip.width = n * CELL.width; strip.height = CELL.height;
          const sx = strip.getContext('2d', { willReadFrequently: true });
          for (let i = 0; i < n; i++) {
            const p = placed[a + i];
            sx.drawImage(p.c, Math.round(i * CELL.width + CELL.width / 2 - p.anchor), CELL.height - p.h);
          }
          if (outfit !== 'rust') {
            const id = sx.getImageData(0, 0, strip.width, strip.height), dd = id.data;
            const mask = jacketMask(dd, strip.width, strip.height, CELL.width);
            for (let p = 0; p < mask.length; p++) {
              if (!mask[p]) continue;
              const i = p * 4;
              const l = toHsl(dd[i], dd[i + 1], dd[i + 2])[2];
              const rgb = ramps[outfit][Math.min(NB - 1, Math.round(l / BIN))];
              dd[i] = rgb[0]; dd[i + 1] = rgb[1]; dd[i + 2] = rgb[2];
            }
            sx.putImageData(id, 0, 0);
          }
          out.strips[`cowgirl-${outfit}-${clip}-${d}.png`] = strip.toDataURL('image/png').split(',')[1];
        }
      }
    }
    return out;
  },
  { sheets, statics, CELL, DIRECTIONS, OUTFITS, CLIPS, SHEET_FRAMES },
);

for (const [d, r] of Object.entries(result.report)) console.log(d.padEnd(6), JSON.stringify(r));
if (!DRY) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, data] of Object.entries(result.strips)) fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
  console.log(`wrote ${Object.keys(result.strips).length} strips to ${OUT}`);
}
await browser.close();
