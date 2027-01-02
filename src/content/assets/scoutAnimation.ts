import type { Direction } from '../../world/schemas.ts';
import type { AssetDefinition } from './assetRegistry.ts';

/**
 * GUG-043: Scout's frame animation. Six clips from the owner's animation sheet, prepared by
 * `npm run art:scout-anim` (scripts/prepare-scout-anim.mjs).
 *
 * Each (clip, direction) is one strip PNG, frames left to right, every frame in a 76 × 56 px cell
 * (38 × 28 world units at exactly 2×, S-5). The paws sit on the same row as the approved static
 * Scout (R3) and the origin is the same (0.92 of the cell height), so his shadow, follow distance
 * and collider are unchanged. Animation is visual only.
 *
 * The sheet draws sniff, sit and excited facing south, east and west, and sleep facing east and
 * west. A pose facing a direction it lacks uses the nearest drawn view (see `clipDirection`).
 * Under Reduce motion he holds the first idle frame. If the strips are not loaded, the scene keeps
 * drawing his static sprites.
 */
export type ScoutClip = 'idle' | 'walk' | 'sniff' | 'sit' | 'sleep' | 'excited';
export const SCOUT_CLIP_NAMES: readonly ScoutClip[] = ['idle', 'walk', 'sniff', 'sit', 'sleep', 'excited'];

/** One frame's cell in source pixels, and the world size it is drawn at (exactly half). */
export const SCOUT_CELL = { width: 76, height: 56 } as const;
export const SCOUT_ANIM_DISPLAY = { width: SCOUT_CELL.width / 2, height: SCOUT_CELL.height / 2 } as const;
/** Same ground line as the static sprite: paws at 54 of 56, origin at 0.92. */
export const SCOUT_ANIM_ORIGIN_Y = 0.92;

/** Which directions each clip is drawn in. */
export const SCOUT_CLIP_DIRECTIONS: Readonly<Record<ScoutClip, readonly Direction[]>> = {
  idle: ['south', 'east', 'north', 'west'],
  walk: ['south', 'east', 'north', 'west'],
  sniff: ['south', 'east', 'west'],
  sit: ['south', 'east', 'west'],
  sleep: ['east', 'west'],
  excited: ['south', 'east', 'west'],
};

/** Frames in each clip's strip, by direction (the sheet holds 5 sniff frames to the east and west). */
export function scoutClipFrames(clip: ScoutClip, direction: Direction): number {
  if (clip === 'idle') return 4;
  if (clip === 'walk' || clip === 'excited') return 6;
  if (clip === 'sniff') return direction === 'south' ? 6 : 5;
  return 8; // sit, sleep
}

/**
 * The drawn view to use when Scout faces `facing` during `clip`: the same view if the sheet has it,
 * otherwise south for sniff, sit and excited (he turns to face the player), and east for sleep.
 */
export function clipDirection(clip: ScoutClip, facing: Direction): Direction {
  if (SCOUT_CLIP_DIRECTIONS[clip].includes(facing)) return facing;
  return clip === 'sleep' ? 'east' : 'south';
}

/** A run of frames: `frames` are indices into the strip, shown at `fps`; a loop repeats until replaced. */
export interface ScoutSegment {
  readonly clip: ScoutClip;
  readonly frames: readonly number[];
  readonly fps: number;
  readonly loop: boolean;
}

const seq = (from: number, to: number): number[] =>
  from <= to ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : Array.from({ length: from - to + 1 }, (_, i) => from - i);

/** Idle, walk and the one-shot gestures. Sniff and excited play the whole strip once. */
export const SCOUT_SEGMENTS = {
  idle: { clip: 'idle', frames: seq(0, 3), fps: 3, loop: true },
  /** Walk advances with distance, not time: `fps` is unused (see WALK_CYCLE_UNITS). */
  walk: { clip: 'walk', frames: seq(0, 5), fps: 0, loop: true },
  sniff: { clip: 'sniff', frames: seq(0, 4), fps: 6, loop: false },
  excited: { clip: 'excited', frames: seq(0, 5), fps: 10, loop: false },
  /** He sits down (frames 0-4), then breathes while sitting (5-7). */
  sitDown: { clip: 'sit', frames: seq(0, 4), fps: 8, loop: false },
  sitHold: { clip: 'sit', frames: [5, 6, 7, 6], fps: 2.5, loop: true },
  /** He stands from sitting: the sit-down frames backwards. */
  standUp: { clip: 'sit', frames: seq(4, 0), fps: 8, loop: false },
  /** He lies down (frames 0-4), then sleeps with slow breathing (5-7). */
  layDown: { clip: 'sleep', frames: seq(0, 4), fps: 6, loop: false },
  sleepHold: { clip: 'sleep', frames: [5, 6, 7, 6], fps: 1.5, loop: true },
} as const satisfies Record<string, ScoutSegment>;

/** World units trotted for one full walk cycle. */
export const SCOUT_WALK_CYCLE_UNITS = 26;

/** Seconds standing still before he sniffs, sits, and sleeps. */
export const SCOUT_IDLE_TIMES = { sniff: 4, sit: 11, sleep: 42 } as const;

/** `art.scout-anim-sit-east`: the strip for one clip and direction. */
export const scoutAnimAssetId = (clip: ScoutClip, direction: Direction) => `art.scout-anim-${clip}-${direction}`;

export const SCOUT_ANIMATION_ASSET_IDS: readonly string[] = SCOUT_CLIP_NAMES.flatMap((clip) =>
  SCOUT_CLIP_DIRECTIONS[clip].map((d) => scoutAnimAssetId(clip, d)),
);

const provenance = {
  creatorOrTool: 'Owner-generated animation sheet (GUG-043), from the approved R3 Scout',
  date: '2027-01-02',
  licenseOrUsageRights: 'Created for this project by the repository owner',
  source:
    'docs/design-bible/reference/animation/scout-animation-sheet.png, prepared by scripts/prepare-scout-anim.mjs (figures cut out opaque, one scale per direction, paws on the static sprite\'s ground line)',
};

export const SCOUT_ANIMATION_ASSETS: readonly AssetDefinition[] = SCOUT_CLIP_NAMES.flatMap((clip) =>
  SCOUT_CLIP_DIRECTIONS[clip].map((direction) => ({
    id: scoutAnimAssetId(clip, direction),
    kind: 'image' as const,
    fallbackAssetId: 'placeholder.blank',
    sourceSize: { width: scoutClipFrames(clip, direction) * SCOUT_CELL.width, height: SCOUT_CELL.height },
    provenance,
    status: 'in-engine-review' as const,
    description: `Scout, ${clip} clip facing ${direction}: ${scoutClipFrames(clip, direction)} frames of ${SCOUT_CELL.width} × ${SCOUT_CELL.height} px.`,
  })),
);
