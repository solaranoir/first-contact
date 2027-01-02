import {
  COWGIRL_CLIPS,
  WALK_CYCLE_UNITS,
  type CowgirlClip,
} from '../../content/assets/characterAnimation.ts';

/**
 * GUG-042: which clip and frame the cowgirl shows. Phaser-free, so it can be tested.
 *
 * - Standing: the idle clip loops.
 * - Moving: the walk clip, advanced by distance walked (one cycle per WALK_CYCLE_UNITS), so her feet
 *   keep pace with the ground. Moving cancels anything else.
 * - Interacting: `use` or `crouch` plays once from standing and returns to idle. Moving cancels it.
 * - Reduce motion: always idle frame 0, and nothing cycles.
 * A timed clip that is paused (the world stops behind a panel) simply stops advancing, because time
 * only moves with `dt`.
 */
export interface CowgirlAnimation {
  readonly clip: CowgirlClip;
  /** Index into the strip (0-based), already through the clip's sequence. */
  readonly frame: number;
  /** Seconds into a timed clip, or world units walked into the walk cycle. */
  readonly progress: number;
}

export const STANDING: CowgirlAnimation = Object.freeze({ clip: 'idle', frame: 0, progress: 0 });

export interface AnimationInput {
  readonly dt: number;
  /** Did she move this frame, and how far (world units)? */
  readonly moved: boolean;
  readonly distance: number;
  readonly reducedMotion: boolean;
  /** An interaction's clip, when one has just begun. */
  readonly start?: CowgirlClip | null;
}

const at = (clip: CowgirlClip, progress: number): CowgirlAnimation => {
  const def = COWGIRL_CLIPS[clip];
  const seq = def.sequence;
  let index: number;
  if (clip === 'walk') index = Math.floor((progress / WALK_CYCLE_UNITS) * seq.length) % seq.length;
  else if (def.loop) index = Math.floor(progress * def.fps) % seq.length;
  else index = Math.min(seq.length - 1, Math.floor(progress * def.fps));
  return { clip, frame: seq[index] ?? 0, progress };
};

/** True once a one-shot clip has played its whole sequence. */
const finished = (clip: CowgirlClip, progress: number): boolean => {
  const def = COWGIRL_CLIPS[clip];
  return !def.loop && Math.floor(progress * def.fps) >= def.sequence.length;
};

export function stepCowgirlAnimation(current: CowgirlAnimation, input: AnimationInput): CowgirlAnimation {
  if (input.reducedMotion) return STANDING;
  const { clip } = current;
  if (input.moved) {
    const progress = clip === 'walk' ? current.progress + input.distance : input.distance;
    return at('walk', progress);
  }
  if (input.start && COWGIRL_CLIPS[input.start]) return at(input.start, 0);
  if (clip === 'walk') return at('idle', 0);
  if (clip === 'use' || clip === 'crouch') {
    const progress = current.progress + input.dt;
    return finished(clip, progress) ? at('idle', 0) : at(clip, progress);
  }
  return at('idle', current.progress + input.dt);
}
