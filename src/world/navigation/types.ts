import type { WorldPoint } from '../schemas.ts';

/** GUG-001 navigation contracts. Pure data; no Phaser, React or browser APIs. */

export type NavigationPoint = WorldPoint;

export type NavigationFailureReason =
  | 'invalid-origin'
  | 'outside-map'
  | 'blocked-destination'
  | 'unreachable'
  | 'interaction-unavailable'
  | 'search-limit'
  | 'stalled';

export type NavigationResult =
  | {
      readonly status: 'success';
      /** Points to visit after the origin; the last one is `destination`. Empty when already there. */
      readonly waypoints: readonly NavigationPoint[];
      readonly destination: NavigationPoint;
      /** Total route length in world pixels. */
      readonly cost: number;
      /** Index of the chosen anchor when the request was an interaction request. */
      readonly anchorIndex?: number;
    }
  | {
      readonly status: 'failure';
      readonly reason: NavigationFailureReason;
    };

export interface NavigationRequest {
  readonly origin: NavigationPoint;
  readonly destination: NavigationPoint;
  /** When the destination is blocked, accept the nearest reachable clear point within the search radius. */
  readonly allowNearbyDestination: boolean;
}

export interface NavigationOptions {
  /** Grid resolution in world pixels. Smaller is more precise and slower. */
  readonly cellSize: number;
  /** How far (world px) a blocked destination may be moved to find clear ground. */
  readonly nearbySearchRadius: number;
  /** Upper bound on A* node expansions per request. */
  readonly maxExpansions: number;
}

export const DEFAULT_NAVIGATION_OPTIONS: NavigationOptions = Object.freeze({
  cellSize: 8,
  nearbySearchRadius: 64,
  maxExpansions: 60_000,
});

export function failure(reason: NavigationFailureReason): NavigationResult {
  return { status: 'failure', reason };
}
