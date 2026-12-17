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
const OUT = 'src/assets/art/ranch';

/** crop: [x, y, w, h] in source pixels (omit for the whole canvas); size: texture size in pixels. */
export const RANCH_ART = [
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
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const item of RANCH_ART) {
    const src = fs.readFileSync(path.join(SRC, `${item.src}.png`)).toString('base64');
    const dataUrl = await page.evaluate(
      async ({ src, crop, size, opaqueFrom }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${src}`;
        await img.decode();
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
      { src, crop: item.crop, size: item.size, opaqueFrom: OPAQUE_FROM },
    );
    const file = path.join(OUT, `${item.out}.png`);
    fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`${file}  ${item.size[0]}x${item.size[1]}`);
  }
  await browser.close();
}

await main();
