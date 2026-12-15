import {
  PLAYER_FOOTPRINT,
  isPositionClear,
  isSegmentClear,
  type ActorFootprint,
  type WorldGeometry,
} from '../geometry.ts';
import { buildNavigationGrid, cellCenter, type NavigationGrid } from './navigationGrid.ts';
import { attachToGrid, collapseCollinear, pathLength, searchGrid, simplifyPath } from './pathfinder.ts';
import {
  DEFAULT_NAVIGATION_OPTIONS,
  failure,
  type NavigationOptions,
  type NavigationPoint,
  type NavigationRequest,
  type NavigationResult,
} from './types.ts';

/** Points closer than this are treated as the same place. */
const SAME_POINT_EPSILON = 0.5;
/** Grids kept per service (one per map is enough; a few covers conditional-collider flips). */
const MAX_CACHED_GRIDS = 4;

/**
 * GUG-001 navigation service. Generic over maps: it only ever sees `WorldGeometry`, so new maps and
 * production artwork participate by authoring colliders and anchors, never by changing this code.
 */
export interface NavigationService {
  readonly footprint: ActorFootprint;
  readonly options: NavigationOptions;
  /** Cached per `geometry.revision`; rebuilt only when traversable space changes. */
  gridFor(geometry: WorldGeometry): NavigationGrid;
  isWalkable(geometry: WorldGeometry, point: NavigationPoint): boolean;
  findPath(geometry: WorldGeometry, request: NavigationRequest): NavigationResult;
  /** Route to the cheapest reachable anchor (blocked and unreachable anchors are skipped). */
  findInteractionPath(
    geometry: WorldGeometry,
    origin: NavigationPoint,
    anchors: readonly NavigationPoint[],
  ): NavigationResult;
  /** Drops cached grids (call when leaving a map). */
  dispose(): void;
}

export function createNavigationService(
  footprint: ActorFootprint = PLAYER_FOOTPRINT,
  overrides: Partial<NavigationOptions> = {},
): NavigationService {
  const options: NavigationOptions = Object.freeze({ ...DEFAULT_NAVIGATION_OPTIONS, ...overrides });
  const cache = new Map<string, NavigationGrid>();

  const gridFor = (geometry: WorldGeometry): NavigationGrid => {
    const hit = cache.get(geometry.revision);
    if (hit) return hit;
    const grid = buildNavigationGrid(geometry, footprint, options.cellSize);
    cache.set(geometry.revision, grid);
    if (cache.size > MAX_CACHED_GRIDS) cache.delete(cache.keys().next().value!);
    return grid;
  };

  const findPath = (geometry: WorldGeometry, request: NavigationRequest): NavigationResult => {
    const { origin, destination } = request;
    const { width, height } = geometry.bounds;
    if (!(destination.x >= 0 && destination.x <= width && destination.y >= 0 && destination.y <= height)) {
      return failure('outside-map');
    }
    if (!isPositionClear(geometry, origin, footprint)) return failure('invalid-origin');

    const destinationClear = isPositionClear(geometry, destination, footprint);
    if (!destinationClear && !request.allowNearbyDestination) return failure('blocked-destination');

    // Fast path: open line of sight (also covers "already there").
    if (destinationClear && isSegmentClear(geometry, origin, destination, footprint)) {
      const done = Math.hypot(destination.x - origin.x, destination.y - origin.y) <= SAME_POINT_EPSILON;
      const waypoints = done ? [] : [destination];
      return { status: 'success', waypoints, destination, cost: pathLength(origin, waypoints) };
    }

    const grid = gridFor(geometry);
    const start = attachToGrid(grid, origin);
    if (start < 0) return failure('unreachable');
    const component = grid.component[start]!;

    let target: NavigationPoint;
    let goal: number;
    if (destinationClear) {
      goal = attachToGrid(grid, destination, component);
      if (goal < 0) return failure('unreachable');
      target = destination;
    } else {
      const nearby = nearestReachableCell(grid, destination, component, options.nearbySearchRadius);
      if (nearby.cell < 0) return failure(nearby.sawOtherComponent ? 'unreachable' : 'blocked-destination');
      goal = nearby.cell;
      target = cellCenter(grid, goal);
    }

    const search = searchGrid(grid, start, goal, options.maxExpansions);
    if (search.status === 'search-limit') return failure('search-limit');
    if (search.status === 'unreachable') return failure('unreachable');

    const raw = [origin, ...search.cells.map((i) => cellCenter(grid, i)), target];
    const simplified = simplifyPath(grid, collapseCollinear(raw));
    const waypoints = simplified.slice(1);
    return { status: 'success', waypoints, destination: target, cost: pathLength(origin, waypoints) };
  };

  const findInteractionPath = (
    geometry: WorldGeometry,
    origin: NavigationPoint,
    anchors: readonly NavigationPoint[],
  ): NavigationResult => {
    if (!isPositionClear(geometry, origin, footprint)) return failure('invalid-origin');
    let best: Extract<NavigationResult, { status: 'success' }> | null = null;
    let anyClear = false;
    let firstFailure: NavigationResult | null = null;
    for (let index = 0; index < anchors.length; index++) {
      const anchor = anchors[index]!;
      if (!isPositionClear(geometry, anchor, footprint)) continue;
      anyClear = true;
      const result = findPath(geometry, { origin, destination: anchor, allowNearbyDestination: false });
      if (result.status === 'failure') {
        firstFailure ??= result;
        continue;
      }
      // Strictly cheaper wins: equal-cost anchors resolve to authoring order (deterministic).
      if (best === null || result.cost < best.cost) best = { ...result, anchorIndex: index };
    }
    if (best) return best;
    if (!anyClear) return failure('interaction-unavailable');
    return firstFailure ?? failure('unreachable');
  };

  return {
    footprint,
    options,
    gridFor,
    isWalkable: (geometry, point) => isPositionClear(geometry, point, footprint),
    findPath,
    findInteractionPath,
    dispose: () => cache.clear(),
  };
}

/**
 * Bounded ring search for the walkable cell nearest a blocked destination, restricted to the
 * origin's connected component (never relocates across a wall into a disconnected area).
 */
function nearestReachableCell(
  grid: NavigationGrid,
  point: NavigationPoint,
  component: number,
  radius: number,
): { cell: number; sawOtherComponent: boolean } {
  const cs = grid.cellSize;
  const c0 = Math.max(0, Math.floor((point.x - radius) / cs));
  const c1 = Math.min(grid.cols - 1, Math.floor((point.x + radius) / cs));
  const r0 = Math.max(0, Math.floor((point.y - radius) / cs));
  const r1 = Math.min(grid.rows - 1, Math.floor((point.y + radius) / cs));
  let best = -1;
  let bestD = Infinity;
  let sawOtherComponent = false;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * grid.cols + c;
      if (grid.walkable[i] !== 1) continue;
      const centre = cellCenter(grid, i);
      const d = (centre.x - point.x) ** 2 + (centre.y - point.y) ** 2;
      if (d > radius * radius) continue;
      if (grid.component[i] !== component) {
        sawOtherComponent = true;
        continue;
      }
      if (d < bestD) {
        best = i;
        bestD = d;
      }
    }
  }
  return { cell: best, sawOtherComponent: best < 0 && sawOtherComponent };
}
