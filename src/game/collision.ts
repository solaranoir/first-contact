import type { Position } from '../domain/index.ts';
import {
  DEFAULT_ACTIVATION_RANGE,
  PLAYER_FOOTPRINT,
  findNearestInteractable as findNearestWorldInteractable,
  isPositionClear,
  resolveMovement as resolveWorldMovement,
  type WorldGeometry,
} from '../world/index.ts';

/**
 * Movement and interaction helpers for the scene. Since GUG-010 these are thin adapters over
 * the authoritative, Phaser-free world geometry in src/world/. No collision rules live here.
 */
export const PLAYER_HALF_W = PLAYER_FOOTPRINT.width / 2;
export const PLAYER_HALF_H = PLAYER_FOOTPRINT.height / 2;
export const INTERACTION_RANGE_PX = DEFAULT_ACTIVATION_RANGE;

export function isPositionWalkable(x: number, y: number, geometry: WorldGeometry): boolean {
  return isPositionClear(geometry, { x, y }, PLAYER_FOOTPRINT);
}

/** Axis-separated AABB sliding: glides along walls, can't tunnel or leave the map. */
export function resolveMovement(current: Position, dx: number, dy: number, geometry: WorldGeometry): Position {
  return resolveWorldMovement(geometry, current, dx, dy, PLAYER_FOOTPRINT);
}

/** Nearest interactable within its activation range, with deterministic ID tie-break. */
export { findNearestWorldInteractable as findNearestInteractable };
