// GUG-050: turns the dialogue portrait sheets into runtime portraits.
//
//   npm run art:portraits
//
// Each original in docs/design-bible/reference/portraits/ is a 2×2 sheet: four expressions of one
// character. The script cuts the four cells, drops stray specks (small marks not joined to the
// figure), and frames all four with ONE square crop per sheet, so a character keeps the same size
// and position whatever the expression. The bust's flat bottom edge sits on the bottom of the
// square. Each portrait is resampled with Chromium's canvas (installed for the e2e suite), halving
// in steps, to 128 px and 256 px: exactly 2× the 64 px and 128 px display sizes (S-1/S-5).
//
// For the cowgirl it also finds the painted star badge on her hat in each expression and writes
// its centre and size to badge-anchors.json, so the game can pin the player's crescent or sun
// badge over it. Outputs are committed; the build and CI never run this.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'docs/design-bible/reference/portraits';
const OUT = 'src/assets/art/portraits';
const SIZES = [
  { size: 128, suffix: '' },
  { size: 256, suffix: '-large' },
];
/** Empty margin above and beside the figure, as a share of the square. */
const MARGIN = 0.04;
/** Alpha at or above this counts as part of the figure. */
const SOLID = 24;
const OPAQUE_FROM = 248;
/** A mark smaller than this share of the cell's largest shape is a speck and is removed. */
const SPECK_SHARE = 0.002;

/** Row-major order of the cells on each sheet, as the art brief asked for them. */
const SHEETS = [
  { file: 'portrait-cowgirl-rust-sheet.png', id: 'portrait-cowgirl-rust', expressions: ['steady', 'thinking', 'surprised', 'smile'], badge: true },
  { file: 'portrait-scout-sheet.png', id: 'portrait-scout', expressions: ['alert', 'happy', 'sniffing', 'curious'], badge: false },
];

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  fs.mkdirSync(OUT, { recursive: true });
  const anchors = {};

  for (const sheet of SHEETS) {
    const b64 = fs.readFileSync(path.join(SRC, sheet.file)).toString('base64');
    const cut = await page.evaluate(
      async ({ b64, solid, speckShare, findBadge }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const W = img.width;
        const H = img.height;
        const src = document.createElement('canvas');
        src.width = W;
        src.height = H;
        src.getContext('2d').drawImage(img, 0, 0);
        const all = src.getContext('2d').getImageData(0, 0, W, H).data;
        const corners = [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]].map(([x, y]) => all[(y * W + x) * 4 + 3]);

        const cw = Math.floor(W / 2);
        const ch = Math.floor(H / 2);
        const cells = [];
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 2; col++) {
            const c = document.createElement('canvas');
            c.width = cw;
            c.height = ch;
            const g = c.getContext('2d');
            g.drawImage(src, col * cw, row * ch, cw, ch, 0, 0, cw, ch);
            const id = g.getImageData(0, 0, cw, ch);
            const d = id.data;

            // Connected shapes (4-neighbour) of solid pixels.
            const label = new Int32Array(cw * ch).fill(-1);
            const sizes = [];
            const stack = [];
            for (let p = 0; p < cw * ch; p++) {
              if (label[p] !== -1 || d[p * 4 + 3] < solid) continue;
              const n = sizes.length;
              let count = 0;
              label[p] = n;
              stack.push(p);
              while (stack.length) {
                const q = stack.pop();
                count++;
                const x = q % cw;
                const y = (q - x) / cw;
                const next = [x > 0 ? q - 1 : -1, x < cw - 1 ? q + 1 : -1, y > 0 ? q - cw : -1, y < ch - 1 ? q + cw : -1];
                for (const r of next) {
                  if (r >= 0 && label[r] === -1 && d[r * 4 + 3] >= solid) {
                    label[r] = n;
                    stack.push(r);
                  }
                }
              }
              sizes.push(count);
            }
            const largest = Math.max(...sizes);
            const keep = sizes.map((s) => s >= largest * speckShare);

            // Clear specks and the faint pixels around them; find the figure's bounds.
            let removed = 0;
            let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
            for (let p = 0; p < cw * ch; p++) {
              const x = p % cw;
              const y = (p - x) / cw;
              const l = label[p];
              if (l === -1) {
                // Faint pixel: keep only beside a kept shape (antialiased edge).
                if (d[p * 4 + 3] === 0) continue;
                let near = false;
                for (let dy = -2; dy <= 2 && !near; dy++) {
                  for (let dx = -2; dx <= 2 && !near; dx++) {
                    const xx = x + dx;
                    const yy = y + dy;
                    if (xx < 0 || yy < 0 || xx >= cw || yy >= ch) continue;
                    const m = label[yy * cw + xx];
                    if (m !== -1 && keep[m]) near = true;
                  }
                }
                if (!near) d[p * 4 + 3] = 0;
                continue;
              }
              if (!keep[l]) {
                d[p * 4 + 3] = 0;
                removed++;
                continue;
              }
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
            g.putImageData(id, 0, 0);

            // The painted star: bright saturated gold (the tan hat is darker and bluer) in the top
            // part of the figure. Its largest joined patch is the star.
            let badge = null;
            if (findBadge) {
              const limit = Math.floor(y0 + (y1 - y0) * 0.3);
              const gold = (p) => {
                const i = p * 4;
                const r = d[i], gg = d[i + 1], b = d[i + 2];
                return d[i + 3] > 200 && r >= 238 && b <= 78 && gg >= 145 && gg <= 205 && r - b >= 168;
              };
              const seen = new Uint8Array(cw * ch);
              let best = null;
              for (let y = y0; y < limit; y++) {
                for (let x = x0; x <= x1; x++) {
                  const p0 = y * cw + x;
                  if (seen[p0] || !gold(p0)) continue;
                  let bx0 = x, by0 = y, bx1 = x, by1 = y, n = 0;
                  seen[p0] = 1;
                  stack.push(p0);
                  while (stack.length) {
                    const q = stack.pop();
                    n++;
                    const qx = q % cw;
                    const qy = (q - qx) / cw;
                    if (qx < bx0) bx0 = qx;
                    if (qx > bx1) bx1 = qx;
                    if (qy < by0) by0 = qy;
                    if (qy > by1) by1 = qy;
                    for (let dy = -1; dy <= 1; dy++) {
                      for (let dx = -1; dx <= 1; dx++) {
                        const xx = qx + dx;
                        const yy = qy + dy;
                        if (xx < 0 || yy < 0 || xx >= cw || yy >= limit) continue;
                        const r = yy * cw + xx;
                        if (!seen[r] && gold(r)) {
                          seen[r] = 1;
                          stack.push(r);
                        }
                      }
                    }
                  }
                  if (!best || n > best.pixels) best = { x0: bx0, y0: by0, x1: bx1, y1: by1, pixels: n };
                }
              }
              badge = best;
            }

            cells.push({ url: c.toDataURL('image/png'), bounds: [x0, y0, x1, y1], removed, specks: sizes.filter((s, i) => !keep[i]).length, badge });
          }
        }
        return { cells, size: [W, H], cell: [cw, ch], corners };
      },
      { b64, solid: SOLID, speckShare: SPECK_SHARE, findBadge: sheet.badge },
    );

    const matte = cut.corners.some((a) => a > 0) ? `  WARNING corner alpha ${cut.corners.join(',')}` : '';
    console.log(`${sheet.file}  ${cut.size.join('x')}, cells ${cut.cell.join('x')}${matte}`);

    // One crop for the whole sheet: the union of the four figures.
    const ux0 = Math.min(...cut.cells.map((c) => c.bounds[0]));
    const uy0 = Math.min(...cut.cells.map((c) => c.bounds[1]));
    const ux1 = Math.max(...cut.cells.map((c) => c.bounds[2]));
    const uy1 = Math.max(...cut.cells.map((c) => c.bounds[3]));
    const uw = ux1 - ux0 + 1;
    const uh = uy1 - uy0 + 1;
    const side = Math.ceil(Math.max(uw / (1 - 2 * MARGIN), uh / (1 - MARGIN)));
    // Centred across; the bust's bottom edge on the bottom of the square.
    const left = ux0 - Math.round((side - uw) / 2);
    const top = uy1 + 1 - side;

    for (const [k, expression] of sheet.expressions.entries()) {
      const cell = cut.cells[k];
      const name = `${sheet.id}-${expression}`;
      if (cell.badge) {
        const b = cell.badge;
        anchors[expression] = {
          x: +(((b.x0 + b.x1 + 1) / 2 - left) / side).toFixed(4),
          y: +(((b.y0 + b.y1 + 1) / 2 - top) / side).toFixed(4),
          size: +(Math.max(b.x1 - b.x0 + 1, b.y1 - b.y0 + 1) / side).toFixed(4),
        };
      } else if (sheet.badge) {
        throw new Error(`${name}: no star badge found`);
      }
      for (const { size, suffix } of SIZES) {
        const url = await page.evaluate(
          async ({ url, left, top, side, size, opaqueFrom }) => {
            const img = new Image();
            img.src = url;
            await img.decode();
            let c = document.createElement('canvas');
            c.width = side;
            c.height = side;
            c.getContext('2d').drawImage(img, -left, -top);
            while (c.width / 2 >= size) {
              const n = document.createElement('canvas');
              n.width = Math.round(c.width / 2);
              n.height = Math.round(c.height / 2);
              const g = n.getContext('2d');
              g.imageSmoothingQuality = 'high';
              g.drawImage(c, 0, 0, n.width, n.height);
              c = n;
            }
            const out = document.createElement('canvas');
            out.width = size;
            out.height = size;
            const g = out.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(c, 0, 0, size, size);
            const od = g.getImageData(0, 0, size, size);
            for (let i = 3; i < od.data.length; i += 4) if (od.data[i] >= opaqueFrom) od.data[i] = 255;
            g.putImageData(od, 0, 0);
            return out.toDataURL('image/png');
          },
          { url: cell.url, left, top, side, size, opaqueFrom: OPAQUE_FROM },
        );
        const file = path.join(OUT, `${name}${suffix}.png`);
        fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
        console.log(`  ${file}  ${size}x${size}  crop ${side} at ${left},${top}; specks removed ${cell.specks} (${cell.removed} px)`);
      }
    }
  }

  fs.writeFileSync(path.join(OUT, 'badge-anchors.json'), `${JSON.stringify(anchors, null, 2)}\n`);
  console.log(`badge anchors: ${JSON.stringify(anchors)}`);
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
