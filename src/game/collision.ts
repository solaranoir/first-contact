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

/**
 * Companion following (unchanged v1.0 behaviour; GUG-011 owns real companion navigation).
 * The dog never collides with the player, keeps a comfortable offset and catches up if far away.
 */
export function stepCompanionFollow(
  dogPos: Position,
  playerPos: Position,
  geometry: WorldGeometry,
  dtSeconds: number,
): Position {
  const desiredX = playerPos.x - 28;
  const desiredY = playerPos.y + 18;
  const dx = desiredX - dogPos.x;
  const dy = desiredY - dogPos.y;
  const dist = Math.hypot(dx, dy);

  if (dist > 340) {
    if (isPositionWalkable(desiredX, desiredY, geometry)) {
      return { x: desiredX, y: desiredY };
    }
    return { x: playerPos.x, y: playerPos.y };
  }

  if (dist < 10) {
    return dogPos;
  }

  const speed = dist > 110 ? 185 : 138;
  const step = Math.min(dist, speed * dtSeconds);
  const ux = (dx / dist) * step;
  const uy = (dy / dist) * step;

  const moved = resolveMovement(dogPos, ux, uy, geometry);
  if (Math.hypot(moved.x - dogPos.x, moved.y - dogPos.y) < 0.2 && dist > 64) {
    const directDx = ((playerPos.x - dogPos.x) / dist) * step;
    const directDy = ((playerPos.y - dogPos.y) / dist) * step;
    return resolveMovement(dogPos, directDx, directDy, geometry);
  }
  return moved;
}
