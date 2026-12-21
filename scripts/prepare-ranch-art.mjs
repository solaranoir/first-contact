// GUG-037: turns the approved GUG-036 reference images into runtime textures.
//
//   npm run art:ranch
//
// For each entry: crop the source, resample to exactly 2× the world display size (S-5), and
// make near-opaque pixels fully opaque (the generator leaves subjects at alpha 252–253).
// Outputs are committed, so the build and CI never run this script.
// Resampling uses Chromium's canvas (already installed for the e2e suite), halving in steps
// for quality, so no image library is needed.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'docs/design-bible/reference';
const OUT = 'src/assets/art';

/**
 * crop: [x, y, w, h] in source pixels (omit for the whole canvas); size: texture size in pixels.
 * place: first redraw the source onto a canvas of another layer's size, scaled and offset, so
 * separately generated layers register (the upgraded mast is aligned to the basic mast by its
 * finial and base); crop then applies to that canvas.
 * keyBackground: the source has a painted checkerboard instead of transparency (R12 plants).
 * Near-white, near-grey pixels reachable from the border are cleared, as are enclosed pockets
 * of them larger than KEY_POCKET pixels (gaps between branches); every subject is outlined in
 * a dark line, so the fill stops there. One pass then clears the light fringe left on the edge.
 * groundLine: the sheet paints a ground line that the figures stand on (R2, R3). From row
 * `from` down, only pixels under the figures' feet are kept: the columns opaque on row
 * `from - 1`, widened by `pad`. Crop at the soles to drop the rest of the line.
 */
const KEY_POCKET = 150;
// All R9 layers share the basic mast's 720 × 1080 canvas and this crop.
const MAST_CROP = [60, 100, 480, 890];
const MAST_SIZE = [180, 332];
// R2 cowgirl turnaround: four views, each cropped 348 × 726 centred on the feet (0.0634 units
// per pixel: 22 × 46 on screen), down to the soles at row 796. The sage and orbit sheets are
// jacket-only edits of R2 that register within 3 px, so they share the crops; their ground
// line starts a row higher.
const COWGIRL_SHEETS = {
  rust: { src: 'r2-cowgirl-turnaround', line: { from: 787, pad: 6 } },
  sage: { src: 'r2-cowgirl-sage', line: { from: 786, pad: 6 } },
  orbit: { src: 'r2-cowgirl-orbit', line: { from: 786, pad: 6 } },
};
const cowgirl = (outfit, direction, feetX) => ({
  out: `cowgirl-${outfit}-${direction}`,
  src: COWGIRL_SHEETS[outfit].src,
  groundLine: COWGIRL_SHEETS[outfit].line,
  crop: [feetX - 174, 70, 348, 726],
  size: [44, 92],
  dir: 'characters',
});

export const RANCH_ART = [
  ...['rust', 'sage', 'orbit'].flatMap((outfit) => [
    cowgirl(outfit, 'south', 270),
    cowgirl(outfit, 'east', 688),
    cowgirl(outfit, 'north', 1098),
    cowgirl(outfit, 'west', 1520),
  ]),
  // R11 fence pieces, one file, cropped at a shared 0.1076 units per pixel (24 units tall).
  { out: 'fence-horizontal', src: 'r11-fence', crop: [41, 305, 938, 223], size: [202, 48] },
  { out: 'fence-vertical', src: 'r11-fence', crop: [1155, 12, 120, 694], size: [26, 150] },
  { out: 'fence-post', src: 'r11-fence', crop: [1155, 483, 120, 223], size: [26, 48] },
  { out: 'fence-corner', src: 'r11-fence', crop: [1526, 12, 634, 646], size: [136, 140] },
  // One file, two outcrops, cropped at a shared 0.142 units per pixel.
  { out: 'outcrop-low', src: 'r10-sandstone-outcrops', crop: [124, 256, 760, 296], size: [216, 84] },
  { out: 'outcrop-tall', src: 'r10-sandstone-outcrops', crop: [46, 704, 926, 524], size: [264, 148] },
  // R12 plants: one sheet with a painted checkerboard, keyed out; shared 0.143 units per pixel.
  { out: 'yucca-a', src: 'r12-desert-plants', keyBackground: true, crop: [32, 72, 452, 564], size: [130, 162] },
  { out: 'yucca-b', src: 'r12-desert-plants', keyBackground: true, crop: [492, 16, 544, 624], size: [156, 180] },
  { out: 'yucca-c', src: 'r12-desert-plants', keyBackground: true, crop: [1040, 28, 476, 612], size: [136, 176] },
  { out: 'barrel-cactus-gold', src: 'r12-desert-plants', keyBackground: true, crop: [40, 696, 276, 268], size: [80, 78] },
  { out: 'barrel-cactus-red', src: 'r12-desert-plants', keyBackground: true, crop: [344, 684, 324, 280], size: [92, 80] },
  { out: 'sage-shrub-tall', src: 'r12-desert-plants', keyBackground: true, crop: [692, 684, 384, 280], size: [110, 80] },
  { out: 'sage-shrub-low', src: 'r12-desert-plants', keyBackground: true, crop: [1092, 732, 404, 224], size: [116, 64] },
  // R12 path: seamless; resampled whole, so it still tiles. Shown at 256 world units a repeat.
  { out: 'path-dirt', src: 'r12-path-dirt', size: [512, 512] },
  { out: 'ground-sand', src: 'r12-ground-sand', size: [512, 512] },
  { out: 'mast-basic', src: 'r9-mast-basic', crop: MAST_CROP, size: MAST_SIZE },
  {
    out: 'mast-upgraded',
    src: 'r9-mast-upgraded',
    place: { canvas: [720, 1080], scale: 0.60595, dx: -14.27, dy: 94.37 },
    crop: MAST_CROP,
    size: MAST_SIZE,
  },
  { out: 'pennant-rust', src: 'r9-pennant-rust', crop: MAST_CROP, size: MAST_SIZE },
  { out: 'pennant-sage', src: 'r9-pennant-sage', crop: MAST_CROP, size: MAST_SIZE },
  { out: 'pennant-gold', src: 'r9-pennant-gold', crop: MAST_CROP, size: MAST_SIZE },
  { out: 'greenhouse', src: 'r8-greenhouse', crop: [14, 177, 1235, 855], size: [352, 244] },
  { out: 'workshop', src: 'r7-workshop', crop: [10, 150, 1514, 724], size: [460, 220] },
  { out: 'ranch-cabin', src: 'r4-ranch-cabin', crop: [30, 70, 1396, 924], size: [640, 424] },
  { out: 'wayfarer-ship', src: 'r5-wayfarer-and-pad', crop: [324, 24, 920, 632], size: [656, 452] },
  { out: 'landing-pad', src: 'r5-wayfarer-and-pad', crop: [278, 702, 868, 362], size: [620, 260] },
  { out: 'ironwood-trunk', src: 'r6-ironwood-trunk', size: [384, 348] },
  { out: 'ironwood-canopy', src: 'r6-ironwood-canopy', size: [384, 348] },
  { out: 'lamp-post', src: 'r6-lamp-post', crop: [49, 129, 606, 1957], size: [40, 128] },
  { out: 'solar-panel', src: 'r6-solar-panel', crop: [311, 205, 921, 597], size: [128, 84] },
  { out: 'water-barrel', src: 'r6-water-barrel', crop: [191, 218, 699, 993], size: [48, 68] },
];

const OPAQUE_FROM = 248;

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const item of RANCH_ART) {
    const src = fs.readFileSync(path.join(SRC, `${item.src}.png`)).toString('base64');
    const dataUrl = await page.evaluate(
      async ({ src, crop, size, place, keyBackground, groundLine, pocket, opaqueFrom }) => {
        let img = new Image();
        img.src = `data:image/png;base64,${src}`;
        await img.decode();
        if (place) {
          const placed = document.createElement('canvas');
          placed.width = place.canvas[0];
          placed.height = place.canvas[1];
          const pg = placed.getContext('2d');
          pg.imageSmoothingQuality = 'high';
          pg.drawImage(img, place.dx, place.dy, img.width * place.scale, img.height * place.scale);
          img = placed;
        }
        if (keyBackground) {
          const W = img.width, H = img.height;
          const kc = document.createElement('canvas');
          kc.width = W;
          kc.height = H;
          const kg = kc.getContext('2d');
          kg.drawImage(img, 0, 0);
          const data = kg.getImageData(0, 0, W, H);
          const D = data.data;
          const isBg = (q, min) => {
            const k = q * 4, r = D[k], g = D[k + 1], b = D[k + 2];
            return Math.max(r, g, b) - Math.min(r, g, b) < 16 && Math.min(r, g, b) > min;
          };
          const label = new Int32Array(W * H);
          const fill = (start, id) => {
            const stack = [start], cells = [];
            while (stack.length) {
              const q = stack.pop();
              if (label[q] || !isBg(q, 200)) continue;
              label[q] = id;
              cells.push(q);
              const x = q % W, y = (q - x) / W;
              if (x) stack.push(q - 1);
              if (x < W - 1) stack.push(q + 1);
              if (y) stack.push(q - W);
              if (y < H - 1) stack.push(q + W);
            }
            return cells;
          };
          const clear = (q) => { D[q * 4 + 3] = 0; };
          for (let x = 0; x < W; x++) { fill(x, 1); fill((H - 1) * W + x, 1); }
          for (let y = 0; y < H; y++) { fill(y * W, 1); fill(y * W + W - 1, 1); }
          for (let q = 0; q < W * H; q++) if (label[q] === 1) clear(q);
          let id = 2;
          for (let q = 0; q < W * H; q++) {
            if (label[q] || !isBg(q, 200)) continue;
            const cells = fill(q, id++);
            if (cells.length > pocket) cells.forEach(clear);
          }
          // Defringe: light, grey pixels touching a cleared pixel.
          const fringe = [];
          for (let q = 0; q < W * H; q++) {
            if (D[q * 4 + 3] === 0 || !isBg(q, 150)) continue;
            const x = q % W;
            const near = [q - 1, q + 1, q - W, q + W].some((n) => n >= 0 && n < W * H && Math.abs((n % W) - x) <= 1 && D[n * 4 + 3] === 0);
            if (near) fringe.push(q);
          }
          fringe.forEach(clear);
          kg.putImageData(data, 0, 0);
          img = kc;
        }
        if (groundLine) {
          const gc = document.createElement('canvas');
          gc.width = img.width;
          gc.height = img.height;
          const gg = gc.getContext('2d');
          gg.drawImage(img, 0, 0);
          const W = img.width;
          const data = gg.getImageData(0, 0, W, img.height);
          const D = data.data;
          const keep = new Uint8Array(W);
          for (let x = 0; x < W; x++) {
            if (D[((groundLine.from - 1) * W + x) * 4 + 3] <= 128) continue;
            for (let k = Math.max(0, x - groundLine.pad); k <= Math.min(W - 1, x + groundLine.pad); k++) keep[k] = 1;
          }
          for (let y = groundLine.from; y < img.height; y++) for (let x = 0; x < W; x++) if (!keep[x]) D[(y * W + x) * 4 + 3] = 0;
          gg.putImageData(data, 0, 0);
          img = gc;
        }
        const [cx, cy, cw, ch] = crop ?? [0, 0, img.width, img.height];
        let canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        canvas.getContext('2d').drawImage(img, cx, cy, cw, ch, 0, 0, cw, ch);
        // Halve until within 2× of the target, then one final high-quality resample.
        while (canvas.width / 2 >= size[0] && canvas.height / 2 >= size[1]) {
          const next = document.createElement('canvas');
          next.width = Math.round(canvas.width / 2);
          next.height = Math.round(canvas.height / 2);
          const g = next.getContext('2d');
          g.imageSmoothingQuality = 'high';
          g.drawImage(canvas, 0, 0, next.width, next.height);
          canvas = next;
        }
        const out = document.createElement('canvas');
        out.width = size[0];
        out.height = size[1];
        const g = out.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(canvas, 0, 0, size[0], size[1]);
        const data = g.getImageData(0, 0, size[0], size[1]);
        for (let i = 3; i < data.data.length; i += 4) if (data.data[i] >= opaqueFrom) data.data[i] = 255;
        g.putImageData(data, 0, 0);
        return out.toDataURL('image/png');
      },
      { src, crop: item.crop, size: item.size, place: item.place, keyBackground: item.keyBackground, groundLine: item.groundLine, pocket: KEY_POCKET, opaqueFrom: OPAQUE_FROM },
    );
    fs.mkdirSync(path.join(OUT, item.dir ?? 'ranch'), { recursive: true });
    const file = path.join(OUT, item.dir ?? 'ranch', `${item.out}.png`);
    fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`${file}  ${item.size[0]}x${item.size[1]}`);
  }
  await browser.close();
}

await main();
