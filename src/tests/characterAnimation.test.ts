import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ANIM_CELL,
  COWGIRL_ANIMATION_ASSET_IDS,
  COWGIRL_CLIPS,
  COWGIRL_CLIP_NAMES,
  INTERACTION_CLIP,
  cowgirlAnimAssetId,
} from '../content/assets/characterAnimation.ts';
import { DIRECTIONS, OUTFITS } from '../content/assets/characterArt.ts';
import { ASSET_REGISTRY } from '../content/assets/assetRegistry.ts';
import { InteractableKindSchema } from '../world/schemas.ts';
import { PRODUCTION_IMAGE_URLS } from '../game/rendering/productionArt.ts';
import { STANDING, stepCowgirlAnimation, type CowgirlAnimation } from '../game/actors/cowgirlAnimation.ts';

const still = { dt: 0.1, moved: false, distance: 0, reducedMotion: false } as const;

describe('GUG-042 cowgirl animation assets', () => {
  it('registers every outfit x clip x direction strip, with a file of frames x 60 by 92 px', () => {
    expect(COWGIRL_ANIMATION_ASSET_IDS).toHaveLength(OUTFITS.length * COWGIRL_CLIP_NAMES.length * DIRECTIONS.length);
    for (const id of COWGIRL_ANIMATION_ASSET_IDS) {
      const def = ASSET_REGISTRY.get(id);
      expect(def, `${id} is registered`).toBeTruthy();
      const url = PRODUCTION_IMAGE_URLS[id];
      expect(url, `${id} has a file`).toBeTruthy();
      const head = readFileSync(url!.replace(/^\//, '').replace(/\?.*$/, '')).subarray(0, 24);
      const clip = COWGIRL_CLIP_NAMES.find((c) => id.includes(`-${c}-`))!;
      expect(head.readUInt32BE(16), `${id} width`).toBe(COWGIRL_CLIPS[clip].frames * ANIM_CELL.width);
      expect(head.readUInt32BE(20), `${id} height`).toBe(ANIM_CELL.height);
    }
  });

  it('draws the cell at exactly 2x (S-5) and is named per S-10', () => {
    expect(ANIM_CELL.width % 2).toBe(0);
    expect(ANIM_CELL.height).toBe(92);
    expect(cowgirlAnimAssetId('sage', 'walk', 'east')).toBe('art.cowgirl-anim-sage-walk-east');
  });

  it('maps every interactable kind to a clip or to none', () => {
    for (const kind of InteractableKindSchema.options) expect(kind in INTERACTION_CLIP, kind).toBe(true);
    expect(INTERACTION_CLIP['survey-post']).toBe('crouch');
    expect(INTERACTION_CLIP['buried-cable']).toBe('crouch');
    expect(INTERACTION_CLIP.wayfarer).toBeNull();
  });
});

describe('GUG-042 animation state machine', () => {
  it('idles and loops through the idle frames', () => {
    let a: CowgirlAnimation = STANDING;
    const seen = new Set<number>();
    for (let i = 0; i < 30; i++) {
      a = stepCowgirlAnimation(a, still);
      expect(a.clip).toBe('idle');
      seen.add(a.frame);
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });

  it('walks by distance: a full cycle covers all six frames and stopping returns to idle', () => {
    let a: CowgirlAnimation = STANDING;
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      a = stepCowgirlAnimation(a, { ...still, moved: true, distance: 2 });
      expect(a.clip).toBe('walk');
      seen.add(a.frame);
    }
    expect(seen.size).toBe(6);
    expect(stepCowgirlAnimation(a, still).clip).toBe('idle');
  });

  it('does not advance the walk while she is not moving', () => {
    const a = stepCowgirlAnimation(STANDING, { ...still, moved: true, distance: 5 });
    const b = stepCowgirlAnimation(a, { ...still, moved: true, distance: 0.0001 });
    expect(b.frame).toBe(a.frame);
  });

  it('plays an interaction clip once, then returns to idle', () => {
    let a = stepCowgirlAnimation(STANDING, { ...still, start: 'use' });
    expect(a.clip).toBe('use');
    expect(a.frame).toBe(0);
    let steps = 0;
    while (a.clip === 'use' && steps++ < 200) a = stepCowgirlAnimation(a, still);
    expect(a.clip).toBe('idle');
    expect(steps).toBeLessThan(200);
    const total = COWGIRL_CLIPS.use.sequence.length / COWGIRL_CLIPS.use.fps;
    expect(steps * still.dt).toBeGreaterThanOrEqual(total - still.dt);
  });

  it('crouches through every crouch frame', () => {
    let a = stepCowgirlAnimation(STANDING, { ...still, start: 'crouch' });
    const seen = new Set<number>([a.frame]);
    while (a.clip === 'crouch') {
      a = stepCowgirlAnimation(a, { ...still, dt: 0.05 });
      if (a.clip === 'crouch') seen.add(a.frame);
    }
    expect(seen.size).toBe(COWGIRL_CLIPS.crouch.frames);
  });

  it('moving cancels an interaction clip', () => {
    const a = stepCowgirlAnimation(STANDING, { ...still, start: 'crouch' });
    expect(stepCowgirlAnimation(a, { ...still, moved: true, distance: 1 }).clip).toBe('walk');
  });

  it('holds idle frame 0 under reduced motion, whatever happens', () => {
    for (const input of [still, { ...still, moved: true, distance: 3 }, { ...still, start: 'use' as const }]) {
      const a = stepCowgirlAnimation(STANDING, { ...input, reducedMotion: true });
      expect(a).toEqual({ clip: 'idle', frame: 0, progress: 0 });
    }
  });

  it('every clip sequence indexes frames that exist', () => {
    for (const name of COWGIRL_CLIP_NAMES) {
      const c = COWGIRL_CLIPS[name];
      expect(Math.max(...c.sequence)).toBeLessThan(c.frames);
    }
  });
});
