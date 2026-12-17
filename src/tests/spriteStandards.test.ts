import { describe, expect, it } from 'vitest';
import { WORLD_MAPS } from '../content/maps/index.ts';
import { ASSET_REGISTRY, type AssetDefinition } from '../content/assets/assetRegistry.ts';
import { SPRITE_STANDARDS, checkSpriteStandards } from '../content/assets/spriteStandards.ts';
import { TILE_SIZE } from '../domain/index.ts';
import { PLAYER_FOOTPRINT, WorldMapDefinitionSchema, type WorldMapInput } from '../world/index.ts';

const provenance = { creatorOrTool: 'test', date: '2026-12-16', licenseOrUsageRights: 'test', source: 'test' };
const image = (id: string, w: number, h: number, status: Extract<AssetDefinition, { kind: 'image' }>['status']): AssetDefinition => ({
  id,
  kind: 'image',
  fallbackAssetId: 'placeholder.structure',
  sourceSize: { width: w, height: h },
  provenance,
  status,
  description: id,
});

function mapUsing(assetId: string, displaySize: { width: number; height: number }, occluderAssetId?: string) {
  const input: WorldMapInput = {
    id: 'ranch',
    name: 'Fixture',
    regionLabel: 'Test',
    ambientDescription: 'Fixture',
    bounds: { width: 400, height: 300 },
    terrain: { palette: { ground: '#000000', groundAlt: '#000000', path: '#000000', cliff: '#000000', accent: '#000000' }, paths: [] },
    spawns: [{ id: 'default', purpose: 'default', position: { x: 40, y: 40 } }],
    objects: [
      {
        id: 'shed',
        position: { x: 200, y: 200 },
        visuals: [{ assetId, displaySize }],
        colliders: [{ id: 'body', kind: 'rectangle', offset: { x: -50, y: -60 }, width: 100, height: 60 }],
        ...(occluderAssetId
          ? { occlusion: [{ id: 'roof', visual: { assetId: occluderAssetId, displaySize }, region: { kind: 'rectangle', id: 'roof', offset: { x: -50, y: -90 }, width: 100, height: 30 }, behavior: 'fade-when-actor-behind' }] }
          : {}),
      },
    ],
  } as WorldMapInput;
  return WorldMapDefinitionSchema.parse(input);
}

describe('GUG-036 sprite standards: constants agree with the engine', () => {
  it('uses the domain tile size and the GUG-010 player footprint', () => {
    expect(SPRITE_STANDARDS.tileSize).toBe(TILE_SIZE);
    // The footprint must fit inside the standard character silhouette.
    expect(PLAYER_FOOTPRINT.height).toBeLessThan(SPRITE_STANDARDS.characterHeight.min);
    expect(SPRITE_STANDARDS.characterHeight.max).toBe(48); // the v1.0 player canvas height
  });
});

describe('GUG-036 checkSpriteStandards', () => {
  it('accepts an approved asset drawn at exactly 2× density', () => {
    const reg = new Map([['art.shed', image('art.shed', 200, 180, 'approved')]]);
    expect(checkSpriteStandards(reg, [mapUsing('art.shed', { width: 100, height: 90 })])).toEqual([]);
  });

  it('rejects a use at the wrong density and says what size is needed', () => {
    const reg = new Map([['art.shed', image('art.shed', 1536, 1024, 'approved')]]);
    const issues = checkSpriteStandards(reg, [mapUsing('art.shed', { width: 264, height: 176 })]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ assetId: 'art.shed', where: 'ranch/shed/visuals[0]' });
    expect(issues[0]!.reason).toContain('must be 528×352 texels (2×), not 1536×1024');
  });

  it('checks occluder visuals too', () => {
    const reg = new Map([
      ['art.shed', image('art.shed', 200, 180, 'in-engine-review')],
      ['art.shed-roof', image('art.shed-roof', 100, 90, 'in-engine-review')],
    ]);
    const issues = checkSpriteStandards(reg, [mapUsing('art.shed', { width: 100, height: 90 }, 'art.shed-roof')]);
    expect(issues.map((i) => i.where)).toEqual(['ranch/shed/occlusion/roof']);
  });

  it('rejects odd, fractional and oversized textures', () => {
    const reg = new Map([
      ['a.odd', image('a.odd', 201, 180, 'approved')],
      ['a.big', image('a.big', 4096, 200, 'approved')],
    ]);
    const reasons = checkSpriteStandards(reg, []).map((i) => `${i.assetId}: ${i.reason}`);
    expect(reasons).toEqual([
      'a.odd: source width 201 must be an even whole number of texels',
      'a.big: source width 4096 exceeds the 2048 texel limit',
    ]);
  });

  it('does not hold concept work (draft, technical or art review) to the runtime standard', () => {
    for (const status of ['draft', 'technical-review', 'art-review', 'superseded'] as const) {
      const reg = new Map([['art.shed', image('art.shed', 1537, 1024, status)]]);
      expect(checkSpriteStandards(reg, [mapUsing('art.shed', { width: 264, height: 176 })]), status).toEqual([]);
    }
  });

  it('passes on the shipped content (procedural placeholders only today)', () => {
    expect(checkSpriteStandards(ASSET_REGISTRY, Object.values(WORLD_MAPS))).toEqual([]);
  });
});
