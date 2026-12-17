import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ASSET_REGISTRY } from '../content/assets/assetRegistry.ts';
import { PRODUCTION_IMAGE_URLS } from '../game/rendering/productionArt.ts';
import { COWGIRL_DISPLAY, COWGIRL_ORIGIN, FACINGS, OUTFITS, PLAYER_SOLE_OFFSET, cowgirlAssetId, facingFor } from '../content/assets/characterArt.ts';

/** Width and height from a PNG's IHDR chunk. */
function pngSize(file: string): { width: number; height: number } {
  const b = fs.readFileSync(file);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

describe('cowgirl art (GUG-040)', () => {
  it('has a registered, loaded texture for every outfit and facing, at exactly 2× the display size (S-5)', () => {
    for (const outfit of OUTFITS) {
      for (const facing of FACINGS) {
        const id = cowgirlAssetId(outfit, facing);
        const asset = ASSET_REGISTRY.get(id);
        expect(asset?.kind, id).toBe('image');
        if (asset?.kind !== 'image') continue;
        expect(asset.sourceSize).toEqual({ width: COWGIRL_DISPLAY.width * 2, height: COWGIRL_DISPLAY.height * 2 });
        expect(pngSize(`src/assets/art/characters/cowgirl-${outfit}-${facing}.png`)).toEqual(asset.sourceSize);
        expect(PRODUCTION_IMAGE_URLS[id], id).toBeTruthy();
      }
    }
  });

  it('keeps the v1.0 silhouette height and sole line (S-4)', () => {
    expect(COWGIRL_DISPLAY.height).toBeGreaterThanOrEqual(44);
    expect(COWGIRL_DISPLAY.height).toBeLessThanOrEqual(48);
    // Soles 6.56 below the actor position, as on the v1.0 sprite.
    expect(PLAYER_SOLE_OFFSET).toBeCloseTo(6.56, 6);
    expect(COWGIRL_DISPLAY.height * (1 - COWGIRL_ORIGIN.y)).toBeCloseTo(PLAYER_SOLE_OFFSET, 6);
  });

  it('faces the dominant movement direction and keeps facing when still', () => {
    expect(facingFor(0, 1, 'back')).toBe('front');
    expect(facingFor(0, -1, 'front')).toBe('back');
    expect(facingFor(1, 0.2, 'front')).toBe('right');
    expect(facingFor(-1, -0.5, 'front')).toBe('left');
    expect(facingFor(1, 1, 'back')).toBe('right'); // exact diagonals face sideways
    expect(facingFor(0, 0, 'left')).toBe('left');
  });
});
