import { describe, expect, it } from 'vitest';
import { worldMapFor } from '../content/index.ts';
import { SHADOWED_MAPS, contactShadowShapes, shouldCastContactShadow, type ShadowShape } from '../game/rendering/contactShadows.ts';
import { buildRenderPlan, resolveWorldGeometry, type VisualRenderItem } from '../world/index.ts';

type MapId = 'ranch' | 'canyon' | 'observatory';
const plan = (mapId: MapId) => buildRenderPlan(worldMapFor(mapId), []);
const visuals = (mapId: MapId) => plan(mapId).filter((i): i is VisualRenderItem => i.kind === 'visual');

const centre = (s: ShadowShape) => (s.kind === 'ellipse' ? { x: s.cx, y: s.cy } : { x: s.x + s.width / 2, y: s.y + s.height / 2 });
/** Objects whose shadow is deliberately split or dappled rather than one cast pool. */
const SPLIT = new Set(['art.canyon-arch', 'art.kit-ranch-gate']);

describe('GUG-047 contact shadows', () => {
  it('fall only on the outdoor maps', () => {
    expect([...SHADOWED_MAPS].sort()).toEqual(['canyon', 'ranch']);
    expect(contactShadowShapes('observatory', plan('observatory'))).toEqual([]);
    expect(contactShadowShapes('ranch', plan('ranch')).length).toBeGreaterThan(20);
    expect(contactShadowShapes('canyon', plan('canyon')).length).toBeGreaterThan(20);
  });

  it('are cast only by standing world objects, never by ground decals, fences, pennants or the landing pad', () => {
    for (const mapId of ['ranch', 'canyon'] as const) {
      const byKey = new Map(visuals(mapId).map((v) => [v.key, v]));
      for (const s of contactShadowShapes(mapId, plan(mapId))) {
        const v = byKey.get(s.source)!;
        expect(v.layer, s.source).toBe('world-object');
        expect(shouldCastContactShadow(v.assetId, v.layer)).toBe(true);
      }
    }
    for (const id of ['art.landing-pad', 'art.fence-horizontal', 'art.pennant-rust', 'art.kit-grass-wide', 'art.canyon-v3-escarpment-ridge']) {
      expect(shouldCastContactShadow(id, 'world-object'), id).toBe(false);
    }
    expect(shouldCastContactShadow('art.ranch-cabin', 'ground-detail')).toBe(false);
    expect(shouldCastContactShadow('art.ranch-cabin', 'world-object')).toBe(true);
  });

  it('every casting object on the outdoor maps gets one', () => {
    for (const mapId of ['ranch', 'canyon'] as const) {
      const casting = visuals(mapId).filter((v) => shouldCastContactShadow(v.assetId, v.layer)).map((v) => v.key);
      const shadowed = new Set(contactShadowShapes(mapId, plan(mapId)).map((s) => s.source));
      expect(casting.filter((k) => !shadowed.has(k))).toEqual([]);
    }
  });

  it('share an upper-left light: the darkest part of each shadow sits at the base, at or right of centre', () => {
    for (const mapId of ['ranch', 'canyon'] as const) {
      const byKey = new Map(visuals(mapId).map((v) => [v.key, v]));
      const groups = new Map<string, ShadowShape[]>();
      for (const s of contactShadowShapes(mapId, plan(mapId))) groups.set(s.source, [...(groups.get(s.source) ?? []), s]);
      for (const [key, shapes] of groups) {
        const v = byKey.get(key)!;
        if (SPLIT.has(v.assetId)) continue;
        const darkest = shapes.reduce((a, b) => (b.alpha > a.alpha ? b : a));
        const c = centre(darkest);
        const { x, y, width, height } = v.rect;
        expect(c.x, `${key} falls right`).toBeGreaterThanOrEqual(x + width / 2 - 0.5);
        expect(c.y, `${key} at its base`).toBeGreaterThanOrEqual(y + height / 2);
        expect(c.y, `${key} at its base`).toBeLessThanOrEqual(y + height + 8);
      }
    }
  });

  it('stay subtle and the same warm dark tone', () => {
    for (const mapId of ['ranch', 'canyon'] as const) {
      for (const s of contactShadowShapes(mapId, plan(mapId))) {
        expect(s.alpha).toBeGreaterThan(0);
        expect(s.alpha).toBeLessThanOrEqual(0.25);
        expect([0x1c1712, 0x1c1210]).toContain(s.color);
        expect(s.width).toBeGreaterThan(0);
        expect(s.height).toBeGreaterThan(0);
      }
    }
  });

  it('give the ironwood a dappled canopy shadow and split the arch over its two pillars', () => {
    const ranch = contactShadowShapes('ranch', plan('ranch'));
    const ironwoodKey = visuals('ranch').find((v) => v.assetId === 'art.ironwood-trunk')!.key;
    const lobes = ranch.filter((s) => s.source === ironwoodKey && s.alpha < 0.1);
    expect(lobes.length).toBeGreaterThanOrEqual(5);

    const arch = visuals('canyon').find((v) => v.assetId === 'art.canyon-arch');
    if (arch) {
      const pillars = contactShadowShapes('canyon', plan('canyon')).filter((s) => s.source === arch.key);
      expect(pillars).toHaveLength(2);
      const mid = arch.rect.x + arch.rect.width / 2;
      expect(pillars.map((p) => Math.sign(centre(p).x - mid)).sort()).toEqual([-1, 1]);
    }
  });

  it('are deterministic and leave collision geometry unchanged', () => {
    for (const mapId of ['ranch', 'canyon'] as const) {
      const map = worldMapFor(mapId);
      const before = resolveWorldGeometry(map).revision;
      const p = plan(mapId);
      const snapshot = JSON.stringify(p);
      expect(contactShadowShapes(mapId, p)).toEqual(contactShadowShapes(mapId, plan(mapId)));
      expect(JSON.stringify(p)).toBe(snapshot); // the render plan is read, never changed
      expect(resolveWorldGeometry(map).revision).toBe(before);
    }
  });
});
