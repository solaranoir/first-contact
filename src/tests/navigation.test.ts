import { describe, expect, it } from 'vitest';
import { WORLD_MAPS, worldMapFor } from '../content/index.ts';
import {
  NavigationController,
  PLAYER_FOOTPRINT,
  buildNavigationGrid,
  createNavigationService,
  isPositionClear,
  isSegmentClear,
  resolveInteractables,
  resolveMovement,
  resolveWorldGeometry,
  type NavigationIntent,
  type NavigationPoint,
  type NavigationResult,
  type ResolvedCollider,
  type WorldGeometry,
} from '../world/index.ts';

// ---------- fixtures ----------

let revisionCounter = 0;
function geometry(width: number, height: number, rects: [number, number, number, number][]): WorldGeometry {
  const colliders: ResolvedCollider[] = rects.map(([x, y, w, h], i) => ({
    objectId: `o${i}`,
    shapeId: `s${i}`,
    x,
    y,
    width: w,
    height: h,
  }));
  return { mapId: 'ranch', bounds: { x: 0, y: 0, width, height }, colliders, revision: `fixture:${revisionCounter++}` };
}

const nav = () => createNavigationService(PLAYER_FOOTPRINT);

function success(result: NavigationResult) {
  if (result.status !== 'success') throw new Error(`expected success, got ${result.reason}`);
  return result;
}

/** Every leg of the route (from the origin) passes the authoritative swept-footprint test. */
function expectRouteClear(geo: WorldGeometry, origin: NavigationPoint, waypoints: readonly NavigationPoint[]) {
  let prev = origin;
  for (const p of waypoints) {
    expect(isSegmentClear(geo, prev, p, PLAYER_FOOTPRINT), `leg ${JSON.stringify(prev)} -> ${JSON.stringify(p)}`).toBe(true);
    prev = p;
  }
}

/** Drives a controller to completion with the real collision-checked movement. */
function drive(
  geo: WorldGeometry,
  controller: NavigationController,
  origin: NavigationPoint,
  replan: (from: NavigationPoint, intent: NavigationIntent) => NavigationResult = () => ({ status: 'failure', reason: 'unreachable' }),
  maxFrames = 2000,
) {
  let pos = origin;
  const events = [];
  const move = (from: NavigationPoint, dx: number, dy: number) => resolveMovement(geo, from, dx, dy, PLAYER_FOOTPRINT);
  for (let f = 0; f < maxFrames && controller.active; f++) {
    const step = controller.step(pos, 190 / 60, 1000 / 60, move, replan);
    pos = step.position;
    expect(isPositionClear(geo, pos, PLAYER_FOOTPRINT)).toBe(true);
    events.push(...step.events);
  }
  return { pos, events };
}

const GROUND: NavigationIntent = { kind: 'ground', guided: false };

// ---------- pathfinding ----------

describe('GUG-001 pathfinding', () => {
  it('takes a direct route across open terrain', () => {
    const geo = geometry(400, 300, []);
    const r = success(nav().findPath(geo, { origin: { x: 40, y: 40 }, destination: { x: 300, y: 200 }, allowNearbyDestination: false }));
    expect(r.waypoints).toEqual([{ x: 300, y: 200 }]);
    expect(r.cost).toBeCloseTo(Math.hypot(260, 160));
  });

  it('returns an empty route when the origin is already at the destination', () => {
    const geo = geometry(400, 300, []);
    const r = success(nav().findPath(geo, { origin: { x: 40, y: 40 }, destination: { x: 40.2, y: 40 }, allowNearbyDestination: false }));
    expect(r.waypoints).toEqual([]);
  });

  it('routes around a rectangular obstacle', () => {
    const geo = geometry(400, 300, [[150, 40, 100, 220]]);
    const origin = { x: 60, y: 150 };
    const r = success(nav().findPath(geo, { origin, destination: { x: 340, y: 150 }, allowNearbyDestination: false }));
    expect(r.waypoints.length).toBeGreaterThan(1);
    expect(r.waypoints.at(-1)).toEqual({ x: 340, y: 150 });
    expectRouteClear(geo, origin, r.waypoints);
  });

  it('routes around multiple obstacles', () => {
    const geo = geometry(600, 300, [
      [120, 0, 40, 220],
      [260, 80, 40, 220],
      [400, 0, 40, 220],
    ]);
    const origin = { x: 40, y: 40 };
    const r = success(nav().findPath(geo, { origin, destination: { x: 560, y: 40 }, allowNearbyDestination: false }));
    expectRouteClear(geo, origin, r.waypoints);
    expect(r.cost).toBeGreaterThan(520);
  });

  it('routes through a passage wide enough for the footprint', () => {
    // Wall at x 180-220 with a 24px gap (footprint is 20 tall): y 138-162.
    const geo = geometry(400, 300, [
      [180, 0, 40, 138],
      [180, 162, 40, 138],
    ]);
    const origin = { x: 60, y: 60 };
    const r = success(nav().findPath(geo, { origin, destination: { x: 340, y: 240 }, allowNearbyDestination: false }));
    expectRouteClear(geo, origin, r.waypoints);
  });

  it('rejects a passage narrower than the footprint', () => {
    // 18px gap: smaller than the 20px footprint height.
    const geo = geometry(400, 300, [
      [180, 0, 40, 141],
      [180, 159, 40, 141],
    ]);
    const r = nav().findPath(geo, { origin: { x: 60, y: 60 }, destination: { x: 340, y: 240 }, allowNearbyDestination: false });
    expect(r).toEqual({ status: 'failure', reason: 'unreachable' });
  });

  it('never cuts a blocked corner diagonally', () => {
    // Two blocks touching only at a corner: the diagonal gap between them is not traversable.
    const geo = geometry(200, 200, [
      [0, 0, 100, 100],
      [100, 100, 100, 100],
    ]);
    const grid = nav().gridFor(geo);
    const a = grid.component[Math.floor(150 / 8) + Math.floor(50 / 8) * grid.cols];
    const b = grid.component[Math.floor(50 / 8) + Math.floor(150 / 8) * grid.cols];
    expect(a).not.toBe(b);
    const r = nav().findPath(geo, { origin: { x: 150, y: 50 }, destination: { x: 50, y: 150 }, allowNearbyDestination: false });
    expect(r).toEqual({ status: 'failure', reason: 'unreachable' });
  });

  it('marks a cell walkable exactly when manual movement could stand on its centre', () => {
    const geo = resolveWorldGeometry(worldMapFor('observatory'));
    for (const cellSize of [8, 12]) {
      const grid = buildNavigationGrid(geo, PLAYER_FOOTPRINT, cellSize);
      for (let i = 0; i < grid.walkable.length; i++) {
        const c = i % grid.cols;
        const centre = { x: c * cellSize + cellSize / 2, y: ((i - c) / grid.cols) * cellSize + cellSize / 2 };
        expect(grid.walkable[i] === 1).toBe(isPositionClear(geo, centre, PLAYER_FOOTPRINT));
      }
    }
  });

  it('moves a destination inside a collider to the nearest reachable clear point', () => {
    const geo = geometry(400, 300, [[150, 100, 100, 100]]);
    const origin = { x: 40, y: 150 };
    const r = success(nav().findPath(geo, { origin, destination: { x: 160, y: 150 }, allowNearbyDestination: true }));
    expect(isPositionClear(geo, r.destination, PLAYER_FOOTPRINT)).toBe(true);
    expect(Math.hypot(r.destination.x - 160, r.destination.y - 150)).toBeLessThanOrEqual(64);
    expect(r.destination.x).toBeLessThan(150); // the near side, not across the block
    expectRouteClear(geo, origin, r.waypoints);
  });

  it('rejects a blocked destination when nearby resolution is off or nothing clear is close', () => {
    const geo = geometry(600, 600, [[100, 100, 400, 400]]);
    expect(nav().findPath(geo, { origin: { x: 40, y: 40 }, destination: { x: 300, y: 300 }, allowNearbyDestination: false })).toEqual({
      status: 'failure',
      reason: 'blocked-destination',
    });
    expect(nav().findPath(geo, { origin: { x: 40, y: 40 }, destination: { x: 300, y: 300 }, allowNearbyDestination: true })).toEqual({
      status: 'failure',
      reason: 'blocked-destination',
    });
  });

  it('rejects a destination outside the map', () => {
    const geo = geometry(400, 300, []);
    expect(nav().findPath(geo, { origin: { x: 40, y: 40 }, destination: { x: 500, y: 40 }, allowNearbyDestination: true })).toEqual({
      status: 'failure',
      reason: 'outside-map',
    });
  });

  it('reports a clear but disconnected destination as unreachable (never relocated across a wall)', () => {
    const geo = geometry(400, 300, [[180, 0, 40, 300]]);
    expect(nav().findPath(geo, { origin: { x: 60, y: 150 }, destination: { x: 340, y: 150 }, allowNearbyDestination: true })).toEqual({
      status: 'failure',
      reason: 'unreachable',
    });
  });

  it('rejects an invalid starting position without searching', () => {
    const geo = geometry(400, 300, [[100, 100, 100, 100]]);
    expect(nav().findPath(geo, { origin: { x: 150, y: 150 }, destination: { x: 40, y: 40 }, allowNearbyDestination: true })).toEqual({
      status: 'failure',
      reason: 'invalid-origin',
    });
  });

  it('is deterministic where equivalent routes exist', () => {
    // Symmetric obstacle: going over or under costs the same.
    const geo = geometry(400, 300, [[180, 100, 40, 100]]);
    const req = { origin: { x: 100, y: 150 }, destination: { x: 300, y: 150 }, allowNearbyDestination: false };
    const first = success(nav().findPath(geo, req));
    for (let i = 0; i < 5; i++) expect(success(nav().findPath(geo, req)).waypoints).toEqual(first.waypoints);
  });

  it('simplifies waypoints without introducing collisions', () => {
    const geo = geometry(400, 300, [[150, 40, 100, 220]]);
    const origin = { x: 60, y: 150 };
    const r = success(nav().findPath(geo, { origin, destination: { x: 340, y: 150 }, allowNearbyDestination: false }));
    // An 8px grid path is ~40 cells; around one block a simplified route needs only a few corners.
    expect(r.waypoints.length).toBeLessThanOrEqual(4);
    expectRouteClear(geo, origin, r.waypoints);
  });

  it('terminates a bounded search', () => {
    const geo = geometry(400, 300, [[150, 40, 100, 220]]);
    const tight = createNavigationService(PLAYER_FOOTPRINT, { maxExpansions: 5 });
    expect(tight.findPath(geo, { origin: { x: 60, y: 150 }, destination: { x: 340, y: 150 }, allowNearbyDestination: false })).toEqual({
      status: 'failure',
      reason: 'search-limit',
    });
  });

  it('caches the grid per geometry revision', () => {
    const service = nav();
    const geo = geometry(400, 300, []);
    expect(service.gridFor(geo)).toBe(service.gridFor(geo));
    const changed = { ...geo, revision: `${geo.revision}-b` };
    expect(service.gridFor(changed)).not.toBe(service.gridFor(geo));
  });
});

describe('GUG-001 interaction anchors', () => {
  it('selects the cheapest reachable anchor, not the geometrically closest one', () => {
    // Anchor A is 30px away but behind a wall; anchor B is further but reachable.
    const geo = geometry(400, 300, [[100, 0, 20, 300]]);
    const origin = { x: 60, y: 150 };
    const r = success(nav().findInteractionPath(geo, origin, [{ x: 150, y: 150 }, { x: 60, y: 260 }]));
    expect(r.anchorIndex).toBe(1);
  });

  it('skips blocked anchors', () => {
    const geo = geometry(400, 300, [[200, 100, 100, 100]]);
    const r = success(nav().findInteractionPath(geo, { x: 40, y: 40 }, [{ x: 250, y: 150 }, { x: 180, y: 150 }]));
    expect(r.anchorIndex).toBe(1);
  });

  it('rejects the request when every anchor is unreachable', () => {
    const geo = geometry(400, 300, [[180, 0, 40, 300]]);
    expect(nav().findInteractionPath(geo, { x: 60, y: 150 }, [{ x: 300, y: 100 }, { x: 300, y: 200 }])).toEqual({
      status: 'failure',
      reason: 'unreachable',
    });
  });

  it('reports an interaction with no usable anchor as unavailable', () => {
    const geo = geometry(400, 300, [[200, 100, 100, 100]]);
    expect(nav().findInteractionPath(geo, { x: 40, y: 40 }, [{ x: 250, y: 150 }])).toEqual({
      status: 'failure',
      reason: 'interaction-unavailable',
    });
  });
});

// ---------- route execution ----------

describe('GUG-001 navigation controller', () => {
  it('follows a route around an obstacle to arrival and returns to a resting state', () => {
    const geo = geometry(400, 300, [[150, 40, 100, 220]]);
    const origin = { x: 60, y: 150 };
    const controller = new NavigationController();
    controller.start(nav().findPath(geo, { origin, destination: { x: 340, y: 150 }, allowNearbyDestination: false }), GROUND);
    expect(controller.phase).toBe('following');
    const { pos, events } = drive(geo, controller, origin);
    expect(controller.phase).toBe('arrived');
    expect(pos.x).toBeCloseTo(340, 1);
    expect(pos.y).toBeCloseTo(150, 1);
    expect(events.map((e) => e.type)).toEqual(['arrived']);
  });

  it('finishes exactly on the destination whatever the frame timing (WebKit regression, GUG-005)', () => {
    const geo = geometry(400, 300, [[150, 40, 100, 220]]);
    const move = (from: NavigationPoint, dx: number, dy: number) => resolveMovement(geo, from, dx, dy, PLAYER_FOOTPRINT);
    const noReplan = (): NavigationResult => ({ status: 'failure', reason: 'unreachable' });
    // Irregular frame lengths, as a real browser produces, leave sub-pixel drift near the end.
    const frameMs = [16.6, 17.3, 15.9, 33.4, 16.1, 8.3, 16.7, 50];
    for (const destination of [{ x: 340, y: 150 }, { x: 60, y: 30 }, { x: 352, y: 274 }]) {
      const origin = { x: 60, y: 150 };
      const controller = new NavigationController();
      controller.start(nav().findPath(geo, { origin, destination, allowNearbyDestination: false }), GROUND);
      let pos: NavigationPoint = origin;
      for (let f = 0; f < 5000 && controller.active; f++) {
        const dt = frameMs[f % frameMs.length]!;
        pos = controller.step(pos, (190 * dt) / 1000, dt, move, noReplan).position;
      }
      expect(controller.phase).toBe('arrived');
      expect(pos).toEqual(destination);
      expect(isPositionClear(geo, pos, PLAYER_FOOTPRINT)).toBe(true);
    }
  });

  it('replaces an active route with a new destination', () => {
    const geo = geometry(400, 300, []);
    const controller = new NavigationController();
    const service = nav();
    controller.start(service.findPath(geo, { origin: { x: 40, y: 40 }, destination: { x: 360, y: 40 }, allowNearbyDestination: false }), GROUND);
    const events = controller.start(
      service.findPath(geo, { origin: { x: 40, y: 40 }, destination: { x: 40, y: 260 }, allowNearbyDestination: false }),
      GROUND,
    );
    expect(events).toEqual([{ type: 'cancelled', intent: GROUND, reason: 'replaced' }]);
    expect(controller.destination).toEqual({ x: 40, y: 260 });
  });

  it('cancels through manual input or an explicit control', () => {
    const geo = geometry(400, 300, []);
    const controller = new NavigationController();
    const guided: NavigationIntent = { kind: 'interaction', interactionId: 'x', guided: true };
    controller.start(nav().findPath(geo, { origin: { x: 40, y: 40 }, destination: { x: 360, y: 40 }, allowNearbyDestination: false }), guided);
    expect(controller.cancel('manual-input')).toEqual([{ type: 'cancelled', intent: guided, reason: 'manual-input' }]);
    expect(controller.active).toBe(false);
    expect(controller.cancel('explicit')).toEqual([]); // nothing left to cancel
  });

  it('never starts moving on a failed plan', () => {
    const controller = new NavigationController();
    const events = controller.start({ status: 'failure', reason: 'unreachable' }, GROUND);
    expect(controller.phase).toBe('failed');
    expect(controller.active).toBe(false);
    expect(events).toEqual([{ type: 'failed', intent: GROUND, reason: 'unreachable' }]);
  });

  it('detects a stall, re-plans a bounded number of times, then fails safely', () => {
    // The planned route runs straight through a block that "appeared" after planning.
    const geo = geometry(400, 300, [[180, 100, 40, 100]]);
    const controller = new NavigationController({ maxReplans: 2 });
    controller.start({ status: 'success', waypoints: [{ x: 340, y: 150 }], destination: { x: 340, y: 150 }, cost: 280 }, GROUND);
    let replans = 0;
    const blockedReplan = (): NavigationResult => {
      replans++;
      return { status: 'success', waypoints: [{ x: 340, y: 150 }], destination: { x: 340, y: 150 }, cost: 1 };
    };
    const { events } = drive(geo, controller, { x: 100, y: 150 }, blockedReplan);
    expect(replans).toBe(2);
    expect(controller.phase).toBe('failed');
    expect(events.filter((e) => e.type === 'replanned')).toHaveLength(2);
    expect(events.at(-1)).toEqual({ type: 'failed', intent: GROUND, reason: 'stalled' });
  });

  it('recovers from a stall when re-planning finds a route', () => {
    const geo = geometry(400, 300, [[180, 100, 40, 100]]);
    const service = nav();
    const controller = new NavigationController();
    controller.start({ status: 'success', waypoints: [{ x: 340, y: 150 }], destination: { x: 340, y: 150 }, cost: 280 }, GROUND);
    const replan = (from: NavigationPoint) =>
      service.findPath(geo, { origin: from, destination: { x: 340, y: 150 }, allowNearbyDestination: false });
    const { pos, events } = drive(geo, controller, { x: 100, y: 150 }, replan);
    expect(controller.phase).toBe('arrived');
    expect(pos).toEqual({ x: 340, y: 150 });
    expect(events.some((e) => e.type === 'replanned')).toBe(true);
  });

  it('starts idle and holds no route after reset (routes are never persisted)', () => {
    const controller = new NavigationController();
    expect(controller.phase).toBe('idle');
    controller.start({ status: 'success', waypoints: [{ x: 1, y: 1 }], destination: { x: 1, y: 1 }, cost: 1 }, GROUND);
    controller.reset();
    expect(controller.phase).toBe('idle');
    expect(controller.remaining).toEqual([]);
  });
});

// ---------- shipped maps ----------

describe('GUG-001 navigation on the First Contact maps', () => {
  for (const [mapId, map] of Object.entries(WORLD_MAPS)) {
    it(`${mapId}: every interaction is reachable on foot from the default spawn`, () => {
      const geo = resolveWorldGeometry(map);
      const spawn = map.spawns.find((s) => s.purpose === 'default')!.position;
      const service = nav();
      for (const it of resolveInteractables(map)) {
        const r = service.findInteractionPath(geo, spawn, it.anchors);
        expect(r.status, `${it.id}: ${r.status === 'failure' ? r.reason : ''}`).toBe('success');
        if (r.status === 'success') expectRouteClear(geo, spawn, r.waypoints);
      }
    });
  }

  it('ranch: walks around the cabin from the yard to the strip behind it', () => {
    const geo = resolveWorldGeometry(worldMapFor('ranch'));
    const origin = { x: 608, y: 544 };
    const destination = { x: 608, y: 100 };
    expect(isSegmentClear(geo, origin, destination, PLAYER_FOOTPRINT)).toBe(false);
    const r = success(nav().findPath(geo, { origin, destination, allowNearbyDestination: true }));
    expectRouteClear(geo, origin, r.waypoints);
    const controller = new NavigationController();
    controller.start(r, GROUND);
    const { pos } = drive(geo, controller, origin);
    expect(pos).toEqual(destination);
  });

  it('records typical path calculation time on the largest map (canyon)', () => {
    const geo = resolveWorldGeometry(worldMapFor('canyon'));
    const service = nav();
    const t0 = performance.now();
    service.gridFor(geo);
    const buildMs = performance.now() - t0;
    // Corner to corner around the mesas: a long, representative request.
    const req = { origin: { x: 192, y: 512 }, destination: { x: 1328, y: 224 }, allowNearbyDestination: false };
    const runs = 50;
    const t1 = performance.now();
    for (let i = 0; i < runs; i++) success(service.findPath(geo, req));
    const perPathMs = (performance.now() - t1) / runs;
    console.info(`[GUG-001 perf] canyon grid build ${buildMs.toFixed(2)} ms; path ${perPathMs.toFixed(3)} ms avg over ${runs}`);
    expect(perPathMs).toBeLessThan(16);
  });
});
