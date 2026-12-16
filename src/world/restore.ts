import type { GameState, Position } from '../domain/index.ts';
import {
  PLAYER_FOOTPRINT,
  collidersAt,
  isWithinBounds,
  resolveWorldGeometry,
  type ActorFootprint,
  type WorldGeometry,
} from './geometry.ts';
import type { SpawnDefinition, WorldMapDefinition } from './schemas.ts';

/**
 * GUG-002: validation of restored player positions. Pure and Phaser-free.
 *
 * A restored position is valid when it is finite, keeps the actor footprint inside the map
 * bounds, and overlaps no collider in the geometry that applies to the saved state. Anything
 * else is replaced with a safe spawn; the position is never clamped or nudged, because a
 * clamped point can land inside a wall or an enclosed pocket.
 */

export type RestoreIssue = 'non-finite' | 'outside-bounds' | 'blocked';

export type RestoredPosition =
  | { readonly status: 'valid'; readonly position: Position }
  | {
      readonly status: 'recovered';
      readonly position: Position;
      readonly issue: RestoreIssue;
      /** Collider IDs (`object/shape`) the saved footprint overlapped, when `issue` is 'blocked'. */
      readonly blockedBy: readonly string[];
      readonly spawnId: string;
      readonly original: Position;
    };

function distanceSq(a: Position, b: Position): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function isClear(geometry: WorldGeometry, p: Position, footprint: ActorFootprint): boolean {
  return isWithinBounds(geometry, p, footprint) && collidersAt(geometry, p, footprint).length === 0;
}

/**
 * Safe spawn for a recovery: the `recovery` spawn nearest the saved position (when it is
 * finite), then the `default` spawn, then any other spawn. Each candidate must be clear in
 * the live geometry, since state-dependent colliders can cover an authored spawn.
 */
export function selectRecoverySpawn(
  map: WorldMapDefinition,
  geometry: WorldGeometry,
  near: Position | null,
  footprint: ActorFootprint = PLAYER_FOOTPRINT,
): SpawnDefinition {
  const recovery = map.spawns.filter((s) => s.purpose === 'recovery');
  if (near) recovery.sort((a, b) => distanceSq(a.position, near) - distanceSq(b.position, near));
  const ordered = [
    ...recovery,
    ...map.spawns.filter((s) => s.purpose === 'default'),
    ...map.spawns.filter((s) => s.purpose !== 'recovery' && s.purpose !== 'default'),
  ];
  const clear = ordered.find((s) => isClear(geometry, s.position, footprint));
  // Content validation guarantees the default spawn is clear in static geometry, so the
  // fallback is reached only if live colliders cover every spawn.
  const fallback = ordered[0];
  if (!fallback) throw new Error(`Map "${map.id}" has no spawns`);
  return clear ?? fallback;
}

/** Checks a restored position against the map and the saved state's live geometry. */
export function validateRestoredPosition(
  map: WorldMapDefinition,
  state: GameState | null,
  position: Position,
  footprint: ActorFootprint = PLAYER_FOOTPRINT,
): RestoredPosition {
  const geometry = resolveWorldGeometry(map, state);
  const finite = Number.isFinite(position.x) && Number.isFinite(position.y);
  // Saves store whole pixels; validate the point that will actually be used.
  const rounded = finite ? { x: Math.round(position.x), y: Math.round(position.y) } : position;

  let issue: RestoreIssue | null = null;
  let blockedBy: string[] = [];
  if (!finite) issue = 'non-finite';
  else if (!isWithinBounds(geometry, rounded, footprint)) issue = 'outside-bounds';
  else {
    blockedBy = collidersAt(geometry, rounded, footprint).map((c) => `${c.objectId}/${c.shapeId}`);
    if (blockedBy.length) issue = 'blocked';
  }

  if (!issue) return { status: 'valid', position: rounded };

  const spawn = selectRecoverySpawn(map, geometry, finite ? rounded : null, footprint);
  return {
    status: 'recovered',
    position: { x: spawn.position.x, y: spawn.position.y },
    issue,
    blockedBy,
    spawnId: spawn.id,
    original: { x: position.x, y: position.y },
  };
}
