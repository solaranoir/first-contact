# ADR-013: Extensible Location Registry

- **Status:** Accepted (implemented for GUG-009; awaiting owner review in its PR)
- **Date:** 2026-12-22
- **Amends:** ADR-002 (`location` is no longer a fixed enum); ADR-006 (map definitions gain a camera profile)
- **Context:** Locations were a three-value Zod enum (`ranch | canyon | observatory`). Each new location meant edits in the schema, the geometry table, a hand-written `canTravelToLocation` branch, `selectUnlockedLocations`, the maps index and every camera check that tested `'ranch' || 'canyon'`. The cabin interior (GUG-079), the galactic chart (GUG-062) and Copper Meridian (GUG-096) all depend on adding locations cheaply.

## Decision
1. **A location registry in the domain.** `LOCATION_REGISTRY` (`src/domain/locations/registry.ts`) lists every playable location as data: ID, display name, geometry (tiles, pixel size, spawn) and an access rule. `HOME_LOCATION_ID` names where a new game starts.
2. **Validated IDs, not an enum.** `LocationSchema` accepts any string that is a registered ID, so commands, saves, map transitions, collect sources and territory cards are all checked against the registry. The `Location` type is a string alias (`LocationId`). Code that needs a location's data goes through `locationDefinition` / `locationGeometry` (domain) and `mapFor` / `worldMapFor` (content), which throw on an unknown ID instead of returning `undefined`.
3. **Declarative access rules.** A location is open `always`, from a quest stage onwards (`quest-stage`), or once a boolean state fact is true (`flag`). One generic `canTravelToLocation` and `selectUnlockedLocations` evaluate them. The First Contact rules are expressed this way with their original wording. Quest references are validated against the quest registry (ADR-012).
4. **Camera presentation lives on the map.** `WorldMapDefinition.camera` (`overview`, `explorationZoom`, `inspection`, `backdrop`) replaces the location-name checks in the camera, HUD and V shortcut. Domain rules never read it.
5. **One map per location, checked.** `validateContentRegistry()` checks the registry structure, access references, that each location has exactly one map, and that each map's name, bounds and default spawn match its location. The registry and maps also fail at module load on structural errors.
6. **No save format change.** Saves store the same location strings. A save naming an unregistered location fails validation, as an unknown enum value did.

## Consequences
- Adding a location is one registry entry plus one map file; a test-only interior behind its own quest proves this needs no rules code.
- Gameplay checks that are part of a quest's own logic (for example "sample survey posts only in the canyon", or the GUG-003 location repair) keep naming locations directly: they belong to First Contact, not to the world model.
- Terrain-specific rendering branches in `worldRenderer.ts` (`map.id === 'canyon'`) remain; moving them into terrain data is GUG-048's integration work.
- The compiler no longer catches a misspelt location literal; registry validation and the accessors catch it at load or first use, and the content tests run them all.
