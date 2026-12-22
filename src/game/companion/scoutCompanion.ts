import type { Position } from '../../domain/index.ts';
import type { NavigationService, WorldGeometry } from '../../world/index.ts';
import { facingFromDelta, type Facing } from '../actors/facing.ts';
import { ScoutFollower, type RecoveryReason, type ScoutFollowerOptions, type ScoutMode } from './scoutFollower.ts';

/**
 * Scout's behaviour, Phaser-free: where he stands, which way he faces, and how he follows.
 * Following is GUG-011 navigation (scoutFollower.ts: breadcrumbs, routes, safe recovery).
 * ScoutView draws the result.
 */
export interface CompanionState {
  readonly position: Position;
  readonly facing: Facing;
}

export interface CompanionStep {
  readonly state: CompanionState;
  readonly moved: boolean;
  readonly mode: ScoutMode;
  readonly recovered: RecoveryReason | null;
}

/** Standing further than this from the player, he turns to look at her. */
const LOOK_AT_PLAYER_DISTANCE = 10;

export class ScoutCompanion {
  private readonly follower: ScoutFollower;
  private current: CompanionState;

  /** Scene start: at the nearest safe spot behind the player (normally behind and left), facing east. */
  constructor(
    player: Position,
    geometry: WorldGeometry,
    navigation?: NavigationService,
    options: Partial<ScoutFollowerOptions> = {},
  ) {
    this.follower = new ScoutFollower(player, navigation, options);
    this.current = { position: this.follower.placeNear(player, geometry), facing: 'east' };
  }

  get state(): CompanionState {
    return this.current;
  }

  get mode(): ScoutMode {
    return this.follower.mode;
  }

  get trail(): readonly Position[] {
    return this.follower.trail;
  }

  /** Direct landmark travel: beside the player's new spot, looking at her; the trail starts again. */
  placeBeside(player: Position, geometry: WorldGeometry): CompanionState {
    const position = this.follower.placeNear(player, geometry);
    this.current = { position, facing: facingFromDelta(player.x - position.x, player.y - position.y, this.current.facing) };
    return this.current;
  }

  /** One frame: record her footsteps, follow, then face where he went or look at her. */
  step(player: Position, geometry: WorldGeometry, dt: number): CompanionStep {
    this.follower.recordPlayer(player);
    const before = this.current.position;
    const res = this.follower.step(player, geometry, dt);
    const position = res.position;
    const toPlayerX = player.x - position.x;
    const toPlayerY = player.y - position.y;
    const facing =
      res.moved && !res.recovered
        ? facingFromDelta(position.x - before.x, position.y - before.y, this.current.facing)
        : Math.hypot(toPlayerX, toPlayerY) > LOOK_AT_PLAYER_DISTANCE
          ? facingFromDelta(toPlayerX, toPlayerY, this.current.facing)
          : this.current.facing;
    this.current = { position, facing };
    return { state: this.current, moved: res.moved && !res.recovered, mode: res.mode, recovered: res.recovered };
  }

  dispose(): void {
    this.follower.dispose();
  }
}
