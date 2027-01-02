import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { locationGeometry, TILE_SIZE } from '../domain/index.ts';
import { MAPS, mapFor, validateContentRegistry, worldMapFor } from '../content/index.ts';
import { findNearestInteractable, isPositionWalkable, resolveMovement } from '../game/collision.ts';

// GUG-010 migration proof. The golden fixture was captured from the v1.0 implementation
// (commit 41a4823) before migration. It must never be regenerated from new code.
interface GoldenMap {
  step: number;
  width: number;
  height: number;
  walkable: string;
  nearestStep: number;
  nearest: string[];
  path: number[];
}
const golden = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/tests/fixtures/v1-geometry-golden.json'), 'utf8'),
) as { maps: Record<string, GoldenMap> };

/**
 * Approved, deliberate geometry migrations since v1.0. Inside these rectangles walkability and the
 * nearest interactable may differ from the golden; everywhere else they must still match exactly.
 * Each entry needs an issue and an approval: never widen one to make a test pass.
 */
const APPROVED_MIGRATIONS: Record<'ranch' | 'canyon' | 'observatory', { why: string; x: number; y: number; width: number; height: number }[]> = {
  ranch: [
    // GUG-037, approved 2026-12-17 (issue #37): the Wayfarer at true scale moves west, its boarding
    // point moves to the ramp foot, and an ironwood trunk is added in the east yard.
    { why: 'Wayfarer, pad and ironwood', x: 856, y: 400, width: 328, height: 280 },
    // GUG-037: radio and locker hotspots move onto the console and locker painted on the porch.
    { why: 'radio hotspot', x: 488, y: 248, width: 128, height: 144 },
    { why: 'locker hotspot', x: 632, y: 248, width: 128, height: 144 },
    // GUG-037: the greenhouse hotspot moves from its east wall to in front of the painted door.
    { why: 'greenhouse hotspot', x: 200, y: 440, width: 160, height: 192 },
    // GUG-044 (decision recorded in its PR): a boarding ramp hotspot beside the pad takes the nearest
    // interactable for the ground south of the ship's east end, where the pad's own hotspot was before.
    { why: 'Wayfarer boarding ramp', x: 1040, y: 650, width: 100, height: 70 },
  ],
  canyon: [],
  observatory: [
    // GUG-046, approved 2026-12-22 (issue #46): a telescope is added beside the moon window.
    { why: 'telescope', x: 296, y: 160, width: 72, height: 40 },
    // GUG-046, approved 2026-12-31 (issue #46; A-6 in ASSET-APPROVAL.md): the star chart table,
    // relay rack and the other props now have art, so they get footprints instead of being walked through.
    { why: 'star chart table', x: 632, y: 208, width: 112, height: 44 },
    { why: 'relay rack', x: 760, y: 384, width: 80, height: 44 },
    { why: 'battery bank', x: 88, y: 416, width: 96, height: 48 },
    { why: 'power junction', x: 112, y: 488, width: 64, height: 40 },
    { why: 'salvage crate (equipment cases)', x: 112, y: 328, width: 64, height: 40 },
    { why: 'utility shelf', x: 80, y: 272, width: 96, height: 40 },
    { why: 'workbench', x: 768, y: 272, width: 104, height: 40 },
    { why: 'instrument trolley', x: 816, y: 496, width: 64, height: 36 },
  ],
};

function migrated(loc: keyof typeof APPROVED_MIGRATIONS, x: number, y: number): boolean {
  return APPROVED_MIGRATIONS[loc].some((r) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height);
}

describe.each(['ranch', 'canyon', 'observatory'] as const)('v1.0 behaviour preserved on %s', (loc) => {
  const g = golden.maps[loc]!;
  const map = mapFor(loc);

  it('keeps identical map bounds', () => {
    expect([map.cols * TILE_SIZE, map.rows * TILE_SIZE]).toEqual([g.width, g.height]);
    expect([map.geometry.bounds.width, map.geometry.bounds.height]).toEqual([g.width, g.height]);
  });

  it('keeps identical walkability on an 8px grid, outside approved migrations', () => {
    let bits = '';
    for (let y = 0; y <= g.height; y += g.step) {
      for (let x = 0; x <= g.width; x += g.step) bits += isPositionWalkable(x, y, map.geometry) ? '1' : '0';
    }
    expect(bits.length).toBe(g.walkable.length);
    const mismatches: string[] = [];
    const cols = g.width / g.step + 1;
    for (let i = 0; i < bits.length && mismatches.length < 10; i++) {
      const [x, y] = [(i % cols) * g.step, Math.floor(i / cols) * g.step];
      if (bits[i] !== g.walkable[i] && !migrated(loc, x, y)) mismatches.push(`(${x}, ${y})`);
    }
    expect(mismatches).toEqual([]);
  });

  it('selects the identical nearest interactable on a 16px grid, outside approved migrations', () => {
    const mismatches: string[] = [];
    let i = 0;
    for (let y = 0; y <= g.height; y += g.nearestStep) {
      for (let x = 0; x <= g.width; x += g.nearestStep, i++) {
        const now = findNearestInteractable({ x, y }, map.interactables)?.id ?? '';
        if (now !== g.nearest[i] && !migrated(loc, x, y)) mismatches.push(`(${x}, ${y}) ${g.nearest[i]} → ${now}`);
      }
    }
    expect(i).toBe(g.nearest.length);
    expect(mismatches).toEqual([]);
  });

  // The fixture records [player x, player y, Scout x, Scout y] every 20 steps. GUG-011 replaced
  // Scout's v1.0 follow rule (approved), so only the player's half is still compared; the fixture
  // itself is unchanged. Scout's behaviour is covered by scoutNavigation.test.ts.
  it('reproduces an identical 4,000-step player walk', () => {
    let p = { ...map.spawn };
    const path: number[] = [];
    let seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 4000; i++) {
      const a = rnd() * Math.PI * 2;
      const s = 1 + rnd() * 6;
      p = resolveMovement(p, Math.cos(a) * s, Math.sin(a) * s, map.geometry);
      if (i % 20 === 0) path.push(Math.round(p.x * 100), Math.round(p.y * 100));
    }
    expect(path).toEqual(g.path.filter((_, i) => i % 4 < 2));
  });
});

describe('GUG-037 ranch migration', () => {
  const map = mapFor('ranch');
  const nearest = (x: number, y: number) => findNearestInteractable({ x, y }, map.interactables)?.id;

  it('frees the v1.0 hull and blocks the new one', () => {
    expect(isPositionWalkable(1096, 450, map.geometry)).toBe(true);
    expect(isPositionWalkable(1000, 560, map.geometry)).toBe(false);
  });

  it('boards the Wayfarer at the foot of its ramp, and the travel regions follow', () => {
    expect(nearest(1002, 628)).toBe('ranch-wayfarer');
    expect(isPositionWalkable(1002, 628, map.geometry)).toBe(true);
    const def = worldMapFor('ranch');
    // Both flight destinations follow the pad; the boarding ramp (GUG-044) has its own region.
    for (const t of def.transitions.filter((t) => t.interactionId === 'ranch-wayfarer')) expect(t.region).toEqual({ x: 978, y: 604, width: 48, height: 48 });
  });

  it('puts the radio and locker hotspots in front of the painted console and locker', () => {
    expect(nearest(536, 336)).toBe('ranch-radio');
    expect(nearest(684, 336)).toBe('ranch-locker');
  });

  it('uses the greenhouse from in front of its door', () => {
    expect(nearest(244, 592)).toBe('ranch-greenhouse');
    expect(isPositionWalkable(244, 592, map.geometry)).toBe(true);
  });
});

describe('migrated content', () => {
  it('passes structural and semantic validation with no diagnostics', () => {
    expect(validateContentRegistry().errors).toEqual([]);
  });

  it('keeps every v1.0 interaction ID', () => {
    const ids = Object.values(MAPS).flatMap((m) => m.interactables.map((i) => i.id)).sort();
    expect(ids).toEqual(
      [
        'ranch-radio', 'ranch-locker', 'ranch-wayfarer', 'ranch-workshop', 'ranch-greenhouse', 'ranch-antenna',
        'canyon-wayfarer', 'survey-post-north', 'survey-post-ridge', 'survey-post-basin', 'canyon-buried-cable',
        'canyon-observatory-gate', 'observatory-salvage-crate', 'observatory-power', 'observatory-relay',
        'observatory-console', 'observatory-chart', 'observatory-exit',
        // GUG-044: the boarding ramp and the Wayfarer's cabin.
        'ranch-wayfarer-hatch', 'wayfarer-exit', 'wayfarer-helm', 'wf-seat', 'wf-chart-table', 'wf-rack', 'wf-bunk', 'wf-galley',
        'wf-locker', 'wf-bench', 'wf-dog-bed',
      ].sort(),
    );
  });

  it('derives v1.0 targetLocation values from transitions', () => {
    const targets = Object.fromEntries(
      Object.values(MAPS).flatMap((m) => m.interactables.filter((i) => i.targetLocation).map((i) => [i.id, i.targetLocation])),
    );
    expect(targets).toEqual({
      'canyon-observatory-gate': 'observatory',
      'observatory-exit': 'canyon',
      // GUG-044
      'ranch-wayfarer-hatch': 'wayfarer',
      'wayfarer-exit': 'ranch',
    });
  });

  it('takes bounds and default spawn from the domain (no duplicate definitions)', () => {
    for (const loc of ['ranch', 'canyon', 'observatory'] as const) {
      const def = worldMapFor(loc);
      expect(def.bounds).toEqual({ width: locationGeometry(loc).widthPx, height: locationGeometry(loc).heightPx });
      expect(def.spawns.find((s) => s.purpose === 'default')?.position).toEqual(locationGeometry(loc).spawn);
    }
  });
});
