import type { Position } from '../../domain/index.ts';
import type { WorldGeometry } from '../../world/index.ts';
import { facingFromDelta, type Facing } from '../actors/facing.ts';
import { stepCompanionFollow } from '../collision.ts';

/**
 * Scout's behaviour, Phaser-free: where he stands, which way he faces, and how he follows.
 * Following itself is the unchanged v1.0 rule (collision.ts stepCompanionFollow; GUG-011 owns
 * real companion navigation). ScoutView draws the result.
 */
export interface CompanionState {
  readonly position: Position;
  readonly facing: Facing;
}

/** Movement under this (world units per frame) counts as standing still. */
const MOVED_THRESHOLD = 0.25;
/** Standing further than this from the player, he turns to look at her. */
const LOOK_AT_PLAYER_DISTANCE = 10;

/** Scene start: behind and to the left of the player, facing east. */
export function companionAtStart(player: Position): CompanionState {
  return { position: { x: player.x - 28, y: player.y + 18 }, facing: 'east' };
}

/** Direct landmark travel: beside the anchor the player was placed on, looking at her. */
export function companionBesideAnchor(anchor: Position, facing: Facing): CompanionState {
  const position = { x: anchor.x - 26, y: anchor.y + 14 };
  return { position, facing: facingFromDelta(anchor.x - position.x, anchor.y - position.y, facing) };
}

/** One frame of following: moving, he faces where he goes; standing, he looks at the player. */
export function stepCompanion(
  state: CompanionState,
  player: Position,
  geometry: WorldGeometry,
  dt: number,
): { state: CompanionState; moved: boolean } {
  const position = stepCompanionFollow(state.position, player, geometry, dt);
  const dx = position.x - state.position.x;
  const dy = position.y - state.position.y;
  const moved = Math.hypot(dx, dy) > MOVED_THRESHOLD;
  const toPlayerX = player.x - position.x;
  const toPlayerY = player.y - position.y;
  const facing = moved
    ? facingFromDelta(dx, dy, state.facing)
    : Math.hypot(toPlayerX, toPlayerY) > LOOK_AT_PLAYER_DISTANCE
      ? facingFromDelta(toPlayerX, toPlayerY, state.facing)
      : state.facing;
  return { state: { position, facing }, moved };
}
