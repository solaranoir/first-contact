import { isSegmentClear } from '../geometry.ts';
import { NEIGHBOURS, canStep, cellAt, cellCenter, type NavigationGrid } from './navigationGrid.ts';
import type { NavigationPoint } from './types.ts';

const SQRT2 = Math.SQRT2;

/** How many cells around a point are considered when attaching it to the grid. */
const ATTACH_RADIUS_CELLS = 2;

export type GridSearchResult =
  | { readonly status: 'found'; readonly cells: readonly number[]; readonly expansions: number }
  | { readonly status: 'unreachable'; readonly expansions: number }
  | { readonly status: 'search-limit'; readonly expansions: number };

/**
 * Attaches an off-grid point to the nearest walkable cell whose centre it can reach in a straight,
 * collision-checked line. Optionally restricted to one connected component. Deterministic: ties go
 * to the lower cell index. Returns -1 when none qualifies.
 */
export function attachToGrid(grid: NavigationGrid, point: NavigationPoint, component = -1): number {
  const home = cellAt(grid, point);
  const hc = home >= 0 ? home % grid.cols : Math.floor(point.x / grid.cellSize);
  const hr = home >= 0 ? (home - hc) / grid.cols : Math.floor(point.y / grid.cellSize);
  let best = -1;
  let bestD = Infinity;
  for (let r = hr - ATTACH_RADIUS_CELLS; r <= hr + ATTACH_RADIUS_CELLS; r++) {
    if (r < 0 || r >= grid.rows) continue;
    for (let c = hc - ATTACH_RADIUS_CELLS; c <= hc + ATTACH_RADIUS_CELLS; c++) {
      if (c < 0 || c >= grid.cols) continue;
      const i = r * grid.cols + c;
      if (grid.walkable[i] !== 1) continue;
      if (component >= 0 && grid.component[i] !== component) continue;
      const centre = cellCenter(grid, i);
      const d = (centre.x - point.x) ** 2 + (centre.y - point.y) ** 2;
      if (d > bestD || (d === bestD && i > best)) continue;
      if (!isSegmentClear(grid.geometry, point, centre, grid.footprint)) continue;
      best = i;
      bestD = d;
    }
  }
  return best;
}

function octile(grid: NavigationGrid, a: number, b: number): number {
  const ac = a % grid.cols;
  const bc = b % grid.cols;
  const dx = Math.abs(ac - bc);
  const dy = Math.abs((a - ac) / grid.cols - (b - bc) / grid.cols);
  return Math.max(dx, dy) + (SQRT2 - 1) * Math.min(dx, dy);
}

/**
 * A* over the navigation grid with an octile heuristic. Ties in f are broken by lower h, then by
 * lower cell index, so equal-cost routes always resolve identically. Bounded by `maxExpansions`.
 */
export function searchGrid(grid: NavigationGrid, start: number, goal: number, maxExpansions: number): GridSearchResult {
  if (start === goal) return { status: 'found', cells: [start], expansions: 0 };
  if (grid.component[start] !== grid.component[goal] || grid.component[start] === -1) {
    return { status: 'unreachable', expansions: 0 };
  }
  const total = grid.cols * grid.rows;
  const g = new Float64Array(total).fill(Infinity);
  const from = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const heap = new MinHeap();

  g[start] = 0;
  heap.push(octile(grid, start, goal), octile(grid, start, goal), start);
  let expansions = 0;

  while (heap.size > 0) {
    const current = heap.pop();
    if (closed[current] === 1) continue;
    if (current === goal) {
      const cells: number[] = [];
      for (let i = goal; i !== -1; i = from[i]!) cells.push(i);
      cells.reverse();
      return { status: 'found', cells, expansions };
    }
    closed[current] = 1;
    if (++expansions > maxExpansions) return { status: 'search-limit', expansions };

    for (const [dc, dr] of NEIGHBOURS) {
      if (!canStep(grid, current, dc, dr)) continue;
      const next = current + dr * grid.cols + dc;
      if (closed[next] === 1) continue;
      const tentative = g[current]! + (dc !== 0 && dr !== 0 ? SQRT2 : 1);
      if (tentative < g[next]!) {
        g[next] = tentative;
        from[next] = current;
        const h = octile(grid, next, goal);
        heap.push(tentative + h, h, next);
      }
    }
  }
  return { status: 'unreachable', expansions };
}

/** Drops grid points that lie on a straight run (same step direction on both sides). */
export function collapseCollinear(points: readonly NavigationPoint[]): NavigationPoint[] {
  if (points.length <= 2) return [...points];
  const out: NavigationPoint[] = [points[0]!];
  for (let i = 1; i < points.length - 1; i++) {
    const a = out[out.length - 1]!;
    const b = points[i]!;
    const c = points[i + 1]!;
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) > 1e-9) out.push(b);
  }
  out.push(points[points.length - 1]!);
  return out;
}

/**
 * Greedy line-of-sight simplification. From each kept point, jumps to the furthest later point
 * reachable by a collision-checked straight segment. Never introduces a collision: every kept
 * segment passes `isSegmentClear` with the actor footprint, and the original consecutive
 * segments are always available as a fallback.
 */
export function simplifyPath(grid: NavigationGrid, points: readonly NavigationPoint[]): NavigationPoint[] {
  if (points.length <= 2) return [...points];
  const out: NavigationPoint[] = [points[0]!];
  let i = 0;
  while (i < points.length - 1) {
    let j = points.length - 1;
    while (j > i + 1 && !isSegmentClear(grid.geometry, points[i]!, points[j]!, grid.footprint)) j--;
    out.push(points[j]!);
    i = j;
  }
  return out;
}

export function pathLength(origin: NavigationPoint, waypoints: readonly NavigationPoint[]): number {
  let total = 0;
  let prev = origin;
  for (const p of waypoints) {
    total += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return total;
}

/** Binary min-heap keyed by (f, h, index). Parallel arrays avoid per-node allocation. */
class MinHeap {
  private f: number[] = [];
  private h: number[] = [];
  private v: number[] = [];

  get size(): number {
    return this.v.length;
  }

  push(f: number, h: number, value: number): void {
    this.f.push(f);
    this.h.push(h);
    this.v.push(value);
    let i = this.v.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(i, p)) break;
      this.swap(i, p);
      i = p;
    }
  }

  pop(): number {
    const top = this.v[0]!;
    const lastF = this.f.pop()!;
    const lastH = this.h.pop()!;
    const lastV = this.v.pop()!;
    if (this.v.length > 0) {
      this.f[0] = lastF;
      this.h[0] = lastH;
      this.v[0] = lastV;
      let i = 0;
      const n = this.v.length;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < n && this.less(l, m)) m = l;
        if (r < n && this.less(r, m)) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }

  private less(a: number, b: number): boolean {
    const fa = this.f[a]!;
    const fb = this.f[b]!;
    if (Math.abs(fa - fb) > 1e-9) return fa < fb;
    const ha = this.h[a]!;
    const hb = this.h[b]!;
    if (Math.abs(ha - hb) > 1e-9) return ha < hb;
    return this.v[a]! < this.v[b]!;
  }

  private swap(a: number, b: number): void {
    [this.f[a], this.f[b]] = [this.f[b]!, this.f[a]!];
    [this.h[a], this.h[b]] = [this.h[b]!, this.h[a]!];
    [this.v[a], this.v[b]] = [this.v[b]!, this.v[a]!];
  }
}
