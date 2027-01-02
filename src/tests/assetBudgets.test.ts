import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { worldMapFor } from '../content/index.ts';
import { COWGIRL_ANIMATION_ASSET_IDS, cowgirlAnimationIds } from '../content/assets/characterAnimation.ts';
import { OUTFITS } from '../content/assets/characterArt.ts';
import { LOCATION_IDS } from '../domain/locations/registry.ts';
import {
  ASSET_BUDGETS,
  ESSENTIAL_IMAGE_IDS,
  TERRAIN_FILL_PREFIX,
  measureTextureMemory,
  sceneImageIds,
  territoryImageIds,
  textureBytes,
  texturesToRelease,
} from '../game/rendering/assetLoading.ts';
import { PRODUCTION_IMAGE_URLS } from '../game/rendering/productionArt.ts';

/** Reads a PNG's size from its header; the URL is the dev-server path Vite gives `?url` imports. */
function png(id: string) {
  const url = PRODUCTION_IMAGE_URLS[id];
  if (!url) throw new Error(`no production image for ${id}`);
  const file = url.replace(/^\//, '').replace(/\?.*$/, '');
  const head = readFileSync(file).subarray(0, 24);
  expect(head.subarray(1, 4).toString('latin1'), `${id} is a PNG`).toBe('PNG');
  return { width: head.readUInt32BE(16), height: head.readUInt32BE(20), fileBytes: statSync(file).size };
}

const mb = (b: number) => `${(b / 2 ** 20).toFixed(1)} MB`;
function sum(ids: Iterable<string>) {
  let decoded = 0;
  let download = 0;
  for (const id of ids) {
    const p = png(id);
    decoded += textureBytes(p.width, p.height);
    download += p.fileBytes;
  }
  return { decoded, download };
}

describe('GUG-015 asset budgets', () => {
  it('every image a map draws, and every essential image, has a production URL', () => {
    for (const id of ESSENTIAL_IMAGE_IDS) expect(PRODUCTION_IMAGE_URLS[id], id).toBeDefined();
    for (const loc of LOCATION_IDS) {
      for (const id of territoryImageIds(worldMapFor(loc))) {
        // Procedural textures (drawn at runtime) have no URL and cost nothing to download.
        if (id.startsWith('art.')) expect(PRODUCTION_IMAGE_URLS[id], `${loc}: ${id}`).toBeDefined();
      }
    }
  });

  it(`the essential set stays within ${mb(ASSET_BUDGETS.essentialBytes)} decoded`, () => {
    expect(ESSENTIAL_IMAGE_IDS.length).toBeGreaterThan(0);
    expect(sum(ESSENTIAL_IMAGE_IDS).decoded).toBeLessThanOrEqual(ASSET_BUDGETS.essentialBytes);
  });

  for (const loc of LOCATION_IDS) {
    it(`${loc}: its images stay within ${mb(ASSET_BUDGETS.territoryImageBytes)} decoded and ${mb(ASSET_BUDGETS.territoryDownloadBytes)} to download`, () => {
      const ids = [...territoryImageIds(worldMapFor(loc))].filter((id) => PRODUCTION_IMAGE_URLS[id]);
      const { decoded, download } = sum(ids);
      expect(decoded, `${loc} decoded ${mb(decoded)}`).toBeLessThanOrEqual(ASSET_BUDGETS.territoryImageBytes);
      expect(download, `${loc} download ${mb(download)}`).toBeLessThanOrEqual(ASSET_BUDGETS.territoryDownloadBytes);
    });
  }

  it(`no production image is longer than ${ASSET_BUDGETS.maxTextureEdge} px on either edge`, () => {
    const over = Object.keys(PRODUCTION_IMAGE_URLS)
      .map((id) => ({ id, ...png(id) }))
      .filter((p) => Math.max(p.width, p.height) > ASSET_BUDGETS.maxTextureEdge);
    expect(over).toEqual([]);
  });
});

describe('GUG-042 cowgirl animation budget', () => {
  it("one outfit's animation strips fit the animation budget, decoded and per file", () => {
    for (const outfit of OUTFITS) {
      const { decoded } = sum(cowgirlAnimationIds(outfit));
      expect(decoded, `${outfit} strips decode to ${mb(decoded)}`).toBeLessThanOrEqual(ASSET_BUDGETS.animationBytes);
    }
  });

  it('a scene start loads only the chosen outfit\'s strips, on top of the essential set', () => {
    const ids = sceneImageIds(worldMapFor(LOCATION_IDS[0]!), 'sage');
    for (const id of cowgirlAnimationIds('sage')) expect(ids.has(id)).toBe(true);
    for (const id of [...cowgirlAnimationIds('rust'), ...cowgirlAnimationIds('orbit')]) expect(ids.has(id)).toBe(false);
    expect(sceneImageIds(worldMapFor(LOCATION_IDS[0]!)).has('art.cowgirl-anim-sage-idle-south')).toBe(false);
  });

  it('keeps the animation out of the essential 1 MB set', () => {
    for (const id of COWGIRL_ANIMATION_ASSET_IDS) expect(ESSENTIAL_IMAGE_IDS).not.toContain(id);
  });
});

describe('GUG-015 lazy territory loading', () => {
  it('a scene start queues the essential set and its own territory, never another territory', () => {
    for (const loc of LOCATION_IDS) {
      const ids = sceneImageIds(worldMapFor(loc));
      for (const id of ESSENTIAL_IMAGE_IDS) expect(ids.has(id)).toBe(true);
      for (const other of LOCATION_IDS) {
        if (other === loc) continue;
        const own = territoryImageIds(worldMapFor(loc));
        const exclusive = [...territoryImageIds(worldMapFor(other))].filter((id) => !own.has(id) && !ESSENTIAL_IMAGE_IDS.includes(id));
        for (const id of exclusive) expect(ids.has(id), `${loc} must not load ${other}'s ${id}`).toBe(false);
      }
    }
  });

  it('entering a map releases the previous territory but keeps essentials, shared art and procedural sprites', () => {
    const production = new Set(['art.cowgirl-rust-south', 'art.ranch-cabin', 'art.canyon-mesa', 'art.shared']);
    const existing = [
      '__DEFAULT',
      'dog-scout',
      'art.cowgirl-rust-south',
      'art.ranch-cabin',
      'art.shared',
      `${TERRAIN_FILL_PREFIX}ranch:a:b`,
      `${TERRAIN_FILL_PREFIX}canyon:c:d`,
    ];
    const keep = new Set(['art.cowgirl-rust-south', 'art.canyon-mesa', 'art.shared']);
    expect(texturesToRelease(existing, keep, 'canyon', production)).toEqual(['art.ranch-cabin', `${TERRAIN_FILL_PREFIX}ranch:a:b`]);
  });

  it('measures decoded memory, separating canvases and skipping Phaser built-ins', () => {
    const report = measureTextureMemory([
      { key: '__DEFAULT', source: [{ width: 32, height: 32 }] },
      { key: 'art.a', source: [{ width: 100, height: 50 }] },
      { key: 'terrain-fill:ranch:x:y', source: [{ width: 10, height: 10, isCanvas: true }] },
    ]);
    expect(report).toMatchObject({ bytes: 100 * 50 * 4 + 400, canvasBytes: 400, textures: 2 });
    expect(report.largest[0]).toMatchObject({ key: 'art.a', kind: 'image', bytes: 20000 });
  });
});
