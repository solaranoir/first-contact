import { afterEach, describe, expect, it, vi } from 'vitest';
import { worldMapFor, type MapInteractable } from '../content/index.ts';
import { gameStore } from '../domain/index.ts';
import { createDefaultSettings } from '../persistence/settingsRepository.ts';
import { resolveWorldGeometry, type WorldMapDefinition } from '../world/index.ts';
import { NEUTRAL_POSE, stepCowgirlMotion, stepScoutMotion } from '../game/actors/characterMotion.ts';
import { facingFromDelta } from '../game/actors/facing.ts';
import { RANCH_BASE_FOLLOW_OFFSET_Y, cameraModeFor, overviewZoom, ranchFollowOffset } from '../game/camera/cameraModes.ts';
import { ScoutCompanion } from '../game/companion/scoutCompanion.ts';
import { KeyboardInput, NO_MOVEMENT, hasMovementInput, movementVector } from '../game/input/keyboardInput.ts';
import { POINTER_SELECT_RADIUS, pointerSelection } from '../game/interaction/interactionRules.ts';
import { PLAYER_SPEED, PlayerMovement } from '../game/movement/playerMovement.ts';

/** GUG-006: the parts FrontierScene was split into, tested without Phaser. */

const ranch = worldMapFor('ranch');
const geometry = resolveWorldGeometry(ranch);
const spawn = ranch.spawns[0]!.position;
const DEFAULT_SETTINGS = createDefaultSettings();
const bindings = DEFAULT_SETTINGS.keyBindings;

afterEach(() => vi.restoreAllMocks());

describe('keyboard input', () => {
  it('combines bound keys, arrow keys and the virtual stick', () => {
    expect(movementVector(new Set([bindings.moveRight]), bindings, { x: 0, y: 0 })).toEqual({ x: 1, y: 0 });
    expect(movementVector(new Set(['ArrowUp', 'ArrowLeft']), bindings, { x: 0, y: 0 })).toEqual({ x: -1, y: -1 });
    expect(movementVector(new Set(), bindings, { x: 0.4, y: -0.2 })).toEqual({ x: 0.4, y: -0.2 });
    // Opposite keys cancel.
    expect(movementVector(new Set([bindings.moveLeft, 'ArrowRight']), bindings, { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
  });

  it('ignores stick drift', () => {
    expect(hasMovementInput({ x: 0.005, y: -0.01 })).toBe(false);
    expect(hasMovementInput({ x: 0.02, y: 0 })).toBe(true);
  });
});

describe('held input reset (GUG-013)', () => {
  const setup = (paused = false) => {
    const state = { paused };
    const lost = vi.fn();
    const interact = vi.fn();
    const input = new KeyboardInput({
      isPaused: () => state.paused,
      interactCode: () => bindings.interact,
      onInteract: interact,
      onToggleOverlay: () => {},
      onHeldInputLost: lost,
    });
    input.attach();
    const press = (code: string, repeat = false) => window.dispatchEvent(new KeyboardEvent('keydown', { code, repeat }));
    const held = () => input.vector(bindings, NO_MOVEMENT);
    return { state, lost, interact, input, press, held };
  };
  const right = { x: 1, y: 0 };

  it('drops held keys and reports the loss on window blur', () => {
    const { input, lost, press, held } = setup();
    press(bindings.moveRight);
    expect(held()).toEqual(right);
    window.dispatchEvent(new Event('blur'));
    expect(held()).toEqual(NO_MOVEMENT);
    expect(lost).toHaveBeenCalledTimes(1);
    input.detach();
  });

  it('drops held keys when the page is hidden, not when it becomes visible', () => {
    const { input, lost, press, held } = setup();
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    press(bindings.moveRight);
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(held()).toEqual(right);
    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(held()).toEqual(NO_MOVEMENT);
    expect(lost).toHaveBeenCalledTimes(1);
    input.detach();
  });

  it('needs a fresh press after a reset: auto-repeat of a key held through it is ignored', () => {
    const { input, press, held } = setup();
    press(bindings.moveRight);
    input.clear(); // pause, resume or scene change
    press(bindings.moveRight, true);
    expect(held()).toEqual(NO_MOVEMENT);
    press(bindings.moveRight); // released and pressed again
    expect(held()).toEqual(right);
    press(bindings.moveRight, true); // repeats of a key that is held are harmless
    expect(held()).toEqual(right);
    input.detach();
  });

  it('ignores key presses while paused, so none are waiting on resume', () => {
    const { state, input, interact, press, held } = setup(true);
    press(bindings.moveRight);
    press(bindings.interact);
    state.paused = false;
    expect(held()).toEqual(NO_MOVEMENT);
    expect(interact).not.toHaveBeenCalled();
    input.detach();
  });

  it('stops listening once detached', () => {
    const { input, lost, press, held } = setup();
    input.detach();
    press(bindings.moveRight);
    window.dispatchEvent(new Event('blur'));
    expect(held()).toEqual(NO_MOVEMENT);
    expect(lost).not.toHaveBeenCalled();
  });
});

describe('player movement', () => {
  it('starts at the saved position facing south, and steps at PLAYER_SPEED', () => {
    const m = new PlayerMovement(ranch, spawn);
    expect(m.facing).toBe('south');
    const moved = m.stepManual(1, 0, 0.05, geometry);
    expect(moved).toBe(true);
    expect(m.facing).toBe('east');
    expect(m.position.x - spawn.x).toBeCloseTo(PLAYER_SPEED * 0.05, 6);
  });

  it('turns to the input direction even when a collider stops the step', () => {
    const m = new PlayerMovement(ranch, spawn);
    let steps = 0;
    while (m.stepManual(-1, 0, 0.05, geometry) && steps++ < 1000);
    expect(steps).toBeLessThan(1000);
    const blockedAt = { ...m.position };
    m.facing = 'north';
    expect(m.stepManual(-1, 0, 0.05, geometry)).toBe(false);
    expect(m.position).toEqual(blockedAt);
    expect(m.facing).toBe('west');
  });

  it('faces route steps but ignores jitter', () => {
    const m = new PlayerMovement(ranch, spawn);
    m.position = { x: spawn.x, y: spawn.y - 3 };
    m.faceStepFrom(spawn);
    expect(m.facing).toBe('north');
    m.position = { x: m.position.x + 0.1, y: m.position.y };
    m.faceStepFrom({ x: m.position.x - 0.1, y: m.position.y });
    expect(m.facing).toBe('north');
  });

  it('direct landmark travel stands on the anchor facing the object', () => {
    const m = new PlayerMovement(ranch, spawn);
    m.placeAt({ x: 400, y: 300 }, { x: 400, y: 260 });
    expect(m.position).toEqual({ x: 400, y: 300 });
    expect(m.facing).toBe('north');
  });

  it('checkpoints only after moving at least 2 units, rounded, and every 2.5 s', () => {
    const dispatch = vi.spyOn(gameStore, 'dispatch').mockImplementation(() => undefined as never);
    const m = new PlayerMovement(ranch, spawn);
    m.position = { x: spawn.x + 1.5, y: spawn.y };
    m.commitCheckpoint();
    expect(dispatch).not.toHaveBeenCalled();
    m.position = { x: spawn.x + 2.4, y: spawn.y + 0.6 };
    m.commitCheckpoint();
    expect(dispatch).toHaveBeenCalledWith({ type: 'CHECKPOINT_POSITION', position: { x: Math.round(spawn.x + 2.4), y: Math.round(spawn.y + 0.6) } });

    dispatch.mockClear();
    m.position = { x: spawn.x + 20, y: spawn.y };
    m.tickCheckpoint(2400);
    expect(dispatch).not.toHaveBeenCalled();
    m.tickCheckpoint(100);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it('fires an automatic transition on entering its region, not when starting inside it', () => {
    const region = { x: spawn.x + 20, y: spawn.y - 40, width: 60, height: 80 };
    const world: WorldMapDefinition = {
      ...ranch,
      transitions: [
        { id: 'test-auto', region, destinationMapId: 'canyon', destinationSpawnId: 'default', activationMode: 'automatic' },
      ],
    } as WorldMapDefinition;
    const outside = new PlayerMovement(world, spawn);
    expect(outside.enteredTransition()).toBeNull();
    outside.position = { x: region.x + 30, y: spawn.y };
    expect(outside.enteredTransition()).toBe('canyon');
    expect(outside.enteredTransition()).toBeNull(); // edge-triggered

    const inside = new PlayerMovement(world, { x: region.x + 30, y: spawn.y });
    expect(inside.enteredTransition()).toBeNull();
  });
});

describe('Scout companion', () => {
  it('starts behind and left of the player, facing east, where that spot is clear', () => {
    expect(new ScoutCompanion(spawn, geometry).state).toEqual({ position: { x: spawn.x - 28, y: spawn.y + 18 }, facing: 'east' });
  });

  it('stands beside the player after landmark travel, looking at her', () => {
    const scout = new ScoutCompanion(spawn, geometry);
    const s = scout.placeBeside(spawn, geometry);
    expect(s.position).toEqual({ x: spawn.x - 28, y: spawn.y + 18 });
    expect(s.facing).toBe('east');
  });

  it('faces where he trots, and looks at the player when standing', () => {
    const scout = new ScoutCompanion(spawn, geometry);
    const far = { x: spawn.x + 120, y: spawn.y };
    const trot = scout.step(far, geometry, 0.05);
    expect(trot.moved).toBe(true);
    expect(trot.state.facing).toBe('east');

    // At heel he stays put; with the player more than 10 units away he looks at her.
    const resting = new ScoutCompanion(spawn, geometry);
    const still = resting.step(spawn, geometry, 0.05);
    expect(still.moved).toBe(false);
    expect(still.mode).toBe('idle');
    expect(still.state.position).toEqual({ x: spawn.x - 28, y: spawn.y + 18 });
    expect(still.state.facing).toBe('east');
  });
});

describe('character motion', () => {
  it('stops and stays neutral with reduced motion', () => {
    expect(stepCowgirlMotion({ walk: 1, idle: 2 }, 0.1, true, true)).toEqual({ clock: { walk: 1, idle: 2 }, pose: NEUTRAL_POSE });
    expect(stepScoutMotion(3, 0.1, false, true)).toEqual({ clock: 3, pose: NEUTRAL_POSE });
  });

  it('bobs and sways while walking, breathes at rest, within small bounds', () => {
    let clock = { walk: 0, idle: 0 };
    for (let i = 0; i < 200; i++) {
      const walking = stepCowgirlMotion(clock, 1 / 60, i % 2 === 0, false);
      clock = walking.clock;
      expect(walking.pose.offsetY).toBeLessThanOrEqual(0);
      expect(walking.pose.offsetY).toBeGreaterThanOrEqual(-2.2);
      expect(Math.abs(walking.pose.rotation)).toBeLessThanOrEqual(0.032);
      expect(Math.abs(walking.pose.scaleY - 1)).toBeLessThanOrEqual(0.018);
    }
    const t = 0.5;
    expect(stepScoutMotion(0, t, false, false).pose.scaleY).toBeCloseTo(1 + Math.sin(t * 2.5) * 0.024, 12);
  });
});

describe('camera rules', () => {
  it('fits the whole map in Overview, never below 0.45 nor above 1', () => {
    expect(overviewZoom(1280, 720, 1280, 960)).toBeCloseTo((720 - 92) / 960, 12);
    expect(overviewZoom(360, 800, 1280, 960)).toBe(0.45);
    expect(overviewZoom(4000, 4000, 1280, 960)).toBe(1);
  });

  it('biases the ranch follow offset toward a nearby landmark, clamped', () => {
    expect(ranchFollowOffset({ x: 0, y: 0 }, null)).toEqual({ x: 0, y: RANCH_BASE_FOLLOW_OFFSET_Y });
    expect(ranchFollowOffset({ x: 100, y: 0 }, { x: 0, y: 0 })).toEqual({ x: 25, y: RANCH_BASE_FOLLOW_OFFSET_Y });
    expect(ranchFollowOffset({ x: 1000, y: -1000 }, { x: 0, y: 0 })).toEqual({ x: 48, y: RANCH_BASE_FOLLOW_OFFSET_Y - 36 });
  });

  it('reports Overview, ranch Inspection or Exploration', () => {
    const overview = { ...DEFAULT_SETTINGS, cameraView: 'overview' as const };
    expect(cameraModeFor(worldMapFor('ranch').camera, overview, true)).toBe('overview');
    expect(cameraModeFor(worldMapFor('observatory').camera, overview, false)).toBe('exploration');
    expect(cameraModeFor(worldMapFor('ranch').camera, DEFAULT_SETTINGS, true)).toBe('inspection');
    expect(cameraModeFor(worldMapFor('canyon').camera, DEFAULT_SETTINGS, true)).toBe('exploration');
  });
});

describe('interaction rules', () => {
  it('selects an interactable within the pointer radius only', () => {
    const obj = { id: 'a', x: 100, y: 100 } as MapInteractable;
    expect(pointerSelection({ x: 100 + POINTER_SELECT_RADIUS, y: 100 }, [obj])).toBe(obj);
    expect(pointerSelection({ x: 100 + POINTER_SELECT_RADIUS + 0.5, y: 100 }, [obj])).toBeUndefined();
  });
});

describe('facing', () => {
  it('ignores steps under 0.15 units', () => {
    expect(facingFromDelta(0.1, 0, 'north')).toBe('north');
    expect(facingFromDelta(0.2, 0, 'north')).toBe('east');
  });
});
