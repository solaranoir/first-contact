import { isPositionClear, type ActorFootprint, type WorldGeometry } from '../geometry.ts';
import type { NavigationPoint } from './types.ts';

/**
 * Navigation grid built from authoritative world geometry (GUG-001 §1–2).
 *
 * A cell is walkable when the actor footprint centred on the cell centre is clear, using exactly
 * the collision rules of manual movement (`isPositionClear`). Artwork never participates.
 *
 * Adjacency is 8-way. A diagonal step is allowed only when both orthogonal neighbours are
 * walkable, so routes never cut blocked corners. With that rule every grid edge is physically
 * traversable: an orthogonal step shorter than the footprint sweeps exactly the union of its two
 * end boxes, and a diagonal step's swept hull is covered by its four surrounding boxes.
 */
export interface NavigationGrid {
  readonly revision: string;
  readonly cellSize: number;
  readonly cols: number;
  readonly rows: number;
  readonly footprint: ActorFootprint;
  /** 1 = walkable, 0 = blocked. Row-major. */
  readonly walkable: Uint8Array;
  /** Connected-component id per cell (-1 for blocked cells). Used for O(1) reachability checks. */
  readonly component: Int32Array;
  readonly geometry: WorldGeometry;
}

/** Neighbour offsets in a fixed order: this order is part of deterministic path selection. */
export const NEIGHBOURS: readonly (readonly [dc: number, dr: number])[] = Object.freeze([
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
]);

export function buildNavigationGrid(
  geometry: WorldGeometry,
  footprint: ActorFootprint,
  cellSize: number,
): NavigationGrid {
  if (!(cellSize > 0)) throw new Error(`cellSize must be positive, got ${cellSize}`);
  const cols = Math.floor(geometry.bounds.width / cellSize);
  const rows = Math.floor(geometry.bounds.height / cellSize);
  const walkable = new Uint8Array(cols * rows);
  const point = { x: 0, y: 0 };
  for (let r = 0; r < rows; r++) {
    point.y = r * cellSize + cellSize / 2;
    for (let c = 0; c < cols; c++) {
      point.x = c * cellSize + cellSize / 2;
      walkable[r * cols + c] = isPositionClear(geometry, point, footprint) ? 1 : 0;
    }
  }
  const grid = { revision: geometry.revision, cellSize, cols, rows, footprint, walkable, component: new Int32Array(0), geometry };
  return { ...grid, component: labelComponents(grid) };
}

export function cellCenter(grid: Pick<NavigationGrid, 'cols' | 'cellSize'>, index: number): NavigationPoint {
  const c = index % grid.cols;
  const r = (index - c) / grid.cols;
  return { x: c * grid.cellSize + grid.cellSize / 2, y: r * grid.cellSize + grid.cellSize / 2 };
}

export function cellAt(grid: Pick<NavigationGrid, 'cols' | 'rows' | 'cellSize'>, point: NavigationPoint): number {
  const c = Math.floor(point.x / grid.cellSize);
  const r = Math.floor(point.y / grid.cellSize);
  if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) return -1;
  return r * grid.cols + c;
}

/** Whether a step from `index` by (dc, dr) is allowed: in range, walkable, no corner cutting. */
export function canStep(
  grid: Pick<NavigationGrid, 'cols' | 'rows' | 'walkable'>,
  index: number,
  dc: number,
  dr: number,
): boolean {
  const c = index % grid.cols;
  const r = (index - c) / grid.cols;
  const nc = c + dc;
  const nr = r + dr;
  if (nc < 0 || nr < 0 || nc >= grid.cols || nr >= grid.rows) return false;
  if (grid.walkable[nr * grid.cols + nc] !== 1) return false;
  if (dc !== 0 && dr !== 0) {
    if (grid.walkable[r * grid.cols + nc] !== 1 || grid.walkable[nr * grid.cols + c] !== 1) return false;
  }
  return true;
}

function labelComponents(grid: Pick<NavigationGrid, 'cols' | 'rows' | 'walkable'>): Int32Array {
  const total = grid.cols * grid.rows;
  const component = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  let next = 0;
  for (let start = 0; start < total; start++) {
    if (grid.walkable[start] !== 1 || component[start] !== -1) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    component[start] = next;
    while (head < tail) {
      const i = queue[head++]!;
      for (const [dc, dr] of NEIGHBOURS) {
        if (!canStep(grid, i, dc, dr)) continue;
        const j = i + dr * grid.cols + dc;
        if (component[j] !== -1) continue;
        component[j] = next;
        queue[tail++] = j;
      }
    }
    next++;
  }
  return component;
}
