import Phaser from 'phaser';
import type { MapInteractable } from '../../content/index.ts';
import type { Position } from '../../domain/index.ts';
import {
  NavigationController,
  PLAYER_FOOTPRINT,
  createNavigationService,
  type CancelReason,
  type NavigationEvent,
  type NavigationIntent,
  type NavigationPoint,
  type NavigationResult,
  type StepResult,
  type WorldGeometry,
} from '../../world/index.ts';
import type { NavigationUpdate } from '../bridge.ts';
import { resolveMovement } from '../collision.ts';
import { PLAYER_SPEED } from '../movement/playerMovement.ts';
import { NavigationMarker } from './navigationMarker.ts';
import { NAVIGATION_MESSAGES, failureMessage } from './navigationMessages.ts';

export interface RouteDirectorHost {
  geometry(): WorldGeometry;
  playerPosition(): Position;
  findInteractable(id: string | undefined): MapInteractable | undefined;
  onNavigation(update: NavigationUpdate): void;
  /** A route ended at its destination (interactions are checked and run by the host). */
  onArrival(intent: NavigationIntent): void;
}

/**
 * GUG-001 route travel for the scene: plans routes (click-to-move and guided landmark travel),
 * follows them with collision-checked steps, replans, draws the marker and trail, and reports
 * status and notices to the HUD. One per scene instance: it survives scene restarts, which
 * reset it, as the navigation service caches grids per geometry revision.
 */
export class RouteDirector {
  private readonly navigation = createNavigationService(PLAYER_FOOTPRINT);
  private readonly controller = new NavigationController();
  private marker: NavigationMarker | null = null;

  constructor(private readonly host: RouteDirectorHost) {}

  get active(): boolean {
    return this.controller.active;
  }

  get phase(): string {
    return this.controller.phase;
  }

  /** Scene (re)start: routes never survive a scene change or save restore. */
  reset(): void {
    this.controller.reset();
    this.marker = null;
  }

  /** GUG-053: route markers above the time-of-day wash while it shows. */
  setMarkerLifted(lifted: boolean): void {
    this.marker?.setLifted(lifted);
  }

  /** Creates the marker and builds the grid during scene start (hidden by the transition), not on the first click. */
  attach(scene: Phaser.Scene): void {
    this.marker = new NavigationMarker(scene);
    this.navigation.gridFor(this.host.geometry());
    this.emitStatus();
  }

  destroy(): void {
    this.controller.reset();
    this.marker?.destroy();
    this.marker = null;
    this.navigation.dispose();
  }

  update(deltaMs: number, reducedMotion: boolean): void {
    this.marker?.update(deltaMs, reducedMotion);
  }

  toPoint(point: NavigationPoint): void {
    const intent: NavigationIntent = { kind: 'ground', guided: false };
    const result = this.navigation.findPath(this.host.geometry(), {
      origin: this.host.playerPosition(),
      destination: point,
      allowNearbyDestination: true,
    });
    this.begin(result, intent, point);
  }

  toInteractable(obj: MapInteractable, guided: boolean): void {
    const intent: NavigationIntent = { kind: 'interaction', interactionId: obj.id, guided };
    const result = this.navigation.findInteractionPath(this.host.geometry(), this.host.playerPosition(), obj.anchors);
    this.begin(result, intent, { x: obj.x, y: obj.y });
  }

  cancel(reason: CancelReason): void {
    this.handleEvents(this.controller.cancel(reason));
  }

  /** Drops any route quietly (direct landmark travel). */
  stop(): void {
    if (this.controller.phase !== 'idle') {
      this.controller.reset();
      this.marker?.clearRoute();
      this.emitStatus();
    }
  }

  /** Advances along the route with the same collision-checked movement as manual input. */
  advance(from: Position, dt: number): StepResult {
    const geometry = this.host.geometry();
    return this.controller.step(from, PLAYER_SPEED * dt, dt * 1000, (p, dx, dy) => resolveMovement(p, dx, dy, geometry), this.replan);
  }

  /** After the host has moved the player to a step's position: redraw the trail and handle its events. */
  settle(step: StepResult): void {
    if (this.controller.active) this.redrawTrail();
    this.handleEvents(step.events);
  }

  notify(message: string): void {
    this.host.onNavigation({ type: 'notice', message });
  }

  private begin(result: NavigationResult, intent: NavigationIntent, requested: NavigationPoint): void {
    const events = this.controller.start(result, intent);
    if (result.status === 'success') {
      if (result.waypoints.length === 0) {
        // Already standing at the destination.
        this.controller.reset();
        this.marker?.clearRoute();
        this.emitStatus();
        this.host.onArrival(intent);
        return;
      }
      this.marker?.showDestination(result.destination);
      this.redrawTrail();
    } else {
      this.marker?.showRejected(requested);
    }
    this.handleEvents(events.filter((e) => e.type !== 'cancelled' || e.reason !== 'replaced'));
    this.emitStatus();
  }

  private readonly replan = (from: NavigationPoint, intent: NavigationIntent): NavigationResult => {
    const geometry = this.host.geometry();
    if (intent.kind === 'interaction') {
      const obj = this.host.findInteractable(intent.interactionId);
      if (!obj) return { status: 'failure', reason: 'interaction-unavailable' };
      return this.navigation.findInteractionPath(geometry, from, obj.anchors);
    }
    const destination = this.controller.destination;
    if (!destination) return { status: 'failure', reason: 'unreachable' };
    return this.navigation.findPath(geometry, { origin: from, destination, allowNearbyDestination: false });
  };

  private handleEvents(events: readonly NavigationEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'arrived':
          this.marker?.clearRoute();
          this.host.onArrival(event.intent);
          break;
        case 'cancelled':
          this.marker?.clearRoute();
          if (event.intent.guided && event.reason !== 'replaced') this.notify(NAVIGATION_MESSAGES.guidedCancelled);
          break;
        case 'failed':
          if (this.controller.destination === null) this.marker?.clearRoute();
          this.notify(failureMessage(event.reason, event.intent));
          break;
        case 'replanned':
          this.redrawTrail();
          break;
      }
    }
    if (events.some((e) => e.type !== 'replanned')) this.emitStatus();
  }

  private redrawTrail(): void {
    if (this.controller.active && this.controller.intent?.guided) {
      this.marker?.drawTrail(this.host.playerPosition(), this.controller.remaining);
    }
  }

  private emitStatus(): void {
    const intent = this.controller.intent;
    const active = this.controller.active;
    const target = active && intent?.kind === 'interaction' ? this.host.findInteractable(intent.interactionId) : undefined;
    this.host.onNavigation({
      type: 'status',
      active,
      guided: active && (intent?.guided ?? false),
      targetName: target?.name ?? null,
    });
  }
}
