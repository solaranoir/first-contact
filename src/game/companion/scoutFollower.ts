import type { Position } from '../../domain/index.ts';
import {
  PLAYER_FOOTPRINT,
  attachToGrid,
  createNavigationService,
  isPositionClear,
  isSegmentClear,
  resolveMovement,
  type ActorFootprint,
  type NavigationService,
  type WorldGeometry,
} from '../../world/index.ts';

/**
 * GUG-011 Scout navigation, Phaser-free and deterministic for a given sequence of inputs.
 *
 * Each frame Scout heads for his heel spot behind the player by the first of:
 * 1. **direct**: a straight, collision-checked line to the heel spot;
 * 2. **trail**: the newest breadcrumb (a point the player actually stood on) he can reach in a
 *    straight line, so he retraces her way around obstacles;
 * 3. **route**: a GUG-001 path to the heel spot, when the trail is broken (a gate closed, a
 *    landmark jump, a fresh map). Requests are throttled.
 * When none of these makes progress for STALL_SECONDS, he is too far away, or he stands inside a
 * collider that just became solid, he **recovers**: he is placed at the nearest clear spot behind
 * the player that has a clear line to her, so never inside scenery or across a wall.
 */

export type ScoutMode = 'idle' | 'direct' | 'trail' | 'route' | 'stuck';

export interface ScoutFollowerOptions {
  /** Heel spot relative to the player (v1.0 offset). */
  readonly heel: Position;
  /** Closer than this to his goal, he stands still. */
  readonly arriveRadius: number;
  /** Walking and catching-up speeds (world px/s) and the distance where catching up starts. */
  readonly walkSpeed: number;
  readonly runSpeed: number;
  readonly runDistance: number;
  /** A breadcrumb is dropped when the player is this far from the last one. */
  readonly crumbSpacing: number;
  /** Breadcrumbs kept (oldest dropped first). */
  readonly maxCrumbs: number;
  /** Seconds between route requests. */
  readonly routeInterval: number;
  /** A route is replanned when the heel spot moves this far from its end. */
  readonly routeDrift: number;
  /** Seconds unable to move (nowhere to go, or blocked) before he recovers. */
  readonly stallSeconds: number;
  /** Beyond this distance from the player he recovers at once. */
  readonly separationDistance: number;
  /** Within this distance of the player he is never considered stuck. */
  readonly comfortDistance: number;
  readonly footprint: ActorFootprint;
}

export const DEFAULT_SCOUT_OPTIONS: ScoutFollowerOptions = Object.freeze({
  heel: { x: -28, y: 18 },
  arriveRadius: 10,
  walkSpeed: 138,
  runSpeed: 205,
  runDistance: 110,
  crumbSpacing: 16,
  maxCrumbs: 80,
  routeInterval: 0.4,
  routeDrift: 48,
  stallSeconds: 2,
  separationDistance: 520,
  comfortDistance: 64,
  footprint: PLAYER_FOOTPRINT,
});

export type RecoveryReason = 'stalled' | 'separated' | 'inside-collider';

export interface ScoutStep {
  readonly position: Position;
  readonly moved: boolean;
  readonly mode: ScoutMode;
  /** Set on the frame he was relocated; the view fades him across. */
  readonly recovered: RecoveryReason | null;
}

/** Candidate directions around the player for a safe spot, heel side first. */
const RING: readonly Position[] = [
  { x: -28, y: 18 },
  { x: -32, y: 0 },
  { x: 0, y: 26 },
  { x: 28, y: 18 },
  { x: 32, y: 0 },
  { x: -28, y: -18 },
  { x: 0, y: -26 },
  { x: 28, y: -18 },
  { x: -48, y: 30 },
  { x: 48, y: 30 },
  { x: -52, y: 0 },
  { x: 52, y: 0 },
  { x: 0, y: 44 },
  { x: 0, y: -44 },
];

const dist = (a: Position, b: Position): number => Math.hypot(a.x - b.x, a.y - b.y);

export class ScoutFollower {
  readonly options: ScoutFollowerOptions;
  private pos: Position;
  private crumbs: Position[] = [];
  private route: Position[] = [];
  private routeEnd: Position | null = null;
  private routeCooldown = 0;
  private stall = 0;
  private lastMode: ScoutMode = 'idle';

  constructor(
    start: Position,
    private readonly navigation: NavigationService = createNavigationService(PLAYER_FOOTPRINT),
    options: Partial<ScoutFollowerOptions> = {},
  ) {
    this.options = Object.freeze({ ...DEFAULT_SCOUT_OPTIONS, ...options });
    this.pos = { ...start };
  }

  get position(): Position {
    return this.pos;
  }

  get mode(): ScoutMode {
    return this.lastMode;
  }

  /** Breadcrumbs currently held (oldest first). For diagnostics and tests. */
  get trail(): readonly Position[] {
    return this.crumbs;
  }

  /** The heel spot for a player position. */
  heelOf(player: Position): Position {
    return { x: player.x + this.options.heel.x, y: player.y + this.options.heel.y };
  }

  /**
   * Places him at the nearest clear spot beside `player` with a clear line to her (heel spot first),
   * and forgets the trail and any route. Used at scene start, after direct landmark travel and on
   * recovery. Falls back to the player's own spot, which is always clear for her footprint.
   */
  placeNear(player: Position, geometry: WorldGeometry): Position {
    this.pos = this.safeSpotNear(player, geometry);
    this.forget(player);
    return this.pos;
  }

  /** Drops the trail and route (the player was moved without walking). */
  forget(player: Position): void {
    this.crumbs = [{ ...player }];
    this.route = [];
    this.routeEnd = null;
    this.routeCooldown = 0;
    this.stall = 0;
  }

  /** Records where the player stands; call every frame after she moves. */
  recordPlayer(player: Position): void {
    const last = this.crumbs[this.crumbs.length - 1];
    if (last && dist(last, player) < this.options.crumbSpacing) return;
    this.crumbs.push({ ...player });
    if (this.crumbs.length > this.options.maxCrumbs) this.crumbs.shift();
  }

  /** Releases the navigation grid cache (scene shutdown). */
  dispose(): void {
    this.navigation.dispose();
  }

  /** One frame of following. */
  step(player: Position, geometry: WorldGeometry, dt: number): ScoutStep {
    const o = this.options;
    const fp = o.footprint;

    if (!isPositionClear(geometry, this.pos, fp)) return this.recover(player, geometry, 'inside-collider');
    const toPlayer = dist(this.pos, player);
    if (toPlayer > o.separationDistance) return this.recover(player, geometry, 'separated');

    const heel = this.heelOf(player);
    const heelClear = isPositionClear(geometry, heel, fp);
    const goal = heelClear ? heel : player;
    const toGoal = dist(this.pos, goal);
    // Standing at heel, or as close as he politely gets when the heel spot is blocked.
    if (toGoal < o.arriveRadius || (!heelClear && toPlayer < o.arriveRadius + Math.abs(o.heel.x))) {
      this.route = [];
      this.stall = 0;
      return this.result(this.pos, 'idle', null);
    }

    this.routeCooldown = Math.max(0, this.routeCooldown - dt);
    const speed = toPlayer > o.runDistance ? o.runSpeed : o.walkSpeed;
    const budget = speed * dt;

    let target: Position | null = null;
    let mode: ScoutMode = 'stuck';
    if (isSegmentClear(geometry, this.pos, goal, fp)) {
      target = goal;
      mode = 'direct';
      this.route = [];
    } else {
      target = this.nextRoutePoint(goal, geometry);
      if (target) mode = 'route';
      else {
        target = this.newestReachableCrumb(geometry);
        if (target) mode = 'trail';
        else {
          target = this.requestRoute(goal, geometry);
          if (target) mode = 'route';
        }
      }
    }

    const before = this.pos;
    if (target) {
      const d = dist(before, target);
      const s = Math.min(d, budget);
      if (d > 0) this.pos = resolveMovement(geometry, before, ((target.x - before.x) / d) * s, ((target.y - before.y) / d) * s, fp);
      if (this.route.length && dist(this.pos, this.route[0]!) < 1) this.route.shift();
    }

    // Stall: nowhere to go, or blocked to under a third of his stride, while not close to her.
    // (Falling behind a faster player is not a stall: the trail and separation cover that.)
    const blocked = mode === 'stuck' || dist(before, this.pos) < Math.min(budget, toGoal) / 3;
    if (toPlayer > o.comfortDistance && blocked) {
      this.stall += dt;
      if (this.stall >= o.stallSeconds) return this.recover(player, geometry, 'stalled');
    } else {
      this.stall = 0;
    }
    return this.result(before, mode, null);
  }

  private result(before: Position, mode: ScoutMode, recovered: RecoveryReason | null): ScoutStep {
    this.lastMode = mode;
    return { position: this.pos, moved: dist(before, this.pos) > 0.25, mode, recovered };
  }

  private recover(player: Position, geometry: WorldGeometry, reason: RecoveryReason): ScoutStep {
    const before = this.pos;
    this.placeNear(player, geometry);
    this.lastMode = 'idle';
    return { position: this.pos, moved: dist(before, this.pos) > 0.25, mode: 'idle', recovered: reason };
  }

  /** The newest breadcrumb he can walk to in a straight line; older crumbs behind it are dropped. */
  private newestReachableCrumb(geometry: WorldGeometry): Position | null {
    const fp = this.options.footprint;
    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const c = this.crumbs[i]!;
      if (isSegmentClear(geometry, this.pos, c, fp)) {
        if (i > 0) this.crumbs.splice(0, i);
        return dist(this.pos, c) < 1 ? null : c;
      }
    }
    return null;
  }

  /** The next waypoint of the current route, if it still leads to the heel spot and is clear. */
  private nextRoutePoint(goal: Position, geometry: WorldGeometry): Position | null {
    if (!this.route.length || !this.routeEnd) return null;
    const next = this.route[0]!;
    if (dist(this.routeEnd, goal) > this.options.routeDrift || !isSegmentClear(geometry, this.pos, next, this.options.footprint)) {
      this.route = [];
      return null;
    }
    return next;
  }

  /** A GUG-001 route to the heel spot (or the nearest reachable ground), throttled. */
  private requestRoute(goal: Position, geometry: WorldGeometry): Position | null {
    if (this.routeCooldown > 0) return null;
    this.routeCooldown = this.options.routeInterval;
    const res = this.navigation.findPath(geometry, { origin: this.pos, destination: goal, allowNearbyDestination: true });
    if (res.status !== 'success' || !res.waypoints.length) return null;
    this.route = res.waypoints.map((p) => ({ x: p.x, y: p.y }));
    this.routeEnd = goal;
    return this.route[0]!;
  }

  /** Nearest clear spot around the player, reachable from her in a straight line. */
  private safeSpotNear(player: Position, geometry: WorldGeometry): Position {
    const fp = this.options.footprint;
    for (const off of RING) {
      const p = { x: player.x + off.x, y: player.y + off.y };
      if (isPositionClear(geometry, p, fp) && isSegmentClear(geometry, player, p, fp)) return p;
    }
    // Same connected ground as the player, via the navigation grid, before giving up.
    if (isPositionClear(geometry, player, fp)) {
      const grid = this.navigation.gridFor(geometry);
      const cell = attachToGrid(grid, player);
      if (cell >= 0) {
        const c = cell % grid.cols;
        const r = (cell - c) / grid.cols;
        const p = { x: c * grid.cellSize + grid.cellSize / 2, y: r * grid.cellSize + grid.cellSize / 2 };
        if (dist(p, player) > 4) return p;
      }
    }
    return { ...player };
  }
}
