import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ASSET_REGISTRY } from '../content/assets/assetRegistry.ts';
import { COWGIRL_DISPLAY, COWGIRL_ORIGIN, FACINGS, PLAYER_SOLE_OFFSET, cowgirlAssetId, facingFor } from '../content/assets/characterArt.ts';

/** Width and height from a PNG's IHDR chunk. */
function pngSize(file: string): { width: number; height: number } {
  const b = fs.readFileSync(file);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

describe('cowgirl art (GUG-040)', () => {
  it('has a registered texture for every facing, at exactly 2× the display size (S-5)', () => {
    for (const facing of FACINGS) {
      const asset = ASSET_REGISTRY.get(cowgirlAssetId(facing));
      expect(asset?.kind).toBe('image');
      if (asset?.kind !== 'image') continue;
      expect(asset.sourceSize).toEqual({ width: COWGIRL_DISPLAY.width * 2, height: COWGIRL_DISPLAY.height * 2 });
      expect(pngSize(`src/assets/art/characters/cowgirl-${facing}.png`)).toEqual(asset.sourceSize);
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
