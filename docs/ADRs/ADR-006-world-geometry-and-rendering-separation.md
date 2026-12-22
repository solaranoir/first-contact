# ADR-006: World Geometry, Interaction and Rendering Separation

- **Status:** Accepted
- **Date:** 2026-12-15
- **Issue:** GUG-010 (#10)
- **Amended by:** ADR-013 (GUG-009): map definitions carry a presentation-only `camera` profile, and map IDs are validated against the location registry.
- **Context:** In v1.0, one collider rectangle in `src/content/maps.ts` did four jobs: it blocked movement, it was drawn as the building, it positioned the in-world label, and it was hard-coded into `FrontierScene` drawing code. Replacing any building's artwork meant changing its collision. Upcoming work needs geometry it can trust independently of art: the illustrated art pass (GUG-035), pathfinding and accessible navigation (GUG-001), save-position restore (GUG-002) and companion navigation (GUG-011).

## Decision

1. **A pure world model in `src/world/`.** Zod schemas and pure functions only. ESLint forbids imports of Phaser, React, `ui`, `game`, `app`, `audio` and `content` from this folder, the same way `src/domain` is protected.
2. **A world object has separate parts for separate jobs:**

   | Concern | Field | Used by |
   | --- | --- | --- |
   | Placement | `position` (ground-contact point) | everything |
   | Appearance | `visuals[]` (asset ID, display size, origin, offset) | renderer only |
   | Collision | `colliders[]` (local rectangles, optional `activeWhen`) | movement, validation, navigation |
   | Draw order | `depth` (layer, sort anchor, offset) | renderer only |
   | Occlusion | `occlusion[]` (foreground visual and fade region) | renderer only |
   | Interaction | `interaction` (ID, focus, approach anchors, activation range) | interaction, HUD, landmarks |
   | State | `stateBindings[]` (declared world-state keys) | renderer only |

   Visuals never influence geometry or interaction. Tests check this by replacing artwork and confirming that colliders, anchors, the geometry revision and the interaction output stay identical.
3. **Geometry is authoritative.**
   - `resolveWorldGeometry(map, state?)` produces frozen world-space colliders plus closed map bounds and a content-derived `revision`. The revision is an FNV-1a hash over the bounds and colliders.
   - Colliders are open rectangles, so touching an edge does not block.
   - Actors are checked with an explicit footprint (`PLAYER_FOOTPRINT` = 22×20, centred on the ground point), which keeps v1.0's numbers.
   - Movement uses axis-separated sliding.
   - `isSegmentClear` provides a swept-footprint test (a Minkowski-expanded slab test) for navigation.
4. **Conditional geometry is explicit.**
   - A collider can declare `activeWhen: { key, arg?, equals }`, where `key` is one of the declared `WORLD_STATE_KEYS`. These are read-only views of `GameState`.
   - Geometry is recomputed only when the geometry state signature changes (the values of conditions that colliders actually reference). Visual-only state changes never invalidate it.
   - When no state is supplied (validation, tooling), conditional colliders count as solid. This is the conservative choice.
   - v1.0 content has no conditional colliders. The mechanism is in place for later doors and gates.
5. **Interactions own their own spatial data.**
   - Each interaction has an `interactionId`, which is unchanged from v1.0 and is what saves and domain commands refer to.
   - It also has a `focus` (marker and prompt position), one or more named approach `anchors`, and an `activationRange` that defaults to 48 and is capped at `MAX_ACTIVATION_RANGE`.
   - Selection works as in v1.0: the nearest distance to the focus or any anchor, within that interaction's range, with ties broken by ID. Click-to-interact and the Landmarks drawer walk to `selectApproachAnchor`.
6. **Rendering consumes a pure render plan.**
   - `buildRenderPlan(map, interactables)` returns depth-sorted visual, occluder, label and marker items. Items with equal depth keep authoring order, because `Array.prototype.sort` is stable.
   - `WorldRenderer` (`src/game/rendering/`) instantiates the plan with Phaser and repaints only items whose bound state signature changed.
   - Missing or unloaded images fall back to a registered procedural placeholder, with a one-time DEV warning.
7. **Depth model.**
   - Layer bases: `background` 0, `terrain` 100, `ground-detail` 500, `world-object` 1000 + ground Y, `foreground` 20000 and `atmosphere` 30000. Prompts sit at 40000 and debug at 50000.
   - Actors use the same rule as objects (`actorDepth(groundY)`), so an actor north of a tall object's ground point renders behind it.
8. **Transitions are content.**
   - A transition is a region with a destination map and spawn and an activation mode.
   - `interaction` transitions are bound to an interaction, and `targetLocation` is derived from them.
   - `automatic` transitions are edge-triggered: they fire once on entry, and never when an actor arrives inside the region. They are reported through `onAutomaticTransition`, and the domain still authorizes the `TRAVEL`.
9. **Content is validated before use.**
   - `validateWorldMap` reports structural and semantic problems in the form `map › object › component (reference): reason`.
   - Semantic checks cover duplicates, unknown assets, colliders outside bounds, unknown state keys, blocked or out-of-range anchors, blocked spawns and broken transitions.
   - `validateWorldSet` checks cross-map interaction-ID uniqueness and arrival spawns that sit inside automatic transitions.
   - `validateContentRegistry()` runs both, and the test suite fails on any diagnostic.
10. **There is one source for bounds and default spawn.** Map files read `LOCATION_GEOMETRY` from the domain rather than restating it.

## Migration proof

- **Golden fixture.** Before any code changed, a fixture was captured from the v1.0 implementation: `src/tests/fixtures/v1-geometry-golden.json`. It records walkability on an 8 px grid, the nearest interactable on a 16 px grid and a seeded 4,000-step player-and-companion walk for each map. `worldMigration.test.ts` reproduces all of it exactly, and the fixture must never be regenerated from new code.
- **Visual parity.** Production builds of v1.0 and v1.1 were pixel-diffed on every map:
  - Canyon and observatory: 0 px differ.
  - Ranch: 10 px differ. The antenna's beacon ring now draws above its own structure instead of being clipped beneath its base; a marker should never be hidden by the object it marks.
- **Performance** (Apple M1, `resolveMovement` plus nearest-interactable per frame step):
  - v1.0: 0.20–0.21 µs.
  - v1.1: 0.30–0.32 µs, about 0.002% of a 60 fps frame. The extra cost is multi-anchor distance tests and per-interaction ranges. Collision checks are allocation-free.

## Consequences

- Artists can replace any visual by changing only its `visuals` entry and registering the asset. Collision, interaction and progression cannot change as a side effect. See [`docs/world/ART_ASSET_INTEGRATION.md`](../world/ART_ASSET_INTEGRATION.md).
- GUG-001 navigation builds on `WorldGeometryQueries` rather than on rendering data. See [`docs/world/GUG-001-INTEGRATION.md`](../world/GUG-001-INTEGRATION.md).
- `FrontierScene` no longer contains location-specific drawing code.
- The dev-only tools are excluded from production builds:
  - `?worldDebug=all|<categories>` with F8 to toggle, for the geometry overlay.
  - `?worldPreview=geometry-kit` for the artwork-replacement preview. Its dynamic import sits behind a literal `import.meta.env.DEV` guard, and the build output has been checked to confirm no preview chunk or fixture image is emitted.

## Known limitations and follow-ups

- **Rectangles only.** Polygons and circles are rejected with an explicit "unsupported collision shape" diagnostic. Add them when content needs them, together with an extension to the swept test.
- **No spatial index.** Collision is a linear scan (9–11 colliders per map today). Add a uniform grid when maps grow past roughly 200 colliders.
- **Spawn purposes.** GUG-002 consumes `recovery` spawns (nearest first, then `default`) when it replaces an unsafe restored position. `entry` and `landmark` are modelled and validated but not yet used; the transitions work should consume them.
- **Moon window.** The observatory's moon window has been drawn beneath the north wall since v1.0, so players have never seen it. It stays hidden for parity; exposing it is an art-pass decision.
- **Companion.** The companion still uses v1.0 follow logic with the player footprint. GUG-011 owns real companion navigation and a companion footprint.
- **Draw order.** Y-sorting means the dog, which follows 18 px south of the player, draws in front of the player, and actors walking north of a tree draw behind it. Both are intended.
- **Kit fixtures.** The geometry-kit fixture images are generated concept art with `status: draft`. They must go through design bible §11 approval before any production use.
