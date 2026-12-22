import type { GameState, Position } from '../schemas.ts';

/** A location ID: kebab-case, unique, and registered in LOCATION_REGISTRY. */
export type LocationId = string;

/** A boolean fact on GameState that an access rule may read. */
export type StateFlag = {
  [K in keyof GameState]-?: GameState[K] extends boolean ? K : never;
}[keyof GameState];

/**
 * When a location can be travelled to. Declarative, so the registry stays plain data and
 * every rule can be validated against the quest registry before the game starts.
 */
export type LocationAccess =
  /** Always open (the home location). */
  | { readonly kind: 'always' }
  /** Open once a quest has reached a stage (or any later one). */
  | { readonly kind: 'quest-stage'; readonly questId: string; readonly atLeast: string; readonly lockedReason: string }
  /** Open once a boolean fact on the game state is true. */
  | { readonly kind: 'flag'; readonly flag: StateFlag; readonly lockedReason: string };

/** Size and arrival point of a location, in tiles and world pixels. */
export interface LocationGeometry {
  readonly id: LocationId;
  readonly cols: number;
  readonly rows: number;
  readonly widthPx: number;
  readonly heightPx: number;
  /** Where the player arrives by travel or by a reset position. */
  readonly spawn: Position;
}

/**
 * One playable location. The domain owns its identity, size and access rule; the content layer
 * owns its map (art, colliders, interactions, camera), keyed by the same ID.
 */
export interface LocationDefinition {
  readonly id: LocationId;
  /** Display name, used in messages and diagnostics. */
  readonly name: string;
  readonly geometry: LocationGeometry;
  readonly access: LocationAccess;
}
