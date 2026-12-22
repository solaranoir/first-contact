import { describe, expect, it } from 'vitest';
import {
  locationGeometry,
  clampPositionToLocation,
  createGameStore,
  createInitialState,
  type GameState,
  type Location,
  missionStep,
} from '../domain/index.ts';
import { WORLD_MAPS, worldMapFor } from '../content/maps/index.ts';
import {
  PLAYER_FOOTPRINT,
  WorldMapDefinitionSchema,
  isPositionClear,
  isWithinBounds,
  resolveWorldGeometry,
  selectRecoverySpawn,
  validateRestoredPosition,
  type WorldMapInput,
  type WorldObjectInput,
} from '../world/index.ts';
import {
  SAVE_BACKUP_KEY,
  SAVE_PRIMARY_KEY,
  createSaveRepository,
  type StorageLike,
  CURRENT_SAVE_VERSION,
} from '../persistence/saveRepository.ts';

function memoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

function envelope(state: GameState): string {
  return JSON.stringify({ version: CURRENT_SAVE_VERSION, savedAt: '2026-12-16T00:00:00.000Z', state });
}

const RANCH = worldMapFor('ranch');
const RANCH_SPAWN = locationGeometry('ranch').spawn;
const at = (location: Location, x: number, y: number): GameState => ({
  ...createInitialState(),
  location,
  position: { x, y },
});

/** A state the reducer can produce at `location` (survey for the canyon, relay for the observatory). */
function consistentAt(location: Location, x: number, y: number): GameState {
  const base = at(location, x, y);
  const survey: GameState = {
    ...base,
    quests: { 'last-broadcast': { stage: 'survey' } },
    radioIdentified: true,
    collectedSources: ['ranch-locker-kit', 'ranch-locker-fuse'],
    inventory: { 'repair-kit': 1, 'spare-fuse': 1 },
    discoveries: ['ranch-radio-log', 'signal-7113'],
  };
  if (location !== 'observatory') return survey;
  return {
    ...survey,
    quests: { 'last-broadcast': { stage: 'power' } },
    surveyPosts: ['survey-post-north', 'survey-post-ridge', 'survey-post-basin'],
    cableFound: true,
    badges: ['signal-wrangler'],
    discoveries: [...survey.discoveries, 'observatory-bearing', 'buried-conduit'],
  };
}

describe('GUG-002 validateRestoredPosition: footprint and bounds', () => {
  it('accepts a clear position unchanged', () => {
    expect(validateRestoredPosition(RANCH, null, { x: 640, y: 560 })).toEqual({
      status: 'valid',
      position: { x: 640, y: 560 },
    });
  });

  it('rounds to the whole pixel that will be used and validates that point', () => {
    const r = validateRestoredPosition(RANCH, null, { x: 640.4, y: 559.6 });
    expect(r).toEqual({ status: 'valid', position: { x: 640, y: 560 } });
  });

  it('recovers a position inside a building to the default spawn and names the collider', () => {
    // Ranch cabin collider spans x 448–768, y 128–288.
    const r = validateRestoredPosition(RANCH, null, { x: 608, y: 200 });
    expect(r.status).toBe('recovered');
    if (r.status !== 'recovered') return;
    expect(r.issue).toBe('blocked');
    expect(r.blockedBy).toEqual(['ranch-cabin/ranch-cabin']);
    expect(r.spawnId).toBe('default');
    expect(r.position).toEqual(RANCH_SPAWN);
    expect(r.original).toEqual({ x: 608, y: 200 });
  });

  it('checks the whole footprint, not only the centre point', () => {
    // Centre is 6 px below the cabin, but the 20 px tall footprint reaches 4 px into it.
    const r = validateRestoredPosition(RANCH, null, { x: 608, y: 294 });
    expect(r.status).toBe('recovered');
    if (r.status === 'recovered') expect(r.issue).toBe('blocked');
  });

  it('allows a footprint that only touches a collider edge (open rectangles)', () => {
    expect(validateRestoredPosition(RANCH, null, { x: 608, y: 298 }).status).toBe('valid');
  });

  it('recovers positions whose footprint crosses the map edge', () => {
    for (const p of [
      { x: -500, y: 99999 },
      { x: 5, y: 400 },
      { x: 640, y: locationGeometry('ranch').heightPx - 4 },
    ]) {
      const r = validateRestoredPosition(RANCH, null, p);
      expect(r.status).toBe('recovered');
      if (r.status === 'recovered') {
        expect(r.issue).toBe('outside-bounds');
        expect(r.position).toEqual(RANCH_SPAWN);
      }
    }
  });

  it('recovers non-finite coordinates and keeps the original for diagnostics', () => {
    const r = validateRestoredPosition(RANCH, null, { x: Number.NaN, y: Infinity });
    expect(r.status).toBe('recovered');
    if (r.status !== 'recovered') return;
    expect(r.issue).toBe('non-finite');
    expect(r.position).toEqual(RANCH_SPAWN);
    expect(Number.isNaN(r.original.x)).toBe(true);
  });
});

describe('GUG-002 recovery spawn selection', () => {
  const wall: WorldObjectInput = {
    id: 'wall',
    position: { x: 200, y: 200 },
    colliders: [{ id: 'body', kind: 'rectangle', offset: { x: -50, y: -60 }, width: 100, height: 60 }],
  };
  const gate: WorldObjectInput = {
    id: 'gate',
    position: { x: 340, y: 60 },
    colliders: [
      { id: 'bar', kind: 'rectangle', offset: { x: -30, y: -30 }, width: 60, height: 60, activeWhen: { key: 'cable-found', equals: false } },
    ],
  };
  const input: WorldMapInput = {
    id: 'ranch',
    name: 'Fixture Yard',
    regionLabel: 'Test',
    ambientDescription: 'Fixture',
    bounds: { width: 400, height: 300 },
    terrain: { palette: { ground: '#000000', groundAlt: '#000000', path: '#000000', cliff: '#000000', accent: '#000000' }, paths: [] },
    spawns: [
      { id: 'default', purpose: 'default', position: { x: 40, y: 40 } },
      { id: 'east', purpose: 'recovery', position: { x: 340, y: 250 } },
      { id: 'gatehouse', purpose: 'recovery', position: { x: 340, y: 40 } },
      { id: 'lookout', purpose: 'landmark', position: { x: 40, y: 250 } },
    ],
    objects: [wall, gate],
  };
  const def = WorldMapDefinitionSchema.parse(input);
  const locked: GameState = { ...createInitialState(), cableFound: false };
  const open: GameState = { ...locked, cableFound: true };

  it('prefers the clear recovery spawn nearest the saved position', () => {
    // Inside the wall (x 150–250, y 140–200); "east" is nearer than "gatehouse".
    const r = validateRestoredPosition(def, open, { x: 220, y: 180 });
    expect(r.status === 'recovered' && r.spawnId).toBe('east');
    // Nearer the gatehouse, which is clear while the gate is open.
    const r2 = validateRestoredPosition(def, open, { x: 240, y: 135 });
    expect(r2.status === 'recovered' && r2.spawnId).toBe('gatehouse');
  });

  it('skips a recovery spawn covered by a state-dependent collider', () => {
    // Saved inside the closed gate: the gatehouse spawn is nearest but is under the same bar.
    const r = validateRestoredPosition(def, locked, { x: 330, y: 50 });
    expect(r.status).toBe('recovered');
    if (r.status === 'recovered') {
      expect(r.blockedBy).toEqual(['gate/bar']);
      expect(r.spawnId).toBe('east');
    }
  });

  it('uses the saved state, so a position in an opened doorway stays valid', () => {
    expect(validateRestoredPosition(def, open, { x: 330, y: 50 }).status).toBe('valid');
  });

  it('falls back to the default spawn when the saved position is non-finite', () => {
    const geo = resolveWorldGeometry(def, open);
    // Without a reference point, recovery spawns keep authoring order.
    expect(selectRecoverySpawn(def, geo, null).id).toBe('east');
    const noRecovery = WorldMapDefinitionSchema.parse({ ...input, spawns: input.spawns.filter((s) => s.purpose !== 'recovery') });
    expect(selectRecoverySpawn(noRecovery, resolveWorldGeometry(noRecovery, open), null).id).toBe('default');
  });
});

describe('GUG-002 shipped maps', () => {
  const locations = Object.keys(WORLD_MAPS) as Location[];

  it('every default spawn is a valid restore position', () => {
    for (const id of locations) {
      const r = validateRestoredPosition(worldMapFor(id), createInitialState(), locationGeometry(id).spawn);
      expect(r, id).toEqual({ status: 'valid', position: locationGeometry(id).spawn });
    }
  });

  it('agrees with the movement geometry at every 8 px point', () => {
    for (const id of locations) {
      const map = worldMapFor(id);
      const geo = resolveWorldGeometry(map, createInitialState());
      for (let y = 0; y <= map.bounds.height; y += 8) {
        for (let x = 0; x <= map.bounds.width; x += 8) {
          const p = { x, y };
          const clear = isWithinBounds(geo, p, PLAYER_FOOTPRINT) && isPositionClear(geo, p, PLAYER_FOOTPRINT);
          expect(validateRestoredPosition(map, createInitialState(), p).status === 'valid', `${id} ${x},${y}`).toBe(clear);
        }
      }
    }
  });

  it('the domain clamp never moves a valid restored position (store hydrate is a no-op for it)', () => {
    for (const id of locations) {
      const map = worldMapFor(id);
      for (let y = 0; y <= map.bounds.height; y += 8) {
        for (let x = 0; x <= map.bounds.width; x += 8) {
          const r = validateRestoredPosition(map, createInitialState(), { x, y });
          if (r.status === 'valid') expect(clampPositionToLocation(id, r.position), `${id} ${x},${y}`).toEqual(r.position);
        }
      }
    }
  });
});

describe('GUG-002 save repository integration', () => {
  it('loads a valid saved position without a recovery notice', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_PRIMARY_KEY, envelope(consistentAt('canyon', 192, 512)));
    const res = createSaveRepository(storage).inspect();
    expect(res.status).toBe('ok');
    if (res.status !== 'ok') return;
    expect(res.envelope.state.position).toEqual({ x: 192, y: 512 });
    expect(res.positionRecovery).toBeUndefined();
    expect(res.stateRepair).toBeUndefined();
  });

  it('recovers a blocked primary save, keeps progress, and explains why', () => {
    const storage = memoryStorage();
    const saved: GameState = {
      ...at('ranch', 608, 200),
      quests: { 'last-broadcast': { stage: 'prepare' } },
      radioIdentified: true,
      discoveries: ['ranch-radio-log', 'signal-7113'],
      collectedSources: ['ranch-locker-kit'],
      inventory: { 'repair-kit': 1 },
    };
    storage.setItem(SAVE_PRIMARY_KEY, envelope(saved));
    const res = createSaveRepository(storage).inspect();
    expect(res.status).toBe('ok');
    if (res.status !== 'ok') return;
    expect(res.envelope.state.position).toEqual(RANCH_SPAWN);
    expect(missionStep(res.envelope.state)).toBe('prepare');
    expect(res.envelope.state.inventory).toEqual({ 'repair-kit': 1 });
    expect(res.positionRecovery).toMatchObject({
      location: 'ranch',
      issue: 'blocked',
      spawnId: 'default',
      original: { x: 608, y: 200 },
      restored: RANCH_SPAWN,
    });
    expect(res.positionRecovery?.message).toBe(
      "Your saved position at Standing Wave Ranch wasn't safe to stand on, so you're back at the Standing Wave Ranch arrival point. Your progress is unchanged.",
    );
    // Reading never rewrites storage.
    expect(JSON.parse(storage.getItem(SAVE_PRIMARY_KEY)!).state.position).toEqual({ x: 608, y: 200 });
  });

  it('recovers the position in a backup save as well', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_PRIMARY_KEY, '{broken');
    storage.setItem(SAVE_BACKUP_KEY, envelope(consistentAt('observatory', 1, 1)));
    const res = createSaveRepository(storage).inspect();
    expect(res.status).toBe('recovered');
    if (res.status !== 'recovered') return;
    expect(res.envelope.state.position).toEqual(locationGeometry('observatory').spawn);
    expect(res.positionRecovery?.issue).toBe('outside-bounds');
  });

  it('recovers positions in imported JSON', () => {
    const repo = createSaveRepository(memoryStorage());
    const res = repo.importJson(envelope(consistentAt('canyon', 0, 0)));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.envelope.state.position).toEqual(locationGeometry('canyon').spawn);
    expect(res.positionRecovery?.location).toBe('canyon');
  });

  it('a recovered state round-trips through save and hydrate without moving', () => {
    const storage = memoryStorage();
    const repo = createSaveRepository(storage);
    storage.setItem(SAVE_PRIMARY_KEY, envelope(at('ranch', 608, 200)));
    const first = repo.inspect();
    if (first.status !== 'ok') throw new Error('expected ok');
    const store = createGameStore();
    store.hydrate(first.envelope.state);
    expect(store.getSnapshot().position).toEqual(RANCH_SPAWN);
    expect(repo.save(store.getSnapshot()).ok).toBe(true);
    const second = repo.inspect();
    expect(second.status === 'ok' && second.positionRecovery).toBeUndefined();
  });
});
