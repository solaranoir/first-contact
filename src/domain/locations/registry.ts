import type { Position } from '../schemas.ts';
import type { LocationAccess, LocationDefinition, LocationGeometry, LocationId } from './types.ts';

export const TILE_SIZE = 32;

const LOCATION_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function geometry(id: LocationId, cols: number, rows: number, spawn: Position): LocationGeometry {
  return { id, cols, rows, widthPx: cols * TILE_SIZE, heightPx: rows * TILE_SIZE, spawn };
}

function location(
  id: LocationId,
  name: string,
  size: { cols: number; rows: number; spawn: Position },
  access: LocationAccess,
): LocationDefinition {
  return { id, name, geometry: geometry(id, size.cols, size.rows, size.spawn), access };
}

/** Where a new game starts. */
export const HOME_LOCATION_ID: LocationId = 'ranch';

/**
 * Every playable location. A new location is added here (identity, size, access) and in
 * content/maps (its map, keyed by the same ID); validateContentRegistry checks they agree.
 */
export const LOCATION_REGISTRY: readonly LocationDefinition[] = [
  location('ranch', 'Standing Wave Ranch', { cols: 40, rows: 30, spawn: { x: 608, y: 544 } }, { kind: 'always' }),
  location(
    'canyon',
    'Redshift Badlands',
    { cols: 48, rows: 32, spawn: { x: 192, y: 512 } },
    {
      kind: 'quest-stage',
      questId: 'last-broadcast',
      atLeast: 'depart',
      lockedReason:
        'Complete the radio check and pack the repair kit and spare fuse from the ranch locker before departing.',
    },
  ),
  location(
    'observatory',
    'Redshift Observatory',
    { cols: 30, rows: 24, spawn: { x: 480, y: 640 } },
    {
      kind: 'flag',
      flag: 'cableFound',
      lockedReason:
        'Observatory approach is obscured by canyon scree. Complete the survey and ask your companion to investigate the buried cable first.',
    },
  ),
  // GUG-044: the inside of the Wayfarer, reached from the ranch pad. A lived-in cabin, always open.
  location('wayfarer', 'The Wayfarer', { cols: 12, rows: 9, spawn: { x: 192, y: 222 } }, { kind: 'always' }),
];

const BY_ID: ReadonlyMap<LocationId, LocationDefinition> = new Map(LOCATION_REGISTRY.map((l) => [l.id, l]));

/** Registered location IDs, in registry order. */
export const LOCATION_IDS: readonly LocationId[] = LOCATION_REGISTRY.map((l) => l.id);

export function isLocationId(id: unknown): id is LocationId {
  return typeof id === 'string' && BY_ID.has(id);
}

/** The definition of a registered location. Throws on an unknown ID (a programming error). */
export function locationDefinition(id: LocationId): LocationDefinition {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`Unknown location "${id}"`);
  return def;
}

export function locationGeometry(id: LocationId): LocationGeometry {
  return locationDefinition(id).geometry;
}

/**
 * Structural checks that need nothing but the registry: ID format and uniqueness, positive
 * size, a spawn inside the bounds, and a registered home. Quest references are checked by
 * validateLocationAccess, once the quest registry is available.
 */
export function validateLocationRegistry(
  locations: readonly LocationDefinition[],
  home: LocationId = HOME_LOCATION_ID,
): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const loc of locations) {
    const where = `location "${loc.id}"`;
    if (!LOCATION_ID_PATTERN.test(loc.id)) errors.push(`${where}: ID must be kebab-case`);
    if (seen.has(loc.id)) errors.push(`${where}: duplicate ID`);
    seen.add(loc.id);
    if (!loc.name.trim()) errors.push(`${where}: name is empty`);
    const g = loc.geometry;
    if (g.id !== loc.id) errors.push(`${where}: geometry ID "${g.id}" does not match`);
    if (!(Number.isInteger(g.cols) && g.cols > 0 && Number.isInteger(g.rows) && g.rows > 0)) {
      errors.push(`${where}: size must be a positive whole number of tiles`);
    }
    if (!(g.spawn.x > 0 && g.spawn.x < g.widthPx && g.spawn.y > 0 && g.spawn.y < g.heightPx)) {
      errors.push(`${where}: spawn (${g.spawn.x}, ${g.spawn.y}) is outside the ${g.widthPx}×${g.heightPx} bounds`);
    }
  }
  if (!seen.has(home)) errors.push(`home location "${home}" is not registered`);
  const homeDef = locations.find((l) => l.id === home);
  if (homeDef && homeDef.access.kind !== 'always') errors.push(`home location "${home}" must always be open`);
  return errors;
}

const registryErrors = validateLocationRegistry(LOCATION_REGISTRY);
if (registryErrors.length) throw new Error(`Invalid location registry:\n${registryErrors.join('\n')}`);
