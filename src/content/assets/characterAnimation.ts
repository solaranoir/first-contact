import type { Direction, InteractableKind } from '../../world/schemas.ts';
import { DIRECTIONS, OUTFITS, type Outfit } from './characterArt.ts';
import type { AssetDefinition } from './assetRegistry.ts';

/**
 * GUG-042: the cowgirl's frame animation. Four clips in four directions and three outfits, from the
 * owner's animation sheets, prepared by `npm run art:anim` (scripts/prepare-cowgirl-anim.mjs).
 *
 * Each (outfit, clip, direction) is one strip PNG, frames left to right, every frame in a 60 × 92
 * px cell (30 × 46 world units at exactly 2×, S-5). The soles sit on the same row as the approved
 * static sprite (A-1), so origin, shadow and collision are unchanged; the cell is wider than the
 * static sprite's 44 px because a stride or a kneel is wider than a standing figure. Animation is
 * visual only: no collider, speed or interaction depends on it.
 *
 * Under Reduce motion the cowgirl holds the first idle frame and nothing cycles.
 * Only the chosen outfit's strips are resident (ASSET_BUDGETS.animationBytes); if they are not
 * loaded, the scene keeps drawing the static sprite.
 */
export type CowgirlClip = 'idle' | 'walk' | 'use' | 'crouch';
export const COWGIRL_CLIP_NAMES: readonly CowgirlClip[] = ['idle', 'walk', 'use', 'crouch'];

/** One frame's cell in source pixels, and the world size it is drawn at (exactly half). */
export const ANIM_CELL = { width: 60, height: 92 } as const;
export const ANIM_DISPLAY = { width: ANIM_CELL.width / 2, height: ANIM_CELL.height / 2 } as const;

export interface ClipDefinition {
  /** Frames in the strip. */
  readonly frames: number;
  /** The order frames are shown in (indices into the strip). */
  readonly sequence: readonly number[];
  /** Looping clips repeat; the others play once and the cowgirl returns to idle. */
  readonly loop: boolean;
  /** Frames per second for timed clips. Walking is paced by distance instead (see strideUnits). */
  readonly fps: number;
}

export const COWGIRL_CLIPS: Readonly<Record<CowgirlClip, ClipDefinition>> = {
  // Standing: a breath, a hat-brim and braid sway.
  idle: { frames: 4, sequence: [0, 1, 2, 3], loop: true, fps: 3 },
  // A relaxed stride. Advances with distance walked, so her feet don't slide.
  walk: { frames: 6, sequence: [0, 1, 2, 3, 4, 5], loop: true, fps: 9 },
  // Reach forward and back: a radio, a switch, a console, a chart.
  use: { frames: 5, sequence: [0, 1, 2, 3, 4, 4, 3, 2, 1], loop: false, fps: 10 },
  // Kneel to look closely, hold, stand again: survey posts and the buried cable.
  crouch: { frames: 5, sequence: [0, 1, 2, 3, 4, 4, 4, 3, 2, 1], loop: false, fps: 8 },
};

/** World units walked for one full walk cycle (two steps). Tuned against the walk speed. */
export const WALK_CYCLE_UNITS = 38;

/** Which clip plays when she interacts with each kind of object; null keeps her standing. */
export const INTERACTION_CLIP: Readonly<Record<InteractableKind, CowgirlClip | null>> = {
  'survey-post': 'crouch',
  'buried-cable': 'crouch',
  greenhouse: 'use',
  antenna: 'use',
  'star-chart': 'use',
  workshop: 'use',
  'power-junction': 'use',
  'relay-rack': 'use',
  radio: 'use',
  'observatory-console': 'use',
  locker: 'use',
  'salvage-crate': 'use',
  // Leaving somewhere: she just goes.
  wayfarer: null,
  'observatory-gate': null,
  'observatory-exit': null,
  'wayfarer-hatch': null,
  'wayfarer-exit': null,
  'ship-fitting': 'use',
};

/** `art.cowgirl-anim-sage-walk-east`: the strip for one outfit, clip and direction. */
export const cowgirlAnimAssetId = (outfit: Outfit, clip: CowgirlClip, direction: Direction) =>
  `art.cowgirl-anim-${outfit}-${clip}-${direction}`;

/** The 16 strips of one outfit: what the scene loads for the chosen jacket. */
export function cowgirlAnimationIds(outfit: Outfit): string[] {
  return COWGIRL_CLIP_NAMES.flatMap((clip) => DIRECTIONS.map((d) => cowgirlAnimAssetId(outfit, clip, d)));
}

export const COWGIRL_ANIMATION_ASSET_IDS: readonly string[] = OUTFITS.flatMap((o) => cowgirlAnimationIds(o));

const provenance = {
  creatorOrTool: 'Owner-generated animation sheets (GUG-042), from docs/design-bible/ANIMATION-ART-BRIEF.md',
  date: '2027-01-01',
  licenseOrUsageRights: 'Created for this project by the repository owner',
  source:
    'docs/design-bible/reference/animation/cowgirl-{south,east,north,west}-sheet.png, prepared by scripts/prepare-cowgirl-anim.mjs (fringe removed, one scale per direction, jacket recoloured for sage and orbit)',
};

export const CHARACTER_ANIMATION_ASSETS: readonly AssetDefinition[] = OUTFITS.flatMap((outfit) =>
  COWGIRL_CLIP_NAMES.flatMap((clip) =>
    DIRECTIONS.map((direction) => ({
      id: cowgirlAnimAssetId(outfit, clip, direction),
      kind: 'image' as const,
      fallbackAssetId: 'placeholder.blank',
      sourceSize: { width: COWGIRL_CLIPS[clip].frames * ANIM_CELL.width, height: ANIM_CELL.height },
      provenance,
      status: 'in-engine-review' as const,
      description: `Cowgirl ${outfit} jacket, ${clip} clip facing ${direction}: ${COWGIRL_CLIPS[clip].frames} frames of ${ANIM_CELL.width} × ${ANIM_CELL.height} px.`,
    })),
  ),
);
