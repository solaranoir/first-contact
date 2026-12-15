import type { MapDefinition, MapInteractable, RectCollider } from '../content/index.ts';
import { TILE_SIZE, type Position } from '../domain/index.ts';

export const PLAYER_HALF_W = 11;
export const PLAYER_HALF_H = 10;
export const INTERACTION_RANGE_PX = 48;

export function aabbIntersectsRect(
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  rect: RectCollider,
): boolean {
  return (
    cx + halfW > rect.x &&
    cx - halfW < rect.x + rect.width &&
    cy + halfH > rect.y &&
    cy - halfH < rect.y + rect.height
  );
}

export function isPositionWalkable(x: number, y: number, map: MapDefinition): boolean {
  const maxW = map.cols * TILE_SIZE;
  const maxH = map.rows * TILE_SIZE;
  if (x - PLAYER_HALF_W < 0 || x + PLAYER_HALF_W > maxW || y - PLAYER_HALF_H < 0 || y + PLAYER_HALF_H > maxH) {
    return false;
  }
  for (const rect of map.colliders) {
    if (aabbIntersectsRect(x, y, PLAYER_HALF_W, PLAYER_HALF_H, rect)) {
      return false;
    }
  }
  return true;
}

/**
 * Axis-separated AABB sliding movement so the player glides smoothly along walls
 * and can never tunnel through or escape map bounds.
 */
export function resolveMovement(
  current: Position,
  dx: number,
  dy: number,
  map: MapDefinition,
): Position {
  let nextX = current.x;
  let nextY = current.y;

  if (dx !== 0) {
    const candidateX = current.x + dx;
    if (isPositionWalkable(candidateX, nextY, map)) {
      nextX = candidateX;
    }
  }

  if (dy !== 0) {
    const candidateY = current.y + dy;
    if (isPositionWalkable(nextX, candidateY, map)) {
      nextY = candidateY;
    }
  }

  return { x: nextX, y: nextY };
}

/**
 * Selects the nearest interactable within INTERACTION_RANGE_PX (48 logical pixels)
 * using either the object's anchor or approach point, with deterministic ID tie-break.
 */
export function findNearestInteractable(
  playerPos: Position,
  interactables: readonly MapInteractable[],
  rangePx: number = INTERACTION_RANGE_PX,
): MapInteractable | null {
  let best: MapInteractable | null = null;
  let bestDistSq = rangePx * rangePx;

  for (const obj of interactables) {
    const dAnchorSq = (playerPos.x - obj.x) ** 2 + (playerPos.y - obj.y) ** 2;
    const dApproachSq =
      (playerPos.x - obj.approachX) ** 2 + (playerPos.y - obj.approachY) ** 2;
    const distSq = Math.min(dAnchorSq, dApproachSq);

    if (distSq <= bestDistSq) {
      if (best === null || distSq < bestDistSq || (distSq === bestDistSq && obj.id < best.id)) {
        best = obj;
        bestDistSq = distSq;
      }
    }
  }

  return best;
}

/**
 * Obstacle-aware companion following logic. Dog never collides with the player,
 * stays at a comfortable offset, and safely catches up if far away.
 */
export function stepCompanionFollow(
  dogPos: Position,
  playerPos: Position,
  map: MapDefinition,
  dtSeconds: number,
): Position {
  const desiredX = playerPos.x - 28;
  const desiredY = playerPos.y + 18;
  const dx = desiredX - dogPos.x;
  const dy = desiredY - dogPos.y;
  const dist = Math.hypot(dx, dy);

  // Safe catch-up teleport if dog somehow falls far outside camera range
  if (dist > 340) {
    if (isPositionWalkable(desiredX, desiredY, map)) {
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

  const moved = resolveMovement(dogPos, ux, uy, map);
  // If stuck against a corner while trying to follow, gently nudge toward player directly
  if (Math.hypot(moved.x - dogPos.x, moved.y - dogPos.y) < 0.2 && dist > 64) {
    const directDx = ((playerPos.x - dogPos.x) / dist) * step;
    const directDy = ((playerPos.y - dogPos.y) / dist) * step;
    return resolveMovement(dogPos, directDx, directDy, map);
  }
  return moved;
}
