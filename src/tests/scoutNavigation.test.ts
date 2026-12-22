import { describe, expect, it } from 'vitest';
import { LOCATION_IDS, type Position } from '../domain/index.ts';
import { worldMapFor } from '../content/index.ts';
import {
  PLAYER_FOOTPRINT,
  createNavigationService,
  isPositionClear,
  isSegmentClear,
  resolveMovement,
  resolveWorldGeometry,
  type NavigationService,
  type ResolvedCollider,
  type WorldGeometry,
} from '../world/index.ts';
import { ScoutFollower, DEFAULT_SCOUT_OPTIONS, type ScoutMode, type ScoutStep } from '../game/companion/scoutFollower.ts';
import { PLAYER_SPEED } from '../game/movement/playerMovement.ts';

/** GUG-011: Scout follows around obstacles and recovers safely when separated. */

const DT = 1 / 60;
const FP = PLAYER_FOOTPRINT;
const dist = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);

let rev = 0;
function arena(colliders: Omit<ResolvedCollider, 'objectId' | 'shapeId'>[]): WorldGeometry {
  return {
    mapId: 'test-arena',
    bounds: { x: 0, y: 0, width: 800, height: 600 },
    colliders: colliders.map((c, i) => ({ objectId: `wall-${i}`, shapeId: 'body', ...c })),
    revision: `arena-${++rev}`,
  };
}
/** A wall from the top down to y=520, with a gap below it. */
const WALL = { x: 400, y: 0, width: 20, height: 520 };
const WALLED = arena([WALL]);
/** The same wall with the gap closed (a gate shut). */
const SEALED = arena([WALL, { x: 400, y: 520, width: 20, height: 80 }]);

interface Run {
  steps: ScoutStep[];
  modes: Set<ScoutMode>;
}

/** Runs the follower for `seconds`, moving the player with `walk` (or not at all). */
function run(
  scout: ScoutFollower,
  geometry: WorldGeometry,
  seconds: number,
  player: { pos: Position },
  walk?: (t: number) => Position,
): Run {
  const steps: ScoutStep[] = [];
  const modes = new Set<ScoutMode>();
  for (let t = 0; t < seconds; t += DT) {
    if (walk) player.pos = walk(t);
    scout.recordPlayer(player.pos);
    const s = scout.step(player.pos, geometry, DT);
    expect(isPositionClear(geometry, s.position, FP), `inside a collider at t=${t.toFixed(2)}`).toBe(true);
    steps.push(s);
    modes.add(s.mode);
  }
  return { steps, modes };
}

/** Walks the player along waypoints at her real speed, sliding like manual movement. */
function walker(geometry: WorldGeometry, start: Position, waypoints: Position[]): (t: number) => Position {
  let pos = { ...start };
  let i = 0;
  return () => {
    const target = waypoints[i];
    if (!target) return pos;
    const d = dist(pos, target);
    const s = Math.min(d, PLAYER_SPEED * DT);
    if (d > 0) pos = resolveMovement(geometry, pos, ((target.x - pos.x) / d) * s, ((target.y - pos.y) / d) * s, FP);
    if (dist(pos, target) < 1) i++;
    return pos;
  };
}

const recoveries = (r: Run) => r.steps.filter((s) => s.recovered).map((s) => s.recovered);
const atHeel = (scout: ScoutFollower, player: Position) => dist(scout.position, scout.heelOf(player)) < DEFAULT_SCOUT_OPTIONS.arriveRadius;

describe('GUG-011 following around obstacles', () => {
  it('routes around a wall when there is no trail to follow', () => {
    const player = { pos: { x: 600, y: 100 } };
    const scout = new ScoutFollower({ x: 200, y: 100 });
    expect(isSegmentClear(WALLED, scout.position, scout.heelOf(player.pos), FP)).toBe(false);
    const r = run(scout, WALLED, 8, player);
    expect(r.modes.has('route')).toBe(true);
    expect(recoveries(r)).toEqual([]);
    expect(atHeel(scout, player.pos)).toBe(true);
  });

  it('retraces the player’s footsteps around the wall', () => {
    const start = { x: 230, y: 100 };
    const player = { pos: start };
    const scout = new ScoutFollower({ x: 202, y: 118 });
    const walk = walker(WALLED, start, [{ x: 300, y: 560 }, { x: 520, y: 560 }, { x: 600, y: 100 }]);
    // He lingers 4 s (sniffing) while she walks on, so she is round the wall before he sets off.
    let t = 0;
    for (; t < 4; t += DT) {
      player.pos = walk(t);
      scout.recordPlayer(player.pos);
    }
    expect(isSegmentClear(WALLED, scout.position, scout.heelOf(player.pos), FP)).toBe(false);
    const r = run(scout, WALLED, 10, player, (u) => walk(t + u));
    expect(r.modes.has('trail')).toBe(true);
    expect(r.modes.has('route')).toBe(false);
    expect(recoveries(r)).toEqual([]);
    expect(atHeel(scout, player.pos)).toBe(true);
  });

  it('never strays from the trail through the wall', () => {
    const start = { x: 230, y: 100 };
    const player = { pos: start };
    const scout = new ScoutFollower({ x: 202, y: 118 });
    const walk = walker(WALLED, start, [{ x: 300, y: 560 }, { x: 520, y: 560 }, { x: 600, y: 100 }]);
    let prev = scout.position;
    for (let t = 0; t < 10; t += DT) {
      player.pos = walk(t);
      scout.recordPlayer(player.pos);
      const s = scout.step(player.pos, WALLED, DT);
      // Every frame's movement is itself a clear segment: no step crosses the wall.
      expect(isSegmentClear(WALLED, prev, s.position, FP)).toBe(true);
      prev = s.position;
    }
  });

  it('goes around a building on the real ranch', () => {
    const geometry = resolveWorldGeometry(worldMapFor('ranch'));
    // The largest collider with clear ground directly above and below it.
    const building = [...geometry.colliders]
      .sort((a, b) => b.width * b.height - a.width * a.height)
      .find((c) => {
        const above = { x: c.x + c.width / 2, y: c.y - 30 };
        const below = { x: c.x + c.width / 2, y: c.y + c.height + 30 };
        return isPositionClear(geometry, above, FP) && isPositionClear(geometry, below, FP) && !isSegmentClear(geometry, above, below, FP);
      });
    expect(building, 'a building to walk around').toBeDefined();
    const b = building!;
    const player = { pos: { x: b.x + b.width / 2, y: b.y - 30 } };
    const scout = new ScoutFollower({ x: b.x + b.width / 2, y: b.y + b.height + 30 });
    const r = run(scout, geometry, 12, player);
    expect(recoveries(r)).toEqual([]);
    expect(dist(scout.position, player.pos)).toBeLessThan(48);
  });
});

describe('GUG-011 recovering safely when separated', () => {
  it('recovers to the player’s side when a gate shuts between them', () => {
    const player = { pos: { x: 600, y: 300 } };
    const scout = new ScoutFollower({ x: 200, y: 300 });
    const r = run(scout, SEALED, 3, player);
    expect(recoveries(r)).toEqual(['stalled']);
    const when = r.steps.findIndex((s) => s.recovered) * DT;
    expect(when).toBeGreaterThanOrEqual(DEFAULT_SCOUT_OPTIONS.stallSeconds - DT);
    expect(when).toBeLessThan(DEFAULT_SCOUT_OPTIONS.stallSeconds + 0.1);
    expect(scout.position.x).toBeGreaterThan(420);
    expect(isSegmentClear(SEALED, player.pos, scout.position, FP)).toBe(true);
  });

  it('recovers at once when a collider becomes solid where he stands', () => {
    const player = { pos: { x: 600, y: 300 } };
    const scout = new ScoutFollower({ x: 572, y: 318 });
    const crate = arena([{ x: 540, y: 300, width: 40, height: 40 }]);
    const s = scout.step(player.pos, crate, DT);
    expect(s.recovered).toBe('inside-collider');
    expect(isPositionClear(crate, s.position, FP)).toBe(true);
    expect(isSegmentClear(crate, player.pos, s.position, FP)).toBe(true);
  });

  it('recovers at once when far away', () => {
    const scout = new ScoutFollower({ x: 40, y: 40 });
    const s = scout.step({ x: 700, y: 500 }, arena([]), DT);
    expect(s.recovered).toBe('separated');
    expect(s.position).toEqual({ x: 672, y: 518 });
  });

  it('is never placed across a wall, even when the heel spot over there is clear', () => {
    const player = { x: 432, y: 300 }; // pressed against the wall's right face
    const scout = new ScoutFollower({ x: 0, y: 0 });
    const spot = scout.placeNear(player, WALLED);
    expect(spot.x).toBeGreaterThan(420);
    expect(isPositionClear(WALLED, spot, FP)).toBe(true);
    expect(isSegmentClear(WALLED, player, spot, FP)).toBe(true);
  });

  it('falls back to the player’s own spot in a space too small for anything else', () => {
    // A box exactly one footprint wide around the player.
    const closet = arena([
      { x: 0, y: 0, width: 800, height: 289 },
      { x: 0, y: 311, width: 800, height: 289 },
      { x: 0, y: 289, width: 389, height: 22 },
      { x: 412, y: 289, width: 388, height: 22 },
    ]);
    const player = { x: 400.5, y: 300 };
    expect(isPositionClear(closet, player, FP)).toBe(true);
    expect(new ScoutFollower({ x: 0, y: 0 }).placeNear(player, closet)).toEqual(player);
  });

  it('throttles route requests while he has nowhere to go', () => {
    const inner = createNavigationService(FP);
    let calls = 0;
    const counting: NavigationService = { ...inner, findPath: (g, r) => (calls++, inner.findPath(g, r)) };
    const scout = new ScoutFollower({ x: 200, y: 300 }, counting);
    run(scout, SEALED, 1.9, { pos: { x: 600, y: 300 } });
    expect(calls).toBeGreaterThan(0);
    expect(calls).toBeLessThanOrEqual(Math.ceil(1.9 / DEFAULT_SCOUT_OPTIONS.routeInterval));
  });

  it('keeps a bounded trail and forgets it after the player is moved', () => {
    const scout = new ScoutFollower({ x: 10, y: 10 });
    for (let i = 0; i < 300; i++) scout.recordPlayer({ x: 20 + i * 2, y: 20 + (i % 2) * 30 });
    expect(scout.trail.length).toBe(DEFAULT_SCOUT_OPTIONS.maxCrumbs);
    scout.placeNear({ x: 600, y: 300 }, arena([]));
    expect(scout.trail).toEqual([{ x: 600, y: 300 }]);
  });
});

describe('GUG-011 on every shipped map', () => {
  it.each(LOCATION_IDS)('%s: a long wandering walk never puts Scout in scenery and he keeps up', (id) => {
    const map = worldMapFor(id);
    const geometry = resolveWorldGeometry(map);
    const spawn = map.spawns.find((s) => s.purpose === 'default')!.position;
    let seed = 4242;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let p = { ...spawn };
    let heading = 0;
    const scout = new ScoutFollower(spawn);
    scout.placeNear(spawn, geometry);
    let recovered = 0;
    let farFrames = 0;
    const FRAMES = 3600;
    for (let i = 0; i < FRAMES; i++) {
      if (i % 45 === 0) heading = rnd() * Math.PI * 2;
      const moving = i % 300 < 240; // pauses let him catch up
      if (moving) p = resolveMovement(geometry, p, Math.cos(heading) * PLAYER_SPEED * DT, Math.sin(heading) * PLAYER_SPEED * DT, FP);
      scout.recordPlayer(p);
      const s = scout.step(p, geometry, DT);
      expect(isPositionClear(geometry, s.position, FP)).toBe(true);
      expect(dist(s.position, p)).toBeLessThanOrEqual(DEFAULT_SCOUT_OPTIONS.separationDistance);
      if (s.recovered) recovered++;
      if (dist(s.position, p) > 200) farFrames++;
    }
    // He keeps up by walking: recoveries are rare and he is seldom far behind.
    expect(recovered).toBeLessThanOrEqual(3);
    expect(farFrames / FRAMES).toBeLessThan(0.05);
  });
});
