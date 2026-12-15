import { LOCATION_GEOMETRY, type Location, type Position } from '../../domain/index.ts';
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

/** Authored world content (input form; defaults applied on parse). */
export const WORLD_MAP_INPUTS: Readonly<Record<Location, WorldMapInput>> = {
  ranch: RANCH_MAP,
  canyon: CANYON_MAP,
  observatory: OBSERVATORY_MAP,
};

/**
 * Parses authored content before anything consumes it. Structural errors stop the module
 * with actionable diagnostics. Semantic diagnostics are reported by validateContentRegistry()
 * (run in tests and CI).
 */
function parseAll(): Record<Location, WorldMapDefinition> {
  const assets = assetValidationView(ASSET_REGISTRY);
  const out = {} as Record<Location, WorldMapDefinition>;
  const errors: string[] = [];
  for (const [id, input] of Object.entries(WORLD_MAP_INPUTS) as [Location, WorldMapInput][]) {
    const { map, diagnostics } = validateWorldMap(input, { assets, maps: WORLD_MAP_INPUTS as never });
    if (!map) errors.push(...diagnostics.map(formatDiagnostic));
    else out[id] = map;
  }
  if (errors.length) throw new Error(`Invalid world content:\n${errors.join('\n')}`);
  return out;
}

export const WORLD_MAPS: Readonly<Record<Location, WorldMapDefinition>> = Object.freeze(parseAll());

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
  const geo = LOCATION_GEOMETRY[def.id];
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

export const MAPS: Readonly<Record<Location, RuntimeMap>> = Object.freeze({
  ranch: toRuntime(WORLD_MAPS.ranch),
  canyon: toRuntime(WORLD_MAPS.canyon),
  observatory: toRuntime(WORLD_MAPS.observatory),
});
