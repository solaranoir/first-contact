import {
  SCOUT_IDLE_TIMES,
  SCOUT_SEGMENTS,
  SCOUT_WALK_CYCLE_UNITS,
  type ScoutClip,
  type ScoutSegment,
} from '../../content/assets/scoutAnimation.ts';

/**
 * GUG-043: which clip and frame Scout shows. Phaser-free, so it can be tested.
 *
 * - Moving: the walk clip, advanced by distance trotted. Moving cancels any pose.
 * - Standing: idle loops. Still for a few seconds he sniffs once; then sits down and breathes;
 *   after a long while he stands, lies down and sleeps.
 * - Excited: a one-shot (the player used something). It interrupts a pose and plays if he isn't moving.
 * - Reduce motion: always idle frame 0, and nothing cycles.
 * Time only moves with `dt`, so a paused world holds the pose.
 */
export interface ScoutAnimation {
  readonly clip: ScoutClip;
  /** Index into the strip (0-based). */
  readonly frame: number;
  /** The segment being played, and how long (seconds) or how far (walk, world units) into it. */
  readonly segment: ScoutSegment;
  readonly progress: number;
  /** Segments waiting to play after this one (a stand-up before a lie-down). */
  readonly queue: readonly ScoutSegment[];
  /** Seconds standing still, and which idle milestones (sniff, sit, sleep) have fired. */
  readonly still: number;
  readonly milestone: 0 | 1 | 2 | 3;
}

const frameAt = (seg: ScoutSegment, progress: number): number => {
  const n = seg.frames.length;
  if (seg.clip === 'walk') return seg.frames[Math.floor((progress / SCOUT_WALK_CYCLE_UNITS) * n) % n] ?? 0;
  const i = Math.floor(progress * seg.fps);
  return seg.frames[seg.loop ? i % n : Math.min(n - 1, i)] ?? 0;
};

const done = (seg: ScoutSegment, progress: number) => !seg.loop && Math.floor(progress * seg.fps) >= seg.frames.length;

const play = (segment: ScoutSegment, progress: number, queue: readonly ScoutSegment[], still: number, milestone: ScoutAnimation['milestone']): ScoutAnimation => ({
  clip: segment.clip,
  frame: frameAt(segment, progress),
  segment,
  progress,
  queue,
  still,
  milestone,
});

export const SCOUT_STANDING: ScoutAnimation = Object.freeze(play(SCOUT_SEGMENTS.idle, 0, [], 0, 0));

export interface ScoutAnimationInput {
  readonly dt: number;
  readonly moved: boolean;
  readonly distance: number;
  readonly reducedMotion: boolean;
  /** The player used something: he gets excited. */
  readonly excite?: boolean;
}

export function stepScoutAnimation(cur: ScoutAnimation, input: ScoutAnimationInput): ScoutAnimation {
  if (input.reducedMotion) return SCOUT_STANDING;
  if (input.moved) {
    const progress = cur.segment === SCOUT_SEGMENTS.walk ? cur.progress + input.distance : input.distance;
    return play(SCOUT_SEGMENTS.walk, progress, [], 0, 0);
  }
  if (input.excite) return play(SCOUT_SEGMENTS.excited, 0, [], 0, 0);

  const { segment, queue, milestone } = cur;
  const progress = cur.progress + input.dt;
  const still = cur.still + input.dt;

  // Walking stopped: back to standing (and the stillness timer starts).
  if (segment === SCOUT_SEGMENTS.walk) return play(SCOUT_SEGMENTS.idle, 0, [], 0, 0);

  // A finished one-shot hands over to the next queued segment, or settles into what follows it.
  if (done(segment, progress)) {
    const next = queue[0];
    if (next) return play(next, 0, queue.slice(1), still, milestone);
    if (segment === SCOUT_SEGMENTS.sitDown) return play(SCOUT_SEGMENTS.sitHold, 0, [], still, milestone);
    if (segment === SCOUT_SEGMENTS.layDown) return play(SCOUT_SEGMENTS.sleepHold, 0, [], still, milestone);
    return play(SCOUT_SEGMENTS.idle, 0, [], still, milestone);
  }

  // Standing still long enough starts the next idle behaviour, once each.
  const standing = segment === SCOUT_SEGMENTS.idle;
  const sitting = segment === SCOUT_SEGMENTS.sitHold;
  if (standing && milestone < 1 && still >= SCOUT_IDLE_TIMES.sniff) return play(SCOUT_SEGMENTS.sniff, 0, [], still, 1);
  if (standing && milestone < 2 && still >= SCOUT_IDLE_TIMES.sit) return play(SCOUT_SEGMENTS.sitDown, 0, [], still, 2);
  if (sitting && milestone < 3 && still >= SCOUT_IDLE_TIMES.sleep) return play(SCOUT_SEGMENTS.standUp, 0, [SCOUT_SEGMENTS.layDown], still, 3);

  return { ...cur, frame: frameAt(segment, progress), progress, still };
}
