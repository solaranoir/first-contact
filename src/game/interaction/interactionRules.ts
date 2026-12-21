import type { MapInteractable } from '../../content/index.ts';
import type { Position } from '../../domain/index.ts';

/** Pointer radius (world units) around an interaction focus that counts as selecting the object. */
export const POINTER_SELECT_RADIUS = 36;

/** The first interactable whose focus is within POINTER_SELECT_RADIUS of the point. */
export function pointerSelection(point: Position, interactables: readonly MapInteractable[]): MapInteractable | undefined {
  return interactables.find((obj) => Math.hypot(point.x - obj.x, point.y - obj.y) <= POINTER_SELECT_RADIUS);
}
