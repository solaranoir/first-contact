// GUG-046: turns the Redshift Observatory reference art into runtime textures.
//
//   npm run art:observatory
//
// Sources are the originals in docs/design-bible/reference/observatory/. Every output is exactly
// 2× its world display size (S-1/S-5). Like prepare-ranch-art.mjs, resampling uses Chromium's
// canvas (installed for the e2e suite), halving in steps, so no image library is needed. Outputs
// are committed; the build and CI never run this script.
//
// Some outputs are composed from several pieces (the north, south and side walls), and the
// battery's unlit state is derived from its lit one. The asset registry says which.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'docs/design-bible/reference/observatory';
const OUT = 'src/assets/art/observatory';
const OPAQUE_FROM = 248;

/** Crops in source pixels [x, y, w, h]; measured from each file's opaque bounds. */
const BOX = {
  utility: [37, 31, 1460, 928],
  station: [32, 32, 1469, 925],
  window: [41, 41, 1692, 787],
  cornerWest: [65, 13, 810, 825],
  cornerEast: [916, 13, 786, 825],
  airlock: [45, 28, 1446, 967],
  railWest: [37, 206, 860, 298],
  railEast: [1276, 206, 860, 298],
  pillar: [261, 17, 503, 1501],
  consoleDark: [163, 28, 1512, 835],
  consolePowered: [175, 27, 1509, 833],
  telescope: [92, 14, 1193, 1166],
  chart: [159, 48, 1213, 944],
  // obs-power-components: both junctions share one 288 × 404 box, centred on each, so they
  // register when the state swaps.
  junctionDamaged: [202, 10, 288, 404],
  junctionRepaired: [630, 10, 288, 404],
  battery: [48, 432, 528, 376],
  workbench: [84, 27, 1235, 1077],
  trolley: [92, 40, 1084, 1175],
  shelf: [82, 45, 1153, 1125],
  cases: [160, 37, 1155, 918],
  toolbox: [245, 13, 1059, 945],
  cableBundle: [211, 61, 1104, 937],
  diagnostic: [141, 16, 1079, 1157],
  // obs-fixture-atlas: solid pieces, used as they are.
  emergencyLight: [52, 16, 288, 372],
  hatch: [368, 56, 664, 328],
  // obs-light-dust-scuffs: soft decals on a partly removed cream matte (keyed out, see KEY).
  sandA: [308, 32, 404, 252],
  sandB: [688, 56, 448, 216],
  sandC: [1028, 48, 468, 224],
  scuffPatch: [284, 268, 692, 272],
  scuffGrid: [908, 264, 604, 280],
  poolLarge: [44, 512, 560, 252],
  poolMedium: [652, 544, 428, 200],
  windowLight: [32, 740, 584, 260],
};

/**
 * The decal sheet's soft pieces sit on a cream matte that was only partly removed (alpha up to
 * ~0.85). Colour-to-alpha against this colour recovers their real transparency and colour.
 */
const KEY = [240, 232, 228];

/** obs-structure-atlas: the structural set answering design-brief requests O-R2 to O-R7. */
const ATLAS = {
  pillarNarrow: [800, 408, 276, 264],
  pillarWide: [1100, 408, 396, 256],
  lampModule: [472, 712, 512, 276],
  // The long star panel's right-hand bays, from one steel post to its end.
  panelEnd: [452, 424, 300, 244],
  feederBroken: [376, 52, 576, 128],
  feederSpliced: [376, 252, 576, 128],
  // Matched state pairs, each drawn side by side on one sheet and registered (offsets measured).
  rackFault: [88, 20, 620, 980], // obs-relay-rack-pair; online = fault + (704, 0)
  rackOnline: [792, 20, 620, 980],
  exteriorLit: [40, 104, 804, 704], // obs-exterior-pair-compact; unlit = lit + (887, 0)
  exteriorDark: [927, 104, 804, 704],
  // obs-wall-side-strip: one 520 px repeat of the steel wall strip, cut at its cleanest seam.
  sideRepeat: [352, 793, 184, 520],
  // obs-grime-strips (grey) and obs-grime-strips-rust: wall-base grime, wall edge at the bottom
  // (horizontal) or on the right (vertical).
  grimeH: [48, 628, 1480, 172],
  grimeV: [1572, 24, 160, 816],
  rustH: [48, 640, 1476, 160],
  rustV: [1584, 24, 144, 812],
  emergencyGlow: [1024, 884, 308, 112],
};

/**
 * Each job: out (file name), size [w, h] in pixels, and parts drawn in order. A part is
 * { src, box, x, y, w, h, flipX, flipY } in output pixels; `tileY` repeats it down to the bottom edge.
 * `mirrorTile` makes a seamless tile from a plain crop by mirroring it 2 × 2.
 */
function jobs() {
  const N = 192; // north wall height in pixels (96 units)
  const w = (box, h) => (box[2] / box[3]) * h;
  // North wall, 960 × 96: corner, utility wall, wall station, moon window (centred); east of the
  // window, the atlas lamp module and the end of the long star panel, then the other corner.
  // Neighbours overlap slightly at their steel posts; the window sits on top.
  const win = w(BOX.window, N);
  const winX = 960 - win / 2;
  const cw = w(BOX.cornerWest, N);
  const ce = w(BOX.cornerEast, N);
  const st = w(BOX.station, N);
  const ut = w(BOX.utility, N);
  const stationWestX = winX + 12 - st;
  const stationEastX = winX + win - 12;
  const utilWestX = (cw + stationWestX - ut) / 2;
  const lamp = w(ATLAS.lampModule, N);
  const panel = w(ATLAS.panelEnd, N);
  const north = [
    { src: 'obs-wall-corners-inside', box: BOX.cornerWest, x: 0, y: 0, w: cw, h: N },
    { src: 'obs-wall-corners-inside', box: BOX.cornerEast, x: 1920 - ce, y: 0, w: ce, h: N },
    { src: 'obs-wall-utility', box: BOX.utility, x: utilWestX, y: 0, w: ut, h: N },
    { src: 'obs-structure-atlas', box: ATLAS.panelEnd, x: 1920 - ce + 6 - panel, y: 0, w: panel, h: N },
    { src: 'obs-wall-station', box: BOX.station, x: stationWestX, y: 0, w: st, h: N },
    { src: 'obs-structure-atlas', box: ATLAS.lampModule, x: stationEastX, y: 0, w: lamp, h: N },
    { src: 'obs-moon-window', box: BOX.window, x: winX, y: 0, w: win, h: N },
  ];

  // South wall, 960 × 64: guard-rail segments either side of the airlock door.
  const S = 128;
  const railH = 100;
  const railW = w(BOX.railWest, railH);
  const lock = w(BOX.airlock, S);
  const lockX = 960 - lock / 2;
  const westSeq = ['railWest', 'railEast', 'railWest'];
  const eastSeq = ['railEast', 'railWest', 'railEast'];
  const south = [
    ...westSeq.map((k, i) => ({ src: 'obs-guardrail-gate', box: BOX[k], x: lockX + 4 - (railW - 8) * (3 - i) - 8, y: S - railH, w: railW, h: railH })),
    ...eastSeq.map((k, i) => ({ src: 'obs-guardrail-gate', box: BOX[k], x: lockX + lock - 4 + (railW - 8) * i, y: S - railH, w: railW, h: railH })),
    { src: 'obs-airlock-portal', box: BOX.airlock, x: lockX, y: 0, w: lock, h: S },
  ];

  const fit = (src, box, size) => ({ size, parts: [{ src, box, x: 0, y: 0, w: size[0], h: size[1] }] });

  return [
    { out: 'obs-floor', size: [512, 512], parts: [{ src: 'obs-floor-slate', box: [0, 0, 1254, 1254], x: 0, y: 0, w: 512, h: 512 }] },
    // Walkway: the plain plate between the crosswalk's hazard stripes, full height (the source
    // already tiles vertically). Its last 40 source columns are cross-faded into the first, so it
    // also tiles across. 234 × 1254 source pixels = 48 × 256 units.
    { out: 'obs-walkway', size: [96, 512], wrapX: 40, parts: [{ src: 'obs-walkway-crosswalk', box: [490, 0, 274, 1254], x: 0, y: 0, w: 112, h: 512 }] },
    { out: 'obs-wall-north', size: [1920, N], parts: north },
    { out: 'obs-wall-south', size: [1920, S], parts: south },
    // Side wall (S3): the steel wall strip, one repeat tiled down the wall.
    { out: 'obs-wall-side', size: [160, 1216], parts: [{ src: 'obs-wall-side-strip', box: ATLAS.sideRepeat, x: 0, y: 0, w: 160, h: 452, tileY: true }] },
    { out: 'obs-pillar-north', ...fit('obs-structure-atlas', ATLAS.pillarNarrow, [192, 184]) },
    { out: 'obs-pillar-south', ...fit('obs-structure-atlas', ATLAS.pillarWide, [256, 164]) },
    { out: 'obs-feeder-broken', ...fit('obs-structure-atlas', ATLAS.feederBroken, [320, 72]) },
    { out: 'obs-feeder-spliced', ...fit('obs-structure-atlas', ATLAS.feederSpliced, [320, 72]) },
    // E1: the observatory seen from the Badlands, unlit and lit, on one registered canvas,
    // at three-quarter scale so it reads as further away.
    { out: 'obs-exterior-dark', ...fit('obs-exterior-pair-compact', ATLAS.exteriorDark, [288, 252]) },
    { out: 'obs-exterior-lit', ...fit('obs-exterior-pair-compact', ATLAS.exteriorLit, [288, 252]) },
    // T6: wall-base grime. North is the horizontal strip flipped (its wall edge at the top).
    { out: 'obs-grime-south', ...fit('obs-grime-strips', ATLAS.grimeH, [376, 44]) },
    { out: 'obs-grime-north', size: [376, 44], parts: [{ src: 'obs-grime-strips', box: ATLAS.grimeH, x: 0, y: 0, w: 376, h: 44, flipY: true }] },
    { out: 'obs-grime-side', ...fit('obs-grime-strips', ATLAS.grimeV, [44, 224]) },
    { out: 'obs-grime-rust', ...fit('obs-grime-strips-rust', ATLAS.rustH, [376, 40]) },
    { out: 'obs-emergency-glow', ...fit('obs-structure-atlas', ATLAS.emergencyGlow, [192, 70]) },
    { out: 'obs-console-dark', ...fit('obs-console-dark', BOX.consoleDark, [320, 176]) },
    { out: 'obs-console-powered', ...fit('obs-console-powered', BOX.consolePowered, [320, 176]) },
    { out: 'obs-telescope', ...fit('obs-telescope', BOX.telescope, [152, 148]) },
    { out: 'obs-relay-rack', ...fit('obs-relay-rack-pair', ATLAS.rackFault, [132, 208]) },
    { out: 'obs-relay-rack-online', ...fit('obs-relay-rack-pair', ATLAS.rackOnline, [132, 208]) },
    { out: 'obs-star-chart', ...fit('obs-star-chart-table', BOX.chart, [192, 150]) },
    { out: 'obs-junction-damaged', ...fit('obs-power-components', BOX.junctionDamaged, [112, 156]) },
    { out: 'obs-junction-repaired', ...fit('obs-power-components', BOX.junctionRepaired, [112, 156]) },
    { out: 'obs-battery-lit', ...fit('obs-power-components', BOX.battery, [168, 120]) },
    // Derived unpowered state: the amber cell windows and lamps dimmed to dark glass.
    { out: 'obs-battery-dark', unlight: true, ...fit('obs-power-components', BOX.battery, [168, 120]) },
    { out: 'obs-workbench', ...fit('obs-workbench', BOX.workbench, [192, 168]) },
    { out: 'obs-trolley', ...fit('obs-trolley', BOX.trolley, [104, 112]) },
    { out: 'obs-utility-shelf', ...fit('obs-utility-shelf', BOX.shelf, [160, 156]) },
    { out: 'obs-equipment-cases', ...fit('obs-equipment-cases', BOX.cases, [96, 76]) },
    { out: 'obs-toolbox', ...fit('obs-toolbox', BOX.toolbox, [64, 56]) },
    { out: 'obs-cable-bundle', ...fit('obs-cable-bundle', BOX.cableBundle, [72, 60]) },
    { out: 'obs-diagnostic-instrument', ...fit('obs-diagnostic-instrument', BOX.diagnostic, [52, 56]) },
    { out: 'obs-emergency-light', ...fit('obs-fixture-atlas', BOX.emergencyLight, [48, 62]) },
    { out: 'obs-floor-hatch', ...fit('obs-fixture-atlas', BOX.hatch, [144, 72]) },
    ...[
      ['obs-sand-a', 'sandA', [176, 110]],
      ['obs-sand-b', 'sandB', [192, 92]],
      ['obs-sand-c', 'sandC', [192, 92]],
      ['obs-scuff-patch', 'scuffPatch', [224, 88]],
      ['obs-scuff-grid', 'scuffGrid', [192, 88]],
      ['obs-light-pool-large', 'poolLarge', [480, 216]],
      ['obs-light-pool-medium', 'poolMedium', [176, 82]],
      ['obs-window-light', 'windowLight', [288, 128]],
    ].map(([out, box, size]) => ({ out, size, parts: [{ src: 'obs-light-dust-scuffs', box: BOX[box], key: KEY, x: 0, y: 0, w: size[0], h: size[1] }] })),
  ];
}

async function main() {
  const only = process.argv[2];
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const cache = {};
  const source = (name) => (cache[name] ??= fs.readFileSync(path.join(SRC, `${name}.png`)).toString('base64'));
  fs.mkdirSync(OUT, { recursive: true });

  for (const job of jobs()) {
    if (only && job.out !== only) continue;
    const names = [...new Set(job.parts.map((p) => p.src))];
    const sources = Object.fromEntries(names.map((n) => [n, source(n)]));
    const dataUrl = await page.evaluate(
      async ({ job, sources, opaqueFrom }) => {
        const images = {};
        for (const [name, b64] of Object.entries(sources)) {
          const img = new Image();
          img.src = `data:image/png;base64,${b64}`;
          await img.decode();
          images[name] = img;
        }
        /** Crop, then halve in steps and finish with one high-quality resample. */
        const resample = (img, [bx, by, bw, bh], w, h, key) => {
          let c = document.createElement('canvas');
          c.width = bw;
          c.height = bh;
          c.getContext('2d').drawImage(img, bx, by, bw, bh, 0, 0, bw, bh);
          if (key) {
            // Colour-to-alpha: how far each pixel is from the matte sets its opacity, and its colour
            // is un-mixed from the matte.
            const cg = c.getContext('2d');
            const id = cg.getImageData(0, 0, bw, bh);
            const d = id.data;
            for (let i = 0; i < d.length; i += 4) {
              let a = 0;
              for (let ch = 0; ch < 3; ch++) {
                const v = d[i + ch], k = key[ch];
                a = Math.max(a, v < k ? (k - v) / k : (v - k) / (255 - k));
              }
              a = Math.min(1, a * 1.15);
              if (a > 0.001) for (let ch = 0; ch < 3; ch++) d[i + ch] = Math.max(0, Math.min(255, Math.round(key[ch] + (d[i + ch] - key[ch]) / a)));
              d[i + 3] = Math.round(d[i + 3] * a);
            }
            cg.putImageData(id, 0, 0);
          }
          while (c.width / 2 >= w && c.height / 2 >= h) {
            const n = document.createElement('canvas');
            n.width = Math.round(c.width / 2);
            n.height = Math.round(c.height / 2);
            const g = n.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(c, 0, 0, n.width, n.height);
            c = n;
          }
          const o = document.createElement('canvas');
          o.width = Math.max(1, Math.round(w));
          o.height = Math.max(1, Math.round(h));
          const g = o.getContext('2d');
          g.imageSmoothingQuality = 'high';
          g.drawImage(c, 0, 0, o.width, o.height);
          return o;
        };

        const [W, H] = job.size;
        const out = document.createElement('canvas');
        // wrapX draws its one part wider than the output first, then folds the overhang back.
        out.width = job.wrapX ? job.parts[0].w : W;
        out.height = H;
        const g = out.getContext('2d');
        g.imageSmoothingQuality = 'high';

        for (const p of job.parts) {
          const piece = resample(images[p.src], p.box, p.w, p.h, p.key);
          const ys = p.tileY ? Array.from({ length: Math.ceil((H - p.y) / (piece.height - 2)) }, (_, i) => p.y + i * (piece.height - 2)) : [p.y];
          for (const y of ys) {
            g.save();
            if (p.flipX) {
              g.translate(Math.round(p.x) + piece.width, 0);
              g.scale(-1, 1);
              g.drawImage(piece, 0, Math.round(y));
            } else if (p.flipY) {
              g.translate(0, Math.round(y) + piece.height);
              g.scale(1, -1);
              g.drawImage(piece, Math.round(p.x), 0);
            } else {
              g.drawImage(piece, Math.round(p.x), Math.round(y));
            }
            g.restore();
          }
        }

        if (job.wrapX) {
          // The part was drawn wider than the output; fade its overhang into the left edge.
          const [{ w }] = job.parts;
          const src = g.getImageData(0, 0, w, H).data;
          const res = g.getImageData(0, 0, W, H);
          const overhang = w - W;
          for (let y = 0; y < H; y++) {
            for (let x = 0; x < overhang; x++) {
              const k = x / overhang;
              const o = (y * W + x) * 4;
              const s = (y * w + W + x) * 4;
              for (let c = 0; c < 4; c++) res.data[o + c] = Math.round(src[s + c] * (1 - k) + res.data[o + c] * k);
            }
          }
          out.width = W;
          g.putImageData(res, 0, 0);
        }

        const data = g.getImageData(0, 0, W, H);
        if (job.unlight) {
          // Glowing amber (bright, warm, little blue) becomes dark smoked glass.
          const d = data.data;
          for (let i = 0; i < d.length; i += 4) {
            const [r, gr, b] = [d[i], d[i + 1], d[i + 2]];
            const glow = Math.max(0, Math.min(1, (r - 150) / 60)) * Math.max(0, Math.min(1, (r - b - 90) / 60)) * (gr > 90 ? 1 : 0);
            if (glow > 0) {
              d[i] = Math.round(r * (1 - glow) + 52 * glow);
              d[i + 1] = Math.round(gr * (1 - glow) + 58 * glow);
              d[i + 2] = Math.round(b * (1 - glow) + 60 * glow);
            }
          }
        }
        for (let i = 3; i < data.data.length; i += 4) if (data.data[i] >= opaqueFrom) data.data[i] = 255;
        g.putImageData(data, 0, 0);
        return out.toDataURL('image/png');
      },
      { job, sources, opaqueFrom: OPAQUE_FROM },
    );
    const file = path.join(OUT, `${job.out}.png`);
    fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`${file}  ${job.size[0]}x${job.size[1]}`);
  }
  await browser.close();
}

await main();
