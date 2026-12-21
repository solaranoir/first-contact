import type { Appearance } from '../../domain/index.ts';
import type { Direction } from '../../world/schemas.ts';
import type { AssetDefinition } from './assetRegistry.ts';

/**
 * GUG-040: the cowgirl, from the approved R2 turnaround, in four directions (S-8) and three
 * outfits (the title screen's jacket choice, E-3: rust is R2; sage and orbit are jacket-only
 * edits of it). West is drawn, not mirrored: the bandana knot, badge and antenna are asymmetric.
 *
 * Textures are produced by `npm run art:ranch` (scripts/prepare-ranch-art.mjs) at exactly 2× the
 * display size (S-5) and named per S-10 (`cowgirl-sage-west.png` → `art.cowgirl-sage-west`). The
 * player is drawn by the scene, not the world renderer: if a texture is missing, the scene keeps
 * the procedural v1.0 sprite (src/game/sprites.ts). The registry fallback below is only nominal.
 *
 * Approved in engine on 2026-12-20 (docs/design-bible/ASSET-APPROVAL.md, record A-1).
 */
export const DIRECTIONS: readonly Direction[] = ['south', 'east', 'north', 'west'];

/** 46 tall including the hat (S-4: 44–48); the figure fills the canvas. */
export const COWGIRL_DISPLAY = { width: 22, height: 46 } as const;

/**
 * The soles sit this far below the actor position, exactly as on the v1.0 sprite (canvas 48,
 * origin 0.78, soles at row 44), so collision, depth sorting and occlusion line up as before.
 */
export const PLAYER_SOLE_OFFSET = 44 - 48 * 0.78;

export const COWGIRL_ORIGIN = { x: 0.5, y: (COWGIRL_DISPLAY.height - PLAYER_SOLE_OFFSET) / COWGIRL_DISPLAY.height } as const;

/** The drawn figure relative to the actor position: used for occlusion and the overview locator. */
export const COWGIRL_BOX = {
  left: -COWGIRL_DISPLAY.width / 2,
  top: PLAYER_SOLE_OFFSET - COWGIRL_DISPLAY.height,
  width: COWGIRL_DISPLAY.width,
  height: COWGIRL_DISPLAY.height,
} as const;

export type Outfit = Appearance['outfit'];
export const OUTFITS: readonly Outfit[] = ['rust', 'sage', 'orbit'];

export const cowgirlAssetId = (outfit: Outfit, direction: Direction) => `art.cowgirl-${outfit}-${direction}`;

/** Every cowgirl texture id, for the scene's preload. */
export const COWGIRL_ASSET_IDS: readonly string[] = OUTFITS.flatMap((o) => DIRECTIONS.map((d) => cowgirlAssetId(o, d)));

const provenance = {
  creatorOrTool: 'Image-generation model, directed by the project art director (GUG-036 art brief)',
  date: '2026-12-17',
  licenseOrUsageRights: 'Commissioned for this project by the repository owner',
  source:
    'docs/design-bible/reference/r2-cowgirl-turnaround.png (approved R2) and its jacket edits r2-cowgirl-sage.png, r2-cowgirl-orbit.png, prepared by scripts/prepare-ranch-art.mjs',
};

const VIEW: Record<Direction, string> = {
  south: 'facing the camera (moving down)',
  north: 'facing away (moving up)',
  west: 'facing left',
  east: 'facing right',
};

const JACKET: Record<Outfit, string> = { rust: 'rust jacket', sage: 'sage jacket', orbit: 'slate-teal jacket' };

export const CHARACTER_ART_ASSETS: readonly AssetDefinition[] = OUTFITS.flatMap((outfit) =>
  DIRECTIONS.map((direction) => ({
    id: cowgirlAssetId(outfit, direction),
    kind: 'image',
    fallbackAssetId: 'placeholder.blank',
    sourceSize: { width: COWGIRL_DISPLAY.width * 2, height: COWGIRL_DISPLAY.height * 2 },
    provenance,
    status: 'approved',
    description: `Cowgirl, ${JACKET[outfit]}, ${VIEW[direction]} (R2).`,
  })),
);

/**
 * Facing from a movement step or a look direction. Mostly-horizontal steps (including exact
 * diagonals) face sideways; otherwise up or down. A step shorter than `minStep` keeps the
 * current facing, so jitter at the end of a route doesn't flip her.
 */
export function facingFor(dx: number, dy: number, current: Direction, minStep = 1e-6): Direction {
  if (Math.hypot(dx, dy) < minStep) return current;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'east' : 'west';
  return dy > 0 ? 'south' : 'north';
}
