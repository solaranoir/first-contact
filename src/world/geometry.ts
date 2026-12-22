import type { GameState, Location } from '../domain/index.ts';
import { evaluateCondition, stateRefKey } from './conditions.ts';
import type { WorldMapDefinition, WorldPoint } from './schemas.ts';

/**
 * Authoritative world geometry (GUG-010 §8–9). Pure and Phaser-free.
 *
 * Collision semantics are identical to v1.0 collision.ts:
 * - An actor is an axis-aligned box centred on its position (plus optional footprint offset).
 * - Colliders are open rectangles: touching an edge is not a collision.
 * - Map bounds are closed: an actor box may touch the map edge but not cross it.
 */

export interface ActorFootprint {
  readonly width: number;
  readonly height: number;
  readonly offset?: WorldPoint;
}

/** v1.0 player and companion footprint (PLAYER_HALF_W = 11, PLAYER_HALF_H = 10). */
export const PLAYER_FOOTPRINT: ActorFootprint = Object.freeze({ width: 22, height: 20 });

export interface WorldBounds {
  readonly x: 0;
  readonly y: 0;
  readonly width: number;
  readonly height: number;
}

export interface ResolvedCollider {
  readonly objectId: string;
  readonly shapeId: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface WorldGeometry {
  readonly mapId: Location;
  readonly bounds: WorldBounds;
  readonly colliders: readonly ResolvedCollider[];
  /** Changes whenever traversable space changes. Consumers cache against it. */
  readonly revision: string;
}

/** Signature of the state values that can change geometry for this map ('' when none). */
export function geometryStateSignature(map: WorldMapDefinition, state: GameState | null): string {
  const parts: string[] = [];
  for (const obj of map.objects) {
    for (const shape of obj.colliders) {
      if (shape.activeWhen) {
        parts.push(`${obj.id}/${shape.id}=${stateRefKey(shape.activeWhen)}:${evaluateCondition(state, shape.activeWhen)}`);
      }
    }
  }
  return parts.join('|');
}

function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Resolves a map's colliders into world space. Deterministic; result is deeply frozen. */
export function resolveWorldGeometry(map: WorldMapDefinition, state: GameState | null = null): WorldGeometry {
  const colliders: ResolvedCollider[] = [];
  for (const obj of map.objects) {
    for (const shape of obj.colliders) {
      if (shape.activeWhen && !evaluateCondition(state, shape.activeWhen)) continue;
      colliders.push(
        Object.freeze({
          objectId: obj.id,
          shapeId: shape.id,
          x: obj.position.x + shape.offset.x,
          y: obj.position.y + shape.offset.y,
          width: shape.width,
          height: shape.height,
        }),
      );
    }
  }
  const bounds: WorldBounds = Object.freeze({ x: 0, y: 0, width: map.bounds.width, height: map.bounds.height });
  const canonical = JSON.stringify([bounds, colliders.map((c) => [c.objectId, c.shapeId, c.x, c.y, c.width, c.height])]);
  return Object.freeze({
    mapId: map.id,
    bounds,
    colliders: Object.freeze(colliders),
    revision: `${map.id}:${fnv1a(canonical)}`,
  });
}

function actorBox(position: WorldPoint, footprint: ActorFootprint) {
  const cx = position.x + (footprint.offset?.x ?? 0);
  const cy = position.y + (footprint.offset?.y ?? 0);
  const hw = footprint.width / 2;
  const hh = footprint.height / 2;
  return { minX: cx - hw, maxX: cx + hw, minY: cy - hh, maxY: cy + hh };
}

export function isWithinBounds(geometry: WorldGeometry, position: WorldPoint, footprint: ActorFootprint): boolean {
  const b = actorBox(position, footprint);
  return b.minX >= 0 && b.maxX <= geometry.bounds.width && b.minY >= 0 && b.maxY <= geometry.bounds.height;
}

/** Colliders overlapping the actor footprint at `position` (open-rectangle semantics). */
export function collidersAt(
  geometry: WorldGeometry,
  position: WorldPoint,
  footprint: ActorFootprint,
): ResolvedCollider[] {
  const b = actorBox(position, footprint);
  return geometry.colliders.filter(
    (r) => b.maxX > r.x && b.minX < r.x + r.width && b.maxY > r.y && b.minY < r.y + r.height,
  );
}

export function isPositionClear(geometry: WorldGeometry, position: WorldPoint, footprint: ActorFootprint): boolean {
  return clearAt(geometry, position.x, position.y, footprint);
}

/** Allocation-free hot path shared by isPositionClear and resolveMovement (runs every frame). */
function clearAt(geometry: WorldGeometry, x: number, y: number, footprint: ActorFootprint): boolean {
  const cx = footprint.offset ? x + footprint.offset.x : x;
  const cy = footprint.offset ? y + footprint.offset.y : y;
  const hw = footprint.width / 2;
  const hh = footprint.height / 2;
  const minX = cx - hw;
  const maxX = cx + hw;
  const minY = cy - hh;
  const maxY = cy + hh;
  if (minX < 0 || maxX > geometry.bounds.width || minY < 0 || maxY > geometry.bounds.height) return false;
  const colliders = geometry.colliders;
  for (let i = 0; i < colliders.length; i++) {
    const r = colliders[i]!;
    if (maxX > r.x && minX < r.x + r.width && maxY > r.y && minY < r.y + r.height) return false;
  }
  return true;
}

/**
 * Swept-footprint clearance from origin to destination (GUG-001 contract). Uses the same
 * open-rectangle semantics as isPositionClear: each collider is expanded by the footprint
 * half-extents (Minkowski sum) and the segment is slab-tested against the open box.
 */
export function isSegmentClear(
  geometry: WorldGeometry,
  origin: WorldPoint,
  destination: WorldPoint,
  footprint: ActorFootprint,
): boolean {
  if (!isWithinBounds(geometry, origin, footprint) || !isWithinBounds(geometry, destination, footprint)) {
    return false; // bounds are convex, so both endpoints inside means the whole segment is.
  }
  const ox = origin.x + (footprint.offset?.x ?? 0);
  const oy = origin.y + (footprint.offset?.y ?? 0);
  const dx = destination.x - origin.x;
  const dy = destination.y - origin.y;
  const hw = footprint.width / 2;
  const hh = footprint.height / 2;

  for (const r of geometry.colliders) {
    let tEnter = 0;
    let tExit = 1;
    const axes: [number, number, number, number][] = [
      [ox, dx, r.x - hw, r.x + r.width + hw],
      [oy, dy, r.y - hh, r.y + r.height + hh],
    ];
    let separated = false;
    for (const [p, d, lo, hi] of axes) {
      if (d === 0) {
        if (!(p > lo && p < hi)) {
          separated = true;
          break;
        }
      } else {
        let t0 = (lo - p) / d;
        let t1 = (hi - p) / d;
        if (t0 > t1) [t0, t1] = [t1, t0];
        tEnter = Math.max(tEnter, t0);
        tExit = Math.min(tExit, t1);
        if (tEnter >= tExit) {
          separated = true;
          break;
        }
      }
    }
    if (!separated && tEnter < tExit) return false;
  }
  return true;
}

/** Axis-separated sliding movement, unchanged from v1.0 resolveMovement. */
export function resolveMovement(
  geometry: WorldGeometry,
  current: WorldPoint,
  dx: number,
  dy: number,
  footprint: ActorFootprint = PLAYER_FOOTPRINT,
): WorldPoint {
  let nextX = current.x;
  let nextY = current.y;
  if (dx !== 0 && clearAt(geometry, current.x + dx, nextY, footprint)) {
    nextX = current.x + dx;
  }
  if (dy !== 0 && clearAt(geometry, nextX, current.y + dy, footprint)) {
    nextY = current.y + dy;
  }
  return { x: nextX, y: nextY };
}

/** Shared query contract for movement, GUG-001 navigation, GUG-002 restore checks and tooling. */
export interface WorldGeometryQueries {
  getGeometry(mapId: Location): WorldGeometry;
  isWithinBounds(mapId: Location, position: WorldPoint, footprint: ActorFootprint): boolean;
  isPositionClear(mapId: Location, position: WorldPoint, footprint: ActorFootprint): boolean;
  isSegmentClear(mapId: Location, origin: WorldPoint, destination: WorldPoint, footprint: ActorFootprint): boolean;
}

/**
 * Caches resolved geometry per map and recomputes only when a geometry-affecting state value
 * changes (explicit invalidation via the revision). Visual-only state never invalidates.
 */
export function createWorldGeometryQueries(
  maps: Readonly<Record<Location, WorldMapDefinition>>,
  getState: () => GameState | null,
): WorldGeometryQueries {
  const cache = new Map<Location, { signature: string; geometry: WorldGeometry }>();
  const getGeometry = (mapId: Location): WorldGeometry => {
    const map = maps[mapId];
    if (!map) throw new Error(`No world map for location "${mapId}"`);
    const state = getState();
    const signature = geometryStateSignature(map, state);
    const hit = cache.get(mapId);
    if (hit && hit.signature === signature) return hit.geometry;
    const geometry = resolveWorldGeometry(map, state);
    cache.set(mapId, { signature, geometry });
    return geometry;
  };
  return {
    getGeometry,
    isWithinBounds: (id, p, f) => isWithinBounds(getGeometry(id), p, f),
    isPositionClear: (id, p, f) => isPositionClear(getGeometry(id), p, f),
    isSegmentClear: (id, a, b, f) => isSegmentClear(getGeometry(id), a, b, f),
  };
}
