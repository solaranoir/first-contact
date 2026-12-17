import type { Appearance } from '../../domain/index.ts';
import type { AssetDefinition } from './assetRegistry.ts';

/**
 * GUG-040: the cowgirl, from the approved R2 turnaround, in four facings and three outfits
 * (the title screen's jacket choice: rust is R2; sage and orbit are jacket-only edits of it).
 *
 * Textures are produced by `npm run art:ranch` (scripts/prepare-ranch-art.mjs) at exactly 2× the
 * display size (S-5). The player is drawn by the scene, not the world renderer: if a texture is
 * missing, the scene keeps the procedural v1.0 sprite (src/game/sprites.ts). The registry
 * fallback below is therefore only nominal.
 */
export type Facing = 'front' | 'back' | 'left' | 'right';
export const FACINGS: readonly Facing[] = ['front', 'right', 'back', 'left'];

/** 46 tall including the hat (S-4: 44–48). */
export const COWGIRL_DISPLAY = { width: 22, height: 46 } as const;

/**
 * The soles sit this far below the actor position, exactly as on the v1.0 sprite (canvas 48,
 * origin 0.78, soles at row 44), so collision, depth sorting and occlusion look the same.
 */
export const PLAYER_SOLE_OFFSET = 44 - 48 * 0.78;

export const COWGIRL_ORIGIN = { x: 0.5, y: (COWGIRL_DISPLAY.height - PLAYER_SOLE_OFFSET) / COWGIRL_DISPLAY.height } as const;

export type Outfit = Appearance['outfit'];
export const OUTFITS: readonly Outfit[] = ['rust', 'sage', 'orbit'];

export const cowgirlAssetId = (outfit: Outfit, facing: Facing) => `art.cowgirl-${outfit}-${facing}`;

const provenance = {
  creatorOrTool: 'Image-generation model, directed by the project art director (GUG-036 art brief)',
  date: '2026-12-17',
  licenseOrUsageRights: 'Commissioned for this project by the repository owner',
  source:
    'docs/design-bible/reference/r2-cowgirl-turnaround.png (approved R2) and its jacket edits r2-cowgirl-sage.png, r2-cowgirl-orbit.png, prepared by scripts/prepare-ranch-art.mjs',
};

const VIEW: Record<Facing, string> = {
  front: 'facing the camera (moving down)',
  back: 'facing away (moving up)',
  left: 'facing left',
  right: 'facing right',
};

const JACKET: Record<Outfit, string> = { rust: 'rust jacket', sage: 'sage jacket', orbit: 'slate-teal jacket' };

export const CHARACTER_ART_ASSETS: readonly AssetDefinition[] = OUTFITS.flatMap((outfit) =>
  FACINGS.map((facing) => ({
  id: cowgirlAssetId(outfit, facing),
  kind: 'image',
  fallbackAssetId: 'placeholder.blank',
  sourceSize: { width: COWGIRL_DISPLAY.width * 2, height: COWGIRL_DISPLAY.height * 2 },
  provenance,
  status: 'in-engine-review',
  description: `Cowgirl, ${JACKET[outfit]}, ${VIEW[facing]} (R2).`,
})),
);

/**
 * Facing from a movement step. Mostly-horizontal steps (including exact diagonals) face
 * sideways; otherwise up or down. A zero step keeps the current facing.
 */
export function facingFor(dx: number, dy: number, current: Facing): Facing {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return current;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'front' : 'back';
}
