# Navigation (GUG-001)

Obstacle-aware click-to-move, interaction approach, and guided and direct landmark travel. The navigation core is pure TypeScript under `src/world/navigation/`. ESLint enforces that it does not import Phaser, React or the browser. The core consumes only the authoritative `WorldGeometry` described in [GUG-001-INTEGRATION.md](GUG-001-INTEGRATION.md).

## Modules

| Module | Responsibility |
| --- | --- |
| `src/world/navigation/types.ts` | Contracts: `NavigationPoint`, `NavigationRequest`, `NavigationResult`, failure reasons, options. |
| `src/world/navigation/navigationGrid.ts` | Builds the walkability grid from colliders plus the actor footprint. Labels connected components. Applies the no-corner-cutting step rule. |
| `src/world/navigation/pathfinder.ts` | Deterministic A* (octile heuristic), attaching off-grid endpoints, collinear collapse, line-of-sight simplification. |
| `src/world/navigation/navigationService.ts` | The `NavigationService` facade: grid cache keyed by `geometry.revision`, `findPath`, `findInteractionPath`, bounded nearby-destination search. |
| `src/world/navigation/navigationController.ts` | The route-following state machine: waypoint advance, arrival, replace and cancel, stall detection, bounded re-planning. |
| `src/game/navigation/navigationMarker.ts` | Phaser presentation: destination star, guided trail, rejected "×". |
| `src/game/navigation/navigationMessages.ts` | Player-facing copy for each outcome. |
| `src/game/FrontierScene.ts` | Integration. Pointer and landmark requests go to the service, the controller handles each frame, and events go to the HUD. |

## How it works

1. **Grid.** A cell is walkable exactly when `isPositionClear(geometry, cellCentre, PLAYER_FOOTPRINT)` is true, which is the rule manual movement uses. The default cell size is 8 px (`DEFAULT_NAVIGATION_OPTIONS.cellSize`, configurable). Grids are cached per `geometry.revision`, so they rebuild only when traversable space changes, for example when a conditional collider toggles. Artwork, sprite sizes and transparency are never consulted.
2. **No corner cutting.** A diagonal step requires both orthogonal neighbours to be walkable. With that rule every grid edge is physically traversable for the footprint, as `navigationGrid.ts` explains.
3. **Endpoints.** The origin and destination attach to the nearest walkable cell they can reach in a straight line that passes `isSegmentClear`, within 2 cells. If the straight line from origin to destination is already clear, no search runs.
4. **Search.** A* ties break on lower h, then on lower cell index, so equal-cost routes always resolve the same way. The search is capped at `maxExpansions` (60,000 by default, more than the largest map's cell count). Each cell's connected component is precomputed, so a disconnected destination fails in O(1) before any search.
5. **Simplification.** Collinear grid points are dropped. Then each kept point jumps to the furthest later point whose straight segment passes the swept-footprint `isSegmentClear`. Smoothing can therefore never introduce a collision.
6. **Following.** `NavigationController.step()` moves the player through the same `resolveMovement` as keyboard and touch input. Route following is therefore always collision-checked.
   - If progress stays under 25% of the requested distance for 400 ms, the controller re-plans.
   - It re-plans at most twice per route. After that the route ends in `failed` with reason `stalled`, so the player never stays in automated movement indefinitely.

### Request outcomes

| Situation | Result | Player feedback |
| --- | --- | --- |
| Reachable ground | Route followed and the compass star is shown | none |
| Destination inside a collider | Moved to the nearest reachable clear cell within 64 px, in the player's own connected area | none |
| Nothing clear within 64 px | `blocked-destination` | "Try approaching from another direction." plus a rust "×" |
| Clear but disconnected | `unreachable`; never relocated across a wall | "No clear route to that location." plus "×" |
| Outside the map | `outside-map` | "No clear route to that location." |
| Player position invalid | `invalid-origin`; no search runs | "No clear route from here. Step into open ground and try again." |
| Landmark with no reachable anchor | `unreachable` / `interaction-unavailable` | "This landmark is not currently accessible." |
| Route blocked mid-walk | Up to 2 re-plans, then `stalled` | "The passage is blocked." |

Failures never teleport the player, never start a partial route, and never disable manual input. The HUD suppresses an identical notice repeated within 4 s, so screen readers don't hear the same failure over and over. Notices use the existing polite banner (`role="status"`).

## Movement modes

| Mode | Trigger | Behaviour |
| --- | --- | --- |
| Manual | WASD, arrows, touch D-pad | Unchanged. Any manual input cancels automated travel. |
| Click-to-move | Click or tap on ground | Planned route around obstacles. A new click replaces the route. |
| Click an object | Click within 36 px of an interaction marker | Walks to the cheapest **reachable** anchor, which may not be the closest one. Interacts only on arrival, and only if the object is in range. |
| Guided landmark travel | Landmark directory, when the preference is "Guided walk", or the per-row **Walk there** button | Same planner and follower as click-to-move, plus a dashed trail. The HUD shows "Walking to …" with a **Stop** button. Cancelling says "Guided travel cancelled." A failed plan gives feedback and never teleports. |
| Direct landmark access | Landmark directory, when the preference is "Direct" (the default), or the per-row **Go directly** button | v1.0 accommodation. Places the player at the nearest **clear** anchor with no walking, then interacts. If no anchor is clear, it reports the landmark as inaccessible instead of placing the player. |

**Preference.** The setting is `settings.landmarkTravel` (`'direct' | 'guided'`) in `gug.settings.v1`, under Settings → Landmark Directory Travel. Older settings without the field load as `'direct'`, so existing players keep their established behaviour.

**Pause and modals.** While paused the route is *suspended*, not discarded, and resumes when the modal closes. This lets guided travel chosen from the directory begin once the directory closes. Scene changes, scene teardown and save restore reset navigation to `idle`, and routes are never persisted.

**Quest rules.** Arriving at an object calls the same `onInteract` as pressing **E** there. The domain still authorises every command, so selecting an object never advances progression.

## Feedback styling

The styling follows the Visual Design Bible:
- **Destination:** a small four-point compass star in Solar Gold `#D6A050` with a Midnight outline and a faint ground ellipse. It sits on the ground-detail depth band, so props and actors draw in front of it.
- **Guided trail:** a 2 px dashed line in signal amber `#F2BD78` at 75% opacity.
- **Rejected point:** a Redshift Rust `#AD5035` "×" with a Midnight outline. It's drawn above world art, because rejected points are usually inside buildings, and clears after 0.9 s.
- **Not colour alone:** accepted and rejected use different shapes, and every failure is also given in text.
- **Reduced motion:** the star does not pulse and the × does not fade. The trail is always static.
- **Debug only:** grids and collider outlines appear only in the dev `?worldDebug` overlay.

## Adding maps and production art

New maps and illustrated environments take part in navigation without changes to the pathfinder:
1. Author colliders on world objects, following [WORLD_CONTENT_AUTHORING.md](WORLD_CONTENT_AUTHORING.md). Colliders, not artwork, define walkability.
2. Give every interaction one or more `anchors` on clear ground. `validateWorldMap` rejects blocked or out-of-range anchors. Several anchors let the planner pick whichever is reachable and cheapest.
3. Use `activeWhen` on colliders for doors and passages that open with progress. The geometry revision changes and the grid rebuilds automatically.
4. Foreground or decorative art has no collision unless a collider is authored, so visual overlap never blocks a route.
5. The `GUG-001 navigation on the First Contact maps` test suite routes from each map's default spawn to every interaction. Add the new map to `WORLD_MAPS` and it is covered.

Other actors, such as the companion in GUG-011, should create their own service with `createNavigationService(theirFootprint)`.

## Performance

**Reference machine:** Apple M1, 16 GB, Node 22.23 (V8), measured by `src/tests/navigation.test.ts` › "records typical path calculation time". The test case is the largest map, canyon (1536×1024, 192×128 = 24,576 cells), on a long route around the mesas from the spawn to the observatory gate anchor.

| Measurement | Cold (run alone) | Warm (full suite) |
| --- | --- | --- |
| Grid build, once per map and revision | about 11 ms | about 3.5 ms |
| Path calculation, average over 50 | about 0.66 ms | about 0.37 ms |

The target was under 16 ms per typical path, and these figures are roughly 25× under it.
- **Grid build:** the scene builds the grid during scene start, hidden by the map transition, so the first click doesn't pay for it.
- **Unreachable destinations:** they fail in O(1) through the component labels.
- **No worker needed:** synchronous planning showed no measurable frame stall, so a web worker or incremental search wasn't warranted.
- **Rapid clicks:** each click plans synchronously and replaces the route, so no backlog of stale requests can build up.

## Departures from the issue's suggested structure

- The core lives in `src/world/navigation/` rather than `src/game/navigation/`. The existing ESLint purity rule then guarantees it stays Phaser-free and testable. Only presentation (the marker and messages) lives in `src/game/navigation/`.
- Tests live in `src/tests/navigation.test.ts` and `src/tests/navigationUi.test.tsx`, following the repository convention, rather than beside each module.
- The contracts follow the issue's illustrative interfaces, with these differences:
  - Services take the `WorldGeometry` as an argument instead of holding it.
  - `NavigationResult` adds `cost` and `anchorIndex`.
  - The failure reasons add `search-limit` and `stalled`.
- There is no observable `planning` phase, because planning is synchronous. The phases are `idle | following | arrived | cancelled | failed`.

## Companion following (GUG-011)

Scout's behaviour is in `src/game/companion/scoutFollower.ts` (Phaser-free) and `scoutCompanion.ts` (facing). He uses the player's 22×20 footprint and his own `NavigationService`, so the two grid caches never evict each other. Each frame he heads for his heel spot (28 px behind and left of the player, or the player herself when that spot is blocked), choosing the first of these that works:

1. **Direct.** A straight, collision-checked line to the heel spot.
2. **Trail.** The newest breadcrumb he can reach in a straight line. A breadcrumb is dropped wherever the player has walked 16 px, up to 80 of them, so the trail always goes the way she went. Older breadcrumbs behind the one he uses are discarded.
3. **Route.** A planned path to the heel spot, used when the trail is broken (a gate closed, a landmark jump, a fresh map). Requests are throttled to one every 0.4 s and replanned when the heel spot drifts more than 48 px from the route's end.

He walks at 138 px/s, or 205 px/s once more than 110 px behind. That is a little faster than the player's 190 px/s, so he catches up on foot. (v1.0 used 185 px/s and relocated him past 340 px.)

**Recovery.** He is relocated when he has been unable to move for 2 s (nowhere to go, or blocked to under a third of his stride), when he is more than 520 px away, or when a collider becomes solid where he stands. The new spot is the first clear spot, heel side first, in a ring around the player that has a clear straight line to her, so never inside scenery or across a wall. If no ring spot qualifies, it is the nearest navigation cell she can reach in a straight line, then her own spot. In the scene he cross-fades across (220 ms); with Reduced Motion the move is instant. After landmark travel he is placed the same way, and his trail starts again.

The diagnostics bridge reports `scout: { x, y, mode }`, and the GUG-004 traversal checks that he keeps up on every map and ends beside the player.

## Limitations and follow-ups

- **Invalid saved positions.** GUG-002 now moves an unsafe restored position to a safe spawn when a save is loaded (see `docs/SAVE_SCHEMA_AND_MIGRATIONS.md`). Navigation still refuses to plan from an invalid position and does not relocate the player itself, so there is a single recovery policy.
- **GUG-011 (companion).** Done: Scout follows with breadcrumbs and this service. See [Companion following](#companion-following-gug-011).
- **GUG-013 (input lifecycle).** Manual input cancels routes. Clearing virtual or touch input on lifecycle changes remains with GUG-013.
- **Interaction transitions.** All current transitions are interaction-activated. Automatic transition regions are not avoided when planning, so a route through one would trigger it. No current map has one.
- **Fixed footprint.** The grid assumes the fixed `PLAYER_FOOTPRINT`. Actors of different sizes need their own service, which costs one grid each.
- **Pointer selection.** Clicking selects an object within 36 px of its marker, as in v1.0. Larger illustrated objects may want selection by their visual bounds (GUG-036 or GUG-037).

## Manual verification checklist

| Area | Check |
| --- | --- |
| Keyboard only | Open the directory with **L**. Tab to **Walk there** or **Go directly** and activate with Enter. During guided travel, Tab to **Stop**, or press any movement key to cancel. |
| Pointer | Click ground behind a building: the player walks around it. Click a building's centre: you see a "×" and a notice. Click an object: the player walks to it and the panel opens on arrival. |
| Touch | Tap to move. A D-pad press cancels the route. |
| Reduced motion | Settings → Reduced Motion. The destination star is static and the × doesn't fade. Scout's relocation is instant instead of a cross-fade. |
| Scout around obstacles | Walk round the ranch cabin or a canyon mesa and keep going. Scout follows your way round instead of pressing against the wall. |
| Scout after landmark travel | Use the landmark directory's direct travel. Scout appears beside you on your side of any wall, looking at you, and follows from there. Stuck and separated recovery is unit-tested (`scoutNavigation.test.ts`). |
| Rapid changes | Click repeatedly in different spots. Each click replaces the route, and nothing lags or queues. |
| Map edges | Clicking near a wall walks to the nearest clear point. Clicking outside the map gives "No clear route…". |
| Narrow passages | Observatory pillars and canyon mesa gaps are traversed. A gap narrower than the 22×20 footprint is refused (unit-tested). |
| Occluded objects | The observatory console sits behind its desk. Clicking it routes to the anchor in front of the desk. |
