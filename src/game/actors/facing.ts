import { facingFor } from '../../content/assets/characterArt.ts';
import type { Direction } from '../../world/index.ts';

/** Facings follow S-8 / DirectionSchema. */
export type Facing = Direction;

/** Shorter steps keep the current facing, so route jitter doesn't flip a character. */
export const FACING_MIN_STEP = 0.15;

/** Facing for a movement step or look direction, ignoring steps under FACING_MIN_STEP. */
export function facingFromDelta(dx: number, dy: number, fallback: Facing): Facing {
  return facingFor(dx, dy, fallback, FACING_MIN_STEP);
}
