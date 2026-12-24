// GUG-049: turns the inventory icon originals into runtime icons.
//
//   npm run art:items
//
// Sources are the originals in docs/design-bible/reference/items/. Each icon is trimmed to its
// opaque bounds, centred on a square with an even margin, and resampled to exactly 2× its display
// size (S-1/S-5) with Chromium's canvas (installed for the e2e suite), halving in steps. It also
// reports any matte left in the corners. Outputs are committed; the build and CI never run this.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'docs/design-bible/reference/items';
const OUT = 'src/assets/art/items';
/** 64 px in the satchel pockets and 128 px in its detail card (GUG-061), so 128 and 256 px files. */
const SIZES = [
  { size: 128, suffix: '' },
  { size: 256, suffix: '-large' },
];
/** Empty margin on each side, as a share of the square. */
const MARGIN = 0.06;
/** Alpha at or above this counts as part of the object when finding its bounds. */
const SOLID = 24;
const OPAQUE_FROM = 248;

const ICONS = ['item-repair-kit', 'item-spare-fuse', 'item-replacement-cable', 'item-recording', 'item-receiver-upgrade'];

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  fs.mkdirSync(OUT, { recursive: true });
  for (const name of ICONS) for (const { size, suffix } of SIZES) {
    const b64 = fs.readFileSync(path.join(SRC, `${name}.png`)).toString('base64');
    const result = await page.evaluate(
      async ({ b64, size, margin, solid, opaqueFrom }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const src = document.createElement('canvas');
        src.width = img.width;
        src.height = img.height;
        const sg = src.getContext('2d');
        sg.drawImage(img, 0, 0);
        const { data } = sg.getImageData(0, 0, img.width, img.height);

        let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
        for (let y = 0; y < img.height; y++) {
          for (let x = 0; x < img.width; x++) {
            if (data[(y * img.width + x) * 4 + 3] >= solid) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
          }
        }
        const corners = [[0, 0], [img.width - 1, 0], [0, img.height - 1], [img.width - 1, img.height - 1]].map(
          ([x, y]) => data[(y * img.width + x) * 4 + 3],
        );

        // A square around the object, with the margin.
        const w = x1 - x0 + 1;
        const h = y1 - y0 + 1;
        const side = Math.ceil(Math.max(w, h) / (1 - 2 * margin));
        let c = document.createElement('canvas');
        c.width = side;
        c.height = side;
        c.getContext('2d').drawImage(src, x0, y0, w, h, Math.round((side - w) / 2), Math.round((side - h) / 2), w, h);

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
        return { url: out.toDataURL('image/png'), bounds: [x0, y0, w, h], source: [img.width, img.height], corners };
      },
      { b64, size, margin: MARGIN, solid: SOLID, opaqueFrom: OPAQUE_FROM },
    );
    const file = path.join(OUT, `${name}${suffix}.png`);
    fs.writeFileSync(file, Buffer.from(result.url.split(',')[1], 'base64'));
    const matte = result.corners.some((a) => a > 0) ? `  WARNING corner alpha ${result.corners.join(',')}` : '';
    console.log(`${file}  ${size}x${size}  from ${result.source.join('x')} bounds ${result.bounds.join(',')}${matte}`);
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
