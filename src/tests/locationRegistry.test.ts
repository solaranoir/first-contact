import { describe, expect, it } from 'vitest';
import {
  CommandSchema,
  GameStateSchema,
  HOME_LOCATION_ID,
  LOCATION_IDS,
  LOCATION_REGISTRY,
  LocationSchema,
  QUEST_REGISTRY,
  canTravelToLocation,
  createInitialState,
  isLocationId,
  locationDefinition,
  locationGeometry,
  reduceGameState,
  selectUnlockedLocations,
  validateLocationAccess,
  validateLocationRegistry,
  withMissionStep,
  type GameState,
  type LocationDefinition,
  type QuestDefinition,
} from '../domain/index.ts';
import { mapFor, mapRegistryMismatches, validateContentRegistry, worldMapFor } from '../content/index.ts';
import { cameraToggleAvailable } from '../app/modals/shortcuts.ts';
import { cameraModeFor } from '../game/camera/cameraModes.ts';
import { createDefaultSettings } from '../persistence/settingsRepository.ts';

const DEFAULT_SETTINGS = createDefaultSettings();

const at = (step: Parameters<typeof withMissionStep>[1], patch: Partial<GameState> = {}): GameState =>
  withMissionStep({ ...createInitialState(), ...patch }, step);

describe('GUG-009 location registry', () => {
  it('registers the First Contact locations, with the ranch as home', () => {
    expect(LOCATION_IDS).toEqual(['ranch', 'canyon', 'observatory', 'wayfarer']);
    expect(HOME_LOCATION_ID).toBe('ranch');
    expect(validateLocationRegistry(LOCATION_REGISTRY)).toEqual([]);
    expect(validateLocationAccess(LOCATION_REGISTRY, QUEST_REGISTRY)).toEqual([]);
    expect(validateContentRegistry()).toEqual({ valid: true, errors: [] });
  });

  it('keeps the geometry the locations had before the registry', () => {
    expect(locationGeometry('ranch')).toEqual({ id: 'ranch', cols: 40, rows: 30, widthPx: 1280, heightPx: 960, spawn: { x: 608, y: 544 } });
    expect(locationGeometry('canyon')).toEqual({ id: 'canyon', cols: 48, rows: 32, widthPx: 1536, heightPx: 1024, spawn: { x: 192, y: 512 } });
    expect(locationGeometry('observatory')).toEqual({ id: 'observatory', cols: 30, rows: 24, widthPx: 960, heightPx: 768, spawn: { x: 480, y: 640 } });
  });

  it('validates IDs against the registry instead of a fixed enum', () => {
    for (const id of LOCATION_IDS) expect(LocationSchema.safeParse(id).success).toBe(true);
    for (const id of ['moon', 'Ranch', '', 7, null]) expect(LocationSchema.safeParse(id).success, String(id)).toBe(false);
    expect(LocationSchema.safeParse('moon').error?.issues[0]?.message).toBe('Unknown location "moon"');
    expect(isLocationId('canyon')).toBe(true);
    expect(isLocationId('moon')).toBe(false);
    expect(() => locationDefinition('moon')).toThrow('Unknown location "moon"');
  });

  it('rejects travel to an unregistered location before the reducer runs', () => {
    expect(CommandSchema.safeParse({ type: 'TRAVEL', destination: 'moon' }).success).toBe(false);
    const res = reduceGameState(at('depart'), { type: 'TRAVEL', destination: 'moon' });
    expect(res).toEqual({ ok: false, reason: 'Invalid command payload.' });
  });

  it('stores locations in saves exactly as before (no save format change)', () => {
    for (const id of LOCATION_IDS) {
      const state = { ...createInitialState(), location: id, position: { ...locationGeometry(id).spawn } };
      const parsed = GameStateSchema.parse(JSON.parse(JSON.stringify(state)));
      expect(parsed.location).toBe(id);
    }
    expect(GameStateSchema.safeParse({ ...createInitialState(), location: 'moon' }).success).toBe(false);
  });
});

describe('GUG-009 access rules match the previous hard-coded travel rules', () => {
  it('the canyon opens at departure, with the old locked reason before it', () => {
    const before = canTravelToLocation(at('prepare'), 'canyon');
    expect(before.allowed).toBe(false);
    expect(before.reason).toContain('pack the repair kit and spare fuse');
    expect(canTravelToLocation(at('depart'), 'canyon')).toEqual({ allowed: true });
  });

  it('the observatory opens once the buried cable is found', () => {
    const before = canTravelToLocation(at('companion', { location: 'canyon' }), 'observatory');
    expect(before.allowed).toBe(false);
    expect(before.reason).toContain('Observatory approach is obscured');
    expect(canTravelToLocation(at('power', { location: 'canyon', cableFound: true }), 'observatory')).toEqual({ allowed: true });
  });

  it('the ranch is always open, but never from the ranch itself', () => {
    expect(canTravelToLocation(at('arrival'), 'ranch')).toEqual({ allowed: false, reason: 'Already at this location.' });
    expect(canTravelToLocation(at('survey', { location: 'canyon' }), 'ranch')).toEqual({ allowed: true });
  });

  it('lists unlocked locations in registry order', () => {
    // GUG-044: the Wayfarer's interior is always open (its hatch is on the ranch pad).
    expect(selectUnlockedLocations(at('arrival'))).toEqual(['ranch', 'wayfarer']);
    expect(selectUnlockedLocations(at('depart'))).toEqual(['ranch', 'canyon', 'wayfarer']);
    expect(selectUnlockedLocations(at('power', { cableFound: true }))).toEqual(['ranch', 'canyon', 'observatory', 'wayfarer']);
  });

  it('an unregistered destination is refused without throwing', () => {
    expect(canTravelToLocation(at('complete'), 'moon')).toEqual({ allowed: false, reason: 'Unknown destination.' });
  });
});

describe('GUG-009 registry validation', () => {
  const ranch = locationDefinition('ranch');
  const withLoc = (patch: Partial<LocationDefinition>): LocationDefinition[] => [ranch, { ...locationDefinition('canyon'), ...patch }];

  it('names each structural problem', () => {
    expect(validateLocationRegistry(withLoc({ id: 'Bad_ID', geometry: { ...locationGeometry('canyon'), id: 'Bad_ID' } }))).toContainEqual(
      expect.stringContaining('kebab-case'),
    );
    expect(validateLocationRegistry([ranch, ranch])).toContainEqual('location "ranch": duplicate ID');
    expect(validateLocationRegistry(withLoc({ geometry: { ...locationGeometry('canyon'), spawn: { x: 9999, y: 10 } } }))).toContainEqual(
      expect.stringContaining('outside the 1536×1024 bounds'),
    );
    expect(validateLocationRegistry(withLoc({ geometry: locationGeometry('ranch') }))).toContainEqual(
      'location "canyon": geometry ID "ranch" does not match',
    );
    expect(validateLocationRegistry([locationDefinition('canyon')])).toContainEqual('home location "ranch" is not registered');
    expect(validateLocationRegistry([{ ...ranch, access: { kind: 'flag', flag: 'cableFound', lockedReason: 'x' } }])).toContainEqual(
      'home location "ranch" must always be open',
    );
  });

  it('checks quest-stage access against the quest registry', () => {
    const quest = (questId: string, atLeast: string): LocationDefinition[] =>
      withLoc({ access: { kind: 'quest-stage', questId, atLeast, lockedReason: 'Not yet.' } });
    expect(validateLocationAccess(quest('last-broadcast', 'survey'), QUEST_REGISTRY)).toEqual([]);
    expect(validateLocationAccess(quest('ghost-quest', 'survey'), QUEST_REGISTRY)).toEqual([
      'location "canyon": access names unknown quest "ghost-quest"',
    ]);
    expect(validateLocationAccess(quest('last-broadcast', 'teleport'), QUEST_REGISTRY)).toEqual([
      'location "canyon": access names unknown stage "teleport" of quest "last-broadcast"',
    ]);
  });

  it('requires exactly one map per location', () => {
    expect(mapRegistryMismatches()).toEqual([]);
    expect(mapRegistryMismatches([{ id: 'ranch' }, { id: 'canyon' }, { id: 'wayfarer' }])).toEqual(['location "observatory" has no map']);
    expect(mapRegistryMismatches([{ id: 'ranch' }, { id: 'ranch' }, { id: 'canyon' }, { id: 'observatory' }, { id: 'wayfarer' }, { id: 'cellar' }])).toEqual([
      'map "ranch" is listed more than once',
      'map "cellar" has no registered location',
    ]);
  });
});

describe('GUG-009 a new location is data, not code', () => {
  // A test-only interior behind its own quest, as GUG-079 (cabin interior) would add.
  const CABIN_QUEST: QuestDefinition = {
    id: 'cabin-key',
    title: 'The Cabin Key',
    stages: ['locked', 'unlocked'],
    start: { on: 'new-game' },
    transitions: [{ from: 'locked', to: 'unlocked', on: 'MISSION_STARTED' }],
  };
  const QUESTS = [...QUEST_REGISTRY, CABIN_QUEST];
  const CABIN: LocationDefinition = {
    id: 'cabin-interior',
    name: 'Ranch Cabin',
    geometry: { id: 'cabin-interior', cols: 12, rows: 10, widthPx: 384, heightPx: 320, spawn: { x: 192, y: 288 } },
    access: { kind: 'quest-stage', questId: 'cabin-key', atLeast: 'unlocked', lockedReason: 'The cabin door is locked.' },
  };
  const LOCATIONS = [...LOCATION_REGISTRY, CABIN];

  it('validates with no change to the rules code', () => {
    expect(validateLocationRegistry(LOCATIONS)).toEqual([]);
    expect(validateLocationAccess(LOCATIONS, QUESTS)).toEqual([]);
    expect(mapRegistryMismatches([...LOCATION_IDS.map((id) => ({ id })), { id: 'cabin-interior' }], LOCATIONS.map((l) => l.id))).toEqual([]);
  });

  it('opens when its quest reaches the stage', () => {
    const fresh: GameState = { ...createInitialState(), quests: { ...createInitialState().quests, 'cabin-key': { stage: 'locked' } } };
    expect(canTravelToLocation(fresh, 'cabin-interior', LOCATIONS, QUESTS)).toEqual({ allowed: false, reason: 'The cabin door is locked.' });
    const open: GameState = { ...fresh, quests: { ...fresh.quests, 'cabin-key': { stage: 'unlocked' } } };
    expect(canTravelToLocation(open, 'cabin-interior', LOCATIONS, QUESTS)).toEqual({ allowed: true });
    expect(selectUnlockedLocations(open, LOCATIONS, QUESTS)).toEqual(['ranch', 'wayfarer', 'cabin-interior']);
  });
});

describe('GUG-009 camera metadata lives on the map', () => {
  it('keeps Overview on the ranch and canyon only, as before', () => {
    expect(LOCATION_IDS.filter(cameraToggleAvailable)).toEqual(['ranch', 'canyon']);
    // GUG-068 (owner decision): a wall-steel backdrop beyond the room's edge; zoom and Overview unchanged.
    expect(worldMapFor('observatory').camera).toEqual({ overview: false, explorationZoom: 1, inspection: false, backdrop: '#3B4342' });
  });

  it('keeps the old zooms, ranch Inspection and backdrops', () => {
    expect(worldMapFor('ranch').camera).toEqual({ overview: true, explorationZoom: 1.5, inspection: true, backdrop: '#C7A579' });
    expect(worldMapFor('canyon').camera).toEqual({ overview: true, explorationZoom: 1, inspection: false, backdrop: '#BC7C5E' });
    expect(cameraModeFor(worldMapFor('canyon').camera, DEFAULT_SETTINGS, true)).toBe('exploration');
  });

  it('every map carries its location name', () => {
    for (const loc of LOCATION_REGISTRY) expect(mapFor(loc.id).name).toBe(loc.name);
  });
});
