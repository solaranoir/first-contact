import { facingFor } from '../../content/assets/characterArt.ts';
import { gameStore, type Location, type Position } from '../../domain/index.ts';
import {
  PLAYER_FOOTPRINT,
  automaticTransitionsAt,
  stepAutomaticTransitions,
  type WorldGeometry,
  type WorldMapDefinition,
} from '../../world/index.ts';
import { facingFromDelta, type Facing } from '../actors/facing.ts';
import { resolveMovement } from '../collision.ts';

export const PLAYER_SPEED = 190;
/** Autosave the position this often while playing. */
const CHECKPOINT_INTERVAL_MS = 2500;
/** Positions closer than this to the last checkpoint aren't saved again. */
const CHECKPOINT_MIN_DISTANCE = 2;

/**
 * The player's position and facing, and what moving does: collision-checked steps, facing,
 * automatic transition regions and position checkpoints. Phaser-free; PlayerView draws it.
 */
export class PlayerMovement {
  position: Position;
  facing: Facing = 'south';
  private lastCheckpointed: Position;
  private checkpointElapsedMs = 0;
  private transitionsInside: Set<string>;
  private readonly hasAutomaticTransitions: boolean;

  constructor(
    private readonly world: WorldMapDefinition,
    start: Position,
  ) {
    this.position = { ...start };
    this.lastCheckpointed = { ...start };
    // Arriving inside an automatic transition region never fires it (edge-triggered).
    this.transitionsInside = automaticTransitionsAt(world, this.position, PLAYER_FOOTPRINT);
    this.hasAutomaticTransitions = world.transitions.some((t) => t.activationMode === 'automatic');
  }

  /** Manual input: face the input direction, even when a collider stops the step, then step. */
  stepManual(vx: number, vy: number, dt: number, geometry: WorldGeometry): boolean {
    const len = Math.hypot(vx, vy);
    this.facing = facingFor(vx, vy, this.facing);
    const next = resolveMovement(this.position, (vx / len) * PLAYER_SPEED * dt, (vy / len) * PLAYER_SPEED * dt, geometry);
    const moved = next.x !== this.position.x || next.y !== this.position.y;
    this.position = next;
    return moved;
  }

  /** Route following: face the step just taken (ignoring jitter). */
  faceStepFrom(previous: Position): void {
    this.facing = facingFromDelta(this.position.x - previous.x, this.position.y - previous.y, this.facing);
  }

  /** Direct landmark travel: stand on the anchor, facing the object. */
  placeAt(anchor: Position, lookAt: Position): void {
    this.position = { x: anchor.x, y: anchor.y };
    this.facing = facingFromDelta(lookAt.x - anchor.x, lookAt.y - anchor.y, this.facing);
    this.transitionsInside = automaticTransitionsAt(this.world, this.position, PLAYER_FOOTPRINT);
  }

  /** After a move: the destination of an automatic transition region just entered, if any. */
  enteredTransition(): Location | null {
    if (!this.hasAutomaticTransitions) return null;
    const { triggered, inside } = stepAutomaticTransitions(this.world, this.position, PLAYER_FOOTPRINT, this.transitionsInside);
    this.transitionsInside = inside;
    return triggered ? triggered.destinationMapId : null;
  }

  /** Saves the position if it moved since the last checkpoint. */
  commitCheckpoint(): void {
    const { x, y } = this.position;
    if (Math.hypot(x - this.lastCheckpointed.x, y - this.lastCheckpointed.y) >= CHECKPOINT_MIN_DISTANCE) {
      this.lastCheckpointed = { x: Math.round(x), y: Math.round(y) };
      gameStore.dispatch({ type: 'CHECKPOINT_POSITION', position: this.lastCheckpointed });
    }
  }

  /** Periodic autosave. */
  tickCheckpoint(deltaMs: number): void {
    this.checkpointElapsedMs += deltaMs;
    if (this.checkpointElapsedMs >= CHECKPOINT_INTERVAL_MS) {
      this.checkpointElapsedMs = 0;
      this.commitCheckpoint();
    }
  }
}
