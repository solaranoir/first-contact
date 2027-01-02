import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  SCOUT_ANIMATION_ASSET_IDS,
  SCOUT_CELL,
  SCOUT_CLIP_DIRECTIONS,
  SCOUT_CLIP_NAMES,
  SCOUT_IDLE_TIMES,
  SCOUT_SEGMENTS,
  clipDirection,
  scoutAnimAssetId,
  scoutClipFrames,
} from '../content/assets/scoutAnimation.ts';
import { ASSET_REGISTRY } from '../content/assets/assetRegistry.ts';
import { PRODUCTION_IMAGE_URLS } from '../game/rendering/productionArt.ts';
import { ASSET_BUDGETS, textureBytes } from '../game/rendering/assetLoading.ts';
import { SCOUT_STANDING, stepScoutAnimation, type ScoutAnimation } from '../game/actors/scoutAnimation.ts';

interface Input { dt: number; moved: boolean; distance: number; reducedMotion: boolean; excite?: boolean }
const still: Input = { dt: 0.1, moved: false, distance: 0, reducedMotion: false };
const run = (a: ScoutAnimation, seconds: number, input: Partial<Input> = {}) => {
  let cur = a;
  const seen: string[] = [];
  for (let t = 0; t < seconds; t += still.dt) {
    cur = stepScoutAnimation(cur, { ...still, ...input });
    seen.push(`${cur.clip}`);
  }
  return { cur, seen };
};

describe('GUG-043 Scout animation assets', () => {
  it('registers every clip x direction strip with a file of frames x 76 by 56 px', () => {
    let decoded = 0;
    for (const id of SCOUT_ANIMATION_ASSET_IDS) {
      expect(ASSET_REGISTRY.get(id), `${id} is registered`).toBeTruthy();
      const url = PRODUCTION_IMAGE_URLS[id];
      expect(url, `${id} has a file`).toBeTruthy();
      const head = readFileSync(url!.replace(/^\//, '').replace(/\?.*$/, '')).subarray(0, 24);
      const [, clip, dir] = /^art\.scout-anim-(\w+)-(\w+)$/.exec(id)!;
      const frames = scoutClipFrames(clip as never, dir as never);
      expect(head.readUInt32BE(16), `${id} width`).toBe(frames * SCOUT_CELL.width);
      expect(head.readUInt32BE(20), `${id} height`).toBe(SCOUT_CELL.height);
      decoded += textureBytes(head.readUInt32BE(16), head.readUInt32BE(20));
    }
    expect(decoded, 'all strips decoded').toBeLessThanOrEqual(ASSET_BUDGETS.scoutAnimationBytes);
  });

  it('draws the cell at exactly 2x (S-5) and names strips per S-10', () => {
    expect(SCOUT_CELL.width % 2).toBe(0);
    expect(SCOUT_CELL.height % 2).toBe(0);
    expect(scoutAnimAssetId('sit', 'east')).toBe('art.scout-anim-sit-east');
    expect(SCOUT_ANIMATION_ASSET_IDS).toHaveLength(SCOUT_CLIP_NAMES.reduce((n, c) => n + SCOUT_CLIP_DIRECTIONS[c].length, 0));
  });

  it('uses the nearest drawn view for a pose he has no art for', () => {
    expect(clipDirection('sit', 'north')).toBe('south');
    expect(clipDirection('sniff', 'north')).toBe('south');
    expect(clipDirection('excited', 'north')).toBe('south');
    expect(clipDirection('sleep', 'south')).toBe('east');
    expect(clipDirection('sleep', 'north')).toBe('east');
    expect(clipDirection('walk', 'north')).toBe('north');
    expect(clipDirection('idle', 'west')).toBe('west');
  });

  it('every segment indexes frames every direction of its clip has', () => {
    for (const seg of Object.values(SCOUT_SEGMENTS)) {
      for (const d of SCOUT_CLIP_DIRECTIONS[seg.clip]) expect(Math.max(...seg.frames)).toBeLessThan(scoutClipFrames(seg.clip, d));
    }
  });
});

describe('GUG-043 Scout state machine', () => {
  it('idles, then sniffs, sits and finally sleeps when left standing', () => {
    const { seen } = run(SCOUT_STANDING, SCOUT_IDLE_TIMES.sleep + 15);
    const order = seen.filter((c, i) => i === 0 || c !== seen[i - 1]);
    expect(order[0]).toBe('idle');
    expect(order).toContain('sniff');
    expect(order.indexOf('sit')).toBeGreaterThan(order.indexOf('sniff'));
    expect(order.indexOf('sleep')).toBeGreaterThan(order.indexOf('sit'));
    expect(order.at(-1)).toBe('sleep');
  });

  it('sniffs once and returns to idle before sitting', () => {
    const { seen } = run(SCOUT_STANDING, SCOUT_IDLE_TIMES.sit - 0.5);
    const order = seen.filter((c, i) => i === 0 || c !== seen[i - 1]);
    expect(order).toEqual(['idle', 'sniff', 'idle']);
  });

  it('walks by distance and stops back at idle with the timer reset', () => {
    let a = run(SCOUT_STANDING, 5).cur;
    const frames = new Set<number>();
    for (let i = 0; i < 40; i++) {
      a = stepScoutAnimation(a, { ...still, moved: true, distance: 1.5 });
      expect(a.clip).toBe('walk');
      frames.add(a.frame);
    }
    expect(frames.size).toBe(6);
    a = stepScoutAnimation(a, still);
    expect(a.clip).toBe('idle');
    expect(a.still).toBeLessThan(0.2);
  });

  it('moving wakes him from sitting or sleeping', () => {
    const sleeping = run(SCOUT_STANDING, SCOUT_IDLE_TIMES.sleep + 10).cur;
    expect(sleeping.clip).toBe('sleep');
    expect(stepScoutAnimation(sleeping, { ...still, moved: true, distance: 2 }).clip).toBe('walk');
  });

  it('gets excited once when the player uses something, then idles', () => {
    let a = stepScoutAnimation(SCOUT_STANDING, { ...still, excite: true });
    expect(a.clip).toBe('excited');
    a = run(a, 2).cur;
    expect(a.clip).toBe('idle');
  });

  it('excitement wakes a sitting Scout but does not stop a walking one', () => {
    const sitting = run(SCOUT_STANDING, SCOUT_IDLE_TIMES.sit + 2).cur;
    expect(sitting.clip).toBe('sit');
    expect(stepScoutAnimation(sitting, { ...still, excite: true }).clip).toBe('excited');
    expect(stepScoutAnimation(SCOUT_STANDING, { ...still, moved: true, distance: 2, excite: true }).clip).toBe('walk');
  });

  it('holds idle frame 0 under reduced motion, whatever happens', () => {
    for (const input of [still, { ...still, moved: true, distance: 3 }, { ...still, excite: true }]) {
      const a = stepScoutAnimation(SCOUT_STANDING, { ...input, reducedMotion: true });
      expect(a.clip).toBe('idle');
      expect(a.frame).toBe(0);
    }
    expect(run(SCOUT_STANDING, 60, { reducedMotion: true }).seen.every((c) => c === 'idle')).toBe(true);
  });
});
