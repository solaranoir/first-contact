// GUG-055: cuts the collectibles sheet into runtime PNGs.
//
//   npm run art:collectibles
//
// Source: docs/design-bible/reference/collectibles/collectibles-sheet.png (a copy of the owner's
// sheet; the original stays in the repo root). The sheet has 7 patches, 10 stamps, 7 postcards and
// a postcard back on a soft, partly transparent ground. Each piece is found as a connected shape
// (alpha above SOLID, joined across small gaps such as loose thread), kept with its own soft alpha
// and nothing from its neighbours, and resampled by halving steps to exactly 2× its display size.
// Outputs are committed; the build and CI never run this.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'docs/design-bible/reference/collectibles/collectibles-sheet.png';
const OUT = 'src/assets/art/collectibles';

// Reading order on the sheet, row by row, is the order of these names.
const ROWS = [
  ['patch-signal-wrangler', 'patch-frontier-engineer', 'patch-standing-wave-homestead', 'patch-redshift-badlands-expedition', 'patch-redshift-observatory-restored', 'patch-meridian-reconnected', 'patch-a-quiet-frontier'],
  // Stamp scenes left to right: tower, dish, flowers, mesa, crystal, paw print, radio, dome, yucca, stars.
  ['stamp-signal-7113', 'stamp-relay-channel-b', 'stamp-ending-reconnect', 'stamp-observatory-bearing', 'stamp-standing-wave-upgraded', 'stamp-buried-conduit', 'stamp-ranch-radio-log', 'stamp-observatory-powered', 'stamp-ending-isolate', 'stamp-beyond-the-line'],
  ['postcard-standing-wave-dusk', 'postcard-redshift-badlands', 'postcard-moon-window', 'postcard-wayfarer-in-flight'],
  ['postcard-radio-porch-night', 'postcard-three-lamps', 'postcard-a-quiet-frontier', 'postcard-back'],
];

/** The canvas for each kind, with an empty margin where the piece should not touch the edge. */
const FIT = {
  patch: { width: 192, height: 192, margin: 6 },
  stamp: { width: 80, height: 96, margin: 0 },
  postcard: { width: 400, height: 280, margin: 0 },
};
/** The sheet's ground is a pale, partly transparent wash (alpha about 80 to 190); the art is opaque. */
const SOLID = 224;
/** The patches touch their neighbours: each is cut at the narrowest column near its tangent. */
const PATCH_ROW_HEIGHT = 276;
const PATCH_CUTS = [246, 466, 673, 905, 1116, 1322];
/** Erosion passes (pixels) that separate pieces which touch; the growth restores the edge. */
const JOIN = 12;

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  fs.mkdirSync(OUT, { recursive: true });
  const b64 = fs.readFileSync(SRC).toString('base64');
  const pieces = await page.evaluate(
    async ({ b64, rows, fit, solid, join, cuts, rowHeight }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const W = img.width, H = img.height;
      const src = document.createElement('canvas');
      src.width = W; src.height = H;
      const sg = src.getContext('2d');
      sg.drawImage(img, 0, 0);
      const { data } = sg.getImageData(0, 0, W, H);
      const solidAt = (i) => data[i * 4 + 3] > solid;

      // Find the pieces: erode the opaque mask so thin bridges (patches touching at a point,
      // speckle between postcards) break, label the cores, then grow each label back over its
      // own opaque pixels.
      let mask = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) mask[i] = solidAt(i) ? 1 : 0;
      // Cut the patch row where neighbours touch.
      for (const guess of cuts) {
        let best = guess, bestCount = Infinity;
        for (let x = guess - 15; x <= guess + 15; x++) {
          let n = 0;
          for (let y = 0; y < rowHeight; y++) n += mask[y * W + x];
          if (n < bestCount) { bestCount = n; best = x; }
        }
        for (let y = 0; y < rowHeight; y++) for (let x = best - 1; x <= best + 1; x++) mask[y * W + x] = 0;
      }
      let core = mask;
      for (let pass = 0; pass < join; pass++) {
        const n = new Uint8Array(W * H);
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
          const i = y * W + x;
          if (core[i] && core[i - 1] && core[i + 1] && core[i - W] && core[i + W] && core[i - W - 1] && core[i - W + 1] && core[i + W - 1] && core[i + W + 1]) n[i] = 1;
        }
        core = n;
      }
      const label = new Int32Array(W * H);
      const sizes = [0];
      let next = 0;
      const stack = [];
      for (let s = 0; s < W * H; s++) {
        if (!core[s] || label[s]) continue;
        next++;
        let area = 0;
        stack.push(s); label[s] = next;
        while (stack.length) {
          const p = stack.pop();
          area++;
          const x = p % W;
          if (x > 0 && core[p - 1] && !label[p - 1]) { label[p - 1] = next; stack.push(p - 1); }
          if (x < W - 1 && core[p + 1] && !label[p + 1]) { label[p + 1] = next; stack.push(p + 1); }
          if (p >= W && core[p - W] && !label[p - W]) { label[p - W] = next; stack.push(p - W); }
          if (p < W * H - W && core[p + W] && !label[p + W]) { label[p + W] = next; stack.push(p + W); }
        }
        sizes[next] = area;
      }
      // Small cores are specks: drop them.
      for (let i = 0; i < W * H; i++) if (label[i] && sizes[label[i]] < 1500) label[i] = 0;
      // Grow each label back over opaque pixels, nearest first, as far as the erosion took away.
      let frontier = [];
      for (let i = 0; i < W * H; i++) if (label[i]) frontier.push(i);
      for (let step = 0; step < join && frontier.length; step++) {
        const nextFrontier = [];
        for (const p of frontier) {
          const x = p % W;
          const around = [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p >= W ? p - W : -1, p < W * H - W ? p + W : -1];
          for (const q of around) if (q >= 0 && mask[q] && !label[q]) { label[q] = label[p]; nextFrontier.push(q); }
        }
        frontier = nextFrontier;
      }
      const boxes = new Map();
      for (let i = 0; i < W * H; i++) {
        const l = label[i];
        if (!l) continue;
        const x = i % W, y = (i - x) / W;
        const c = boxes.get(l) ?? { id: l, x0: W, y0: H, x1: -1, y1: -1, area: 0 };
        if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
        c.area++;
        boxes.set(l, c);
      }
      const comps = [...boxes.values()].filter((c) => c.area > 4000);

      // Rows by vertical centre, then left to right.
      comps.sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
      const wanted = rows.flat().length;
      if (comps.length !== wanted) return { error: `found ${comps.length} pieces, expected ${wanted}: ` + comps.map((c) => `[${c.x0},${c.y0} ${c.x1 - c.x0 + 1}x${c.y1 - c.y0 + 1}]`).join(' ') };
      const grouped = [];
      let at = 0;
      for (const row of rows) {
        grouped.push(comps.slice(at, at + row.length).sort((a, b) => a.x0 - b.x0));
        at += row.length;
      }

      const out = [];
      grouped.forEach((row, r) => row.forEach((c, i) => {
        const name = rows[r][i];
        const kind = name.startsWith('patch') ? 'patch' : name.startsWith('stamp') ? 'stamp' : 'postcard';
        const f = fit[kind];
        const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1;
        // The piece alone, with its own alpha: pixels of other pieces are cleared.
        let cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const cg = cv.getContext('2d');
        const id = sg.getImageData(c.x0, c.y0, w, h);
        const keep = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const k = label[(c.y0 + y) * W + (c.x0 + x)] === c.id && id.data[(y * w + x) * 4 + 3] >= solid;
          keep[y * w + x] = k ? 1 : 0;
        }
        // Opaque inside, and a 3 × 3 average on the pixels kept: a soft edge that never grows outward.
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!keep[i]) { id.data[i * 4 + 3] = 0; continue; }
          let n = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < w && yy < h && keep[yy * w + xx]) n++;
          }
          id.data[i * 4 + 3] = Math.round((255 * n) / 9);
        }
        cg.putImageData(id, 0, 0);
        // Every piece ends on its canonical canvas (patch 192², stamp 80×96, postcard 400×280),
        // centred, kept in proportion, with transparent padding where the shapes differ.
        const tw = f.width, th = f.height;
        const s = Math.min((tw - 2 * f.margin) / w, (th - 2 * f.margin) / h);
        const dw = Math.round(w * s), dh = Math.round(h * s);
        // Halve while at least twice the target, then the last resample.
        let cur = cv;
        while (cur.width / 2 >= dw && cur.height / 2 >= dh) {
          const n = document.createElement('canvas');
          n.width = Math.ceil(cur.width / 2); n.height = Math.ceil(cur.height / 2);
          const g = n.getContext('2d'); g.imageSmoothingQuality = 'high';
          g.drawImage(cur, 0, 0, n.width, n.height);
          cur = n;
        }
        const fin = document.createElement('canvas');
        fin.width = tw; fin.height = th;
        const fg = fin.getContext('2d'); fg.imageSmoothingQuality = 'high';
        fg.drawImage(cur, Math.round((tw - dw) / 2), Math.round((th - dh) / 2), dw, dh);
        out.push({ name, kind, width: tw, height: th, source: { x: c.x0, y: c.y0, w, h }, data: fin.toDataURL('image/png').split(',')[1] });
      }));
      return { out };
    },
    { b64, rows: ROWS, fit: FIT, solid: SOLID, join: JOIN, cuts: PATCH_CUTS, rowHeight: PATCH_ROW_HEIGHT },
  );
  await browser.close();
  if (pieces.error) throw new Error(pieces.error);
  const sizes = {};
  for (const p of pieces.out) {
    fs.writeFileSync(path.join(OUT, `${p.name}.png`), Buffer.from(p.data, 'base64'));
    sizes[p.name] = `${p.width}x${p.height}`;
    console.log(`${p.name}: ${p.width}x${p.height} from ${p.source.w}x${p.source.h} at ${p.source.x},${p.source.y}`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
