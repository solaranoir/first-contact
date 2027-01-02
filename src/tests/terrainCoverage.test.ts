import { describe, expect, it } from 'vitest';
import { ASSET_REGISTRY } from '../content/assets/assetRegistry.ts';
import { WORLD_MAPS } from '../content/index.ts';
import { groundVariationBlobs } from '../game/rendering/groundVariation.ts';

/** GUG-048: no map depends on the v1.0 repeated squares; a missing texture falls back to soft variation. */
describe('GUG-048 terrain coverage', () => {
  it.each(Object.entries(WORLD_MAPS))('%s has a registered ground texture and organic or textured paths', (_loc, map) => {
    const { groundTexture, pathTexture, organicPaths } = map.terrain;
    expect(groundTexture, 'ground texture').toBeDefined();
    expect(ASSET_REGISTRY.has(groundTexture!.assetId), `${groundTexture!.assetId} is registered`).toBe(true);
    // Ranch and Badlands shape paths organically; the observatory's steel deck is a textured walkway.
    // The Wayfarer's cabin (GUG-044) has no paths: its deck is one plated floor with a rug decal.
    expect(Boolean(organicPaths?.length) || Boolean(pathTexture) || map.terrain.paths.length === 0, 'organic paths or a path texture').toBe(true);
    if (pathTexture) expect(ASSET_REGISTRY.has(pathTexture.assetId), `${pathTexture.assetId} is registered`).toBe(true);
  });

  it('draws the fallback ground variation as soft varied ellipses, the same every time, never a tile grid', () => {
    const a = groundVariationBlobs(960, 768, 64);
    const b = groundVariationBlobs(960, 768, 64);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(20);
    // Not a repeating pattern: sizes, angles and strengths all vary.
    expect(new Set(a.map((x) => Math.round(x.rx))).size).toBeGreaterThan(5);
    expect(new Set(a.map((x) => x.rotation.toFixed(2))).size).toBeGreaterThan(10);
    expect(Math.max(...a.map((x) => x.alpha))).toBeLessThanOrEqual(0.24);
    // Every blob sits inside the map, and none is a square.
    for (const x of a) {
      expect(x.x).toBeGreaterThan(0);
      expect(x.x).toBeLessThan(960);
      expect(x.y).toBeGreaterThan(0);
      expect(x.y).toBeLessThan(768);
      expect(x.rx).toBeGreaterThan(x.ry * 1.2);
    }
  });
});
