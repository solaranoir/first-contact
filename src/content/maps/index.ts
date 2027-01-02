import { LOCATION_IDS, locationGeometry, type Location, type Position } from '../../domain/index.ts';
import {
  formatDiagnostic,
  resolveInteractables,
  resolveWorldGeometry,
  validateWorldMap,
  type MapInteractable,
  type WorldGeometry,
  type WorldMapDefinition,
  type WorldMapInput,
} from '../../world/index.ts';
import { ASSET_REGISTRY, assetValidationView } from '../assets/assetRegistry.ts';
import { CANYON_MAP } from './canyon.ts';
import { OBSERVATORY_MAP } from './observatory.ts';
import { RANCH_MAP } from './ranch.ts';
import { WAYFARER_MAP } from './wayfarer.ts';

/**
 * Authored world content (input form; defaults applied on parse), one map per registered
 * location. A new location adds its map here; validateContentRegistry checks the two agree.
 */
export const WORLD_MAP_LIST: readonly WorldMapInput[] = [RANCH_MAP, CANYON_MAP, OBSERVATORY_MAP, WAYFARER_MAP];

/** The same maps keyed by location ID. */
export const WORLD_MAP_INPUTS: Readonly<Record<Location, WorldMapInput>> = Object.freeze(
  Object.fromEntries(WORLD_MAP_LIST.map((m) => [m.id, m])),
);

/** Locations without a map, and maps without a location (or listed twice). */
export function mapRegistryMismatches(
  maps: readonly Pick<WorldMapInput, 'id'>[] = WORLD_MAP_LIST,
  locationIds: readonly Location[] = LOCATION_IDS,
): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const m of maps) {
    if (seen.has(m.id)) errors.push(`map "${m.id}" is listed more than once`);
    seen.add(m.id);
    if (!locationIds.includes(m.id)) errors.push(`map "${m.id}" has no registered location`);
  }
  for (const id of locationIds) if (!seen.has(id)) errors.push(`location "${id}" has no map`);
  return errors;
}

/**
 * Parses authored content before anything consumes it. Structural errors stop the module
 * with actionable diagnostics. Semantic diagnostics are reported by validateContentRegistry()
 * (run in tests and CI).
 */
function parseAll(): Record<Location, WorldMapDefinition> {
  const assets = assetValidationView(ASSET_REGISTRY);
  const out: Record<Location, WorldMapDefinition> = {};
  const errors: string[] = mapRegistryMismatches();
  for (const input of WORLD_MAP_LIST) {
    const { map, diagnostics } = validateWorldMap(input, { assets, maps: WORLD_MAP_INPUTS as never });
    if (!map) errors.push(...diagnostics.map(formatDiagnostic));
    else out[input.id] = map;
  }
  if (errors.length) throw new Error(`Invalid world content:\n${errors.join('\n')}`);
  return out;
}

export const WORLD_MAPS: Readonly<Record<Location, WorldMapDefinition>> = Object.freeze(parseAll());

/** The parsed map of a registered location. Throws on an unknown ID (a programming error). */
export function worldMapFor(id: Location): WorldMapDefinition {
  const map = WORLD_MAPS[id];
  if (!map) throw new Error(`No world map for location "${id}"`);
  return map;
}

/** The authored (unparsed) map of a registered location. */
export function worldMapInputFor(id: Location): WorldMapInput {
  const input = WORLD_MAP_INPUTS[id];
  if (!input) throw new Error(`No world map for location "${id}"`);
  return input;
}

/**
 * Runtime view of a map consumed by the scene and UI. Everything here derives from
 * WORLD_MAPS (one authoritative source); nothing is independently editable.
 */
export interface RuntimeMap {
  readonly id: Location;
  readonly name: string;
  readonly regionLabel: string;
  readonly ambientDescription: string;
  readonly cols: number;
  readonly rows: number;
  readonly spawn: Position;
  readonly definition: WorldMapDefinition;
  /** Static geometry (all conditional colliders evaluated as solid). Use the scene's live geometry for movement. */
  readonly geometry: WorldGeometry;
  readonly interactables: readonly MapInteractable[];
}

function toRuntime(def: WorldMapDefinition): RuntimeMap {
  const geo = locationGeometry(def.id);
  return Object.freeze({
    id: def.id,
    name: def.name,
    regionLabel: def.regionLabel,
    ambientDescription: def.ambientDescription,
    cols: geo.cols,
    rows: geo.rows,
    spawn: geo.spawn,
    definition: def,
    geometry: resolveWorldGeometry(def, null),
    interactables: resolveInteractables(def),
  });
}

export const MAPS: Readonly<Record<Location, RuntimeMap>> = Object.freeze(
  Object.fromEntries(Object.values(WORLD_MAPS).map((def) => [def.id, toRuntime(def)])),
);

/** The runtime view of a registered location's map. Throws on an unknown ID. */
export function mapFor(id: Location): RuntimeMap {
  const map = MAPS[id];
  if (!map) throw new Error(`No world map for location "${id}"`);
  return map;
}
