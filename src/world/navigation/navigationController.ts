import type { NavigationFailureReason, NavigationPoint, NavigationResult } from './types.ts';

/**
 * Route execution lifecycle (GUG-001 §5). Pure and frame-rate independent: the scene supplies
 * the movement function (the same collision-checked `resolveMovement` as manual input) and a
 * re-planning function, so following a route can never bypass collision rules.
 *
 * Lifecycle: idle → following → arrived | cancelled | failed → (next request) following …
 * Planning is synchronous (start() receives the planned result), so there is no separate
 * "planning" phase to observe. Routes are never persisted: a new controller always starts idle.
 */
export type NavigationPhase = 'idle' | 'following' | 'arrived' | 'cancelled' | 'failed';

/** Scene changes and save restores don't cancel: they reset() the controller to idle. */
export type CancelReason = 'manual-input' | 'explicit' | 'replaced';

export interface NavigationIntent {
  /** 'ground' for a plain destination, 'interaction' to interact on arrival. */
  readonly kind: 'ground' | 'interaction';
  readonly interactionId?: string;
  /** Guided landmark travel (from the landmark directory) rather than a pointer request. */
  readonly guided: boolean;
}

export type NavigationEvent =
  | { readonly type: 'arrived'; readonly intent: NavigationIntent; readonly position: NavigationPoint }
  | { readonly type: 'cancelled'; readonly intent: NavigationIntent; readonly reason: CancelReason }
  | { readonly type: 'failed'; readonly intent: NavigationIntent; readonly reason: NavigationFailureReason }
  | { readonly type: 'replanned'; readonly attempt: number };

export type MoveFn = (from: NavigationPoint, dx: number, dy: number) => NavigationPoint;
export type ReplanFn = (from: NavigationPoint, intent: NavigationIntent) => NavigationResult;

export interface StepResult {
  readonly position: NavigationPoint;
  readonly moved: boolean;
  readonly events: readonly NavigationEvent[];
}

export interface NavigationControllerOptions {
  /** Time with no meaningful progress before the controller re-plans. */
  readonly stallMs: number;
  /** Minimum progress per step (as a fraction of the requested distance) to count as moving. */
  readonly progressRatio: number;
  /** Re-plans allowed per route before giving up (bounded recalculation). */
  readonly maxReplans: number;
}

export const DEFAULT_CONTROLLER_OPTIONS: NavigationControllerOptions = Object.freeze({
  stallMs: 400,
  progressRatio: 0.25,
  maxReplans: 2,
});

const ARRIVE_EPSILON = 0.5;
const MAX_SEGMENTS_PER_STEP = 8;

export class NavigationController {
  private phaseValue: NavigationPhase = 'idle';
  private waypoints: NavigationPoint[] = [];
  private index = 0;
  private intentValue: NavigationIntent | null = null;
  private stalledMs = 0;
  private replans = 0;
  private readonly options: NavigationControllerOptions;

  constructor(options: Partial<NavigationControllerOptions> = {}) {
    this.options = { ...DEFAULT_CONTROLLER_OPTIONS, ...options };
  }

  get phase(): NavigationPhase {
    return this.phaseValue;
  }

  get active(): boolean {
    return this.phaseValue === 'following';
  }

  get intent(): NavigationIntent | null {
    return this.intentValue;
  }

  /** Remaining waypoints (for route visualisation). */
  get remaining(): readonly NavigationPoint[] {
    return this.waypoints.slice(this.index);
  }

  get destination(): NavigationPoint | null {
    return this.waypoints[this.waypoints.length - 1] ?? null;
  }

  /**
   * Begins following a planned route, replacing any active one. A failed plan never starts
   * movement: the controller enters `failed` and reports why.
   */
  start(result: NavigationResult, intent: NavigationIntent): NavigationEvent[] {
    const events: NavigationEvent[] = [];
    if (this.phaseValue === 'following' && this.intentValue) {
      events.push({ type: 'cancelled', intent: this.intentValue, reason: 'replaced' });
    }
    this.intentValue = intent;
    this.stalledMs = 0;
    this.replans = 0;
    if (result.status === 'failure') {
      this.waypoints = [];
      this.index = 0;
      this.phaseValue = 'failed';
      events.push({ type: 'failed', intent, reason: result.reason });
      return events;
    }
    this.waypoints = [...result.waypoints];
    this.index = 0;
    this.phaseValue = 'following';
    return events;
  }

  cancel(reason: CancelReason): NavigationEvent[] {
    if (this.phaseValue !== 'following' || !this.intentValue) return [];
    this.phaseValue = 'cancelled';
    this.waypoints = [];
    this.index = 0;
    return [{ type: 'cancelled', intent: this.intentValue, reason }];
  }

  /** Back to idle without emitting events (scene teardown, save restore). */
  reset(): void {
    this.phaseValue = 'idle';
    this.waypoints = [];
    this.index = 0;
    this.intentValue = null;
    this.stalledMs = 0;
    this.replans = 0;
  }

  /**
   * Advances along the route by at most `maxDistance` world px. Carries leftover distance across
   * waypoints so speed is constant through corners. Detects stalls and re-plans a bounded number of
   * times; when that fails the route ends in `failed` (never an indefinite moving state).
   */
  step(position: NavigationPoint, maxDistance: number, dtMs: number, move: MoveFn, replan: ReplanFn): StepResult {
    if (this.phaseValue !== 'following' || !this.intentValue) {
      return { position, moved: false, events: [] };
    }
    const intent = this.intentValue;
    const events: NavigationEvent[] = [];
    let pos = position;
    let budget = maxDistance;
    let requested = 0;
    let progressed = 0;

    for (let segment = 0; segment < MAX_SEGMENTS_PER_STEP && budget > 1e-6; segment++) {
      const target = this.waypoints[this.index];
      if (!target) break;
      const dx = target.x - pos.x;
      const dy = target.y - pos.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= ARRIVE_EPSILON) {
        this.index++;
        continue;
      }
      const stepLen = Math.min(dist, budget);
      const next = move(pos, (dx / dist) * stepLen, (dy / dist) * stepLen);
      const gained = Math.hypot(next.x - pos.x, next.y - pos.y);
      requested += stepLen;
      progressed += gained;
      pos = next;
      budget -= stepLen;
      if (gained < stepLen - 1e-6) break; // obstructed this frame: let stall detection judge it
    }

    // Snap onto the waypoint we just reached (float drift) and check for arrival.
    const current = this.waypoints[this.index];
    if (current && Math.hypot(current.x - pos.x, current.y - pos.y) <= ARRIVE_EPSILON) this.index++;
    if (this.index >= this.waypoints.length) {
      // Finish exactly on the destination, whatever the frame timing. The snap goes through the
      // collision-checked move (< ARRIVE_EPSILON), so it can never enter a collider.
      const last = this.waypoints[this.waypoints.length - 1];
      if (last && (last.x !== pos.x || last.y !== pos.y)) {
        const before = pos;
        pos = move(pos, last.x - pos.x, last.y - pos.y);
        progressed += Math.hypot(pos.x - before.x, pos.y - before.y);
      }
      this.phaseValue = 'arrived';
      events.push({ type: 'arrived', intent, position: pos });
      return { position: pos, moved: progressed > 0, events };
    }

    if (requested > 0 && progressed < requested * this.options.progressRatio) {
      this.stalledMs += dtMs;
    } else {
      this.stalledMs = 0;
    }

    if (this.stalledMs >= this.options.stallMs) {
      this.stalledMs = 0;
      if (this.replans >= this.options.maxReplans) {
        this.phaseValue = 'failed';
        this.waypoints = [];
        events.push({ type: 'failed', intent, reason: 'stalled' });
      } else {
        this.replans++;
        const result = replan(pos, intent);
        if (result.status === 'success' && result.waypoints.length > 0) {
          this.waypoints = [...result.waypoints];
          this.index = 0;
          events.push({ type: 'replanned', attempt: this.replans });
        } else if (result.status === 'success') {
          this.phaseValue = 'arrived';
          events.push({ type: 'arrived', intent, position: pos });
        } else {
          this.phaseValue = 'failed';
          this.waypoints = [];
          events.push({ type: 'failed', intent, reason: result.reason });
        }
      }
    }
    return { position: pos, moved: progressed > 0, events };
  }
}
