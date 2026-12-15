# GUG-001 Integration Contract: World Geometry for Navigation

> Implemented: see [NAVIGATION.md](NAVIGATION.md) for the navigation subsystem built on this contract.

GUG-001 (pathfinding and accessible navigation) must consume authoritative geometry from `src/world/` and nothing else. It must not depend on render data, Phaser objects or asset sizes.

## Entry point

```ts
import { createWorldGeometryQueries, PLAYER_FOOTPRINT } from '../world/index.ts';
import { WORLD_MAPS } from '../content/index.ts';
import { gameStore } from '../domain/index.ts';

const queries = createWorldGeometryQueries(WORLD_MAPS, () => gameStore.getSnapshot());
```

`WorldGeometryQueries` provides:

| Query | Semantics |
| --- | --- |
| `getGeometry(mapId)` | Frozen `WorldGeometry` `{ mapId, bounds, colliders, revision }` for the current state. It is cached until a collider's `activeWhen` condition changes. |
| `isWithinBounds(mapId, p, footprint)` | The footprint lies fully inside the closed map bounds. |
| `isPositionClear(mapId, p, footprint)` | Inside bounds and not overlapping any active collider. Colliders are open rectangles, so edge contact counts as clear. |
| `isSegmentClear(mapId, a, b, footprint)` | The footprint swept from `a` to `b` stays clear, using the same open-rectangle semantics. A zero-length segment is equivalent to `isPositionClear`. |
| `collidersAt(mapId, p, footprint)` | The colliders blocking that footprint, for diagnostics. |

Interaction targets come from `resolveInteractables(map)`, or `MAPS[id].interactables` at runtime:
- `anchors[]` are the valid approach points. Each is validated as clear for `PLAYER_FOOTPRINT` and within the interaction's `activationRange`.
- `activationRange` is the per-interaction selection radius.
- `selectApproachAnchor(interactable, from)` picks the closest anchor. It's what click-to-interact uses today.

## Rules for navigation

1. **Cache by `revision`.** Navigation grids or graphs must be keyed on `geometry.revision`. The revision changes if and only if traversable space changes, through content edits or conditional colliders. Art changes never alter it.
2. **Use the actor's footprint.** Pass `PLAYER_FOOTPRINT` for the player. The companion (GUG-011) should define its own footprint instead of reusing the player's.
3. **Path endpoints are approach anchors,** never the interaction focus. The focus can sit inside a collider, for example a console on a desk.
4. **Check movement through `resolveMovement`** (or the shared queries), so that path following and manual movement agree. Don't re-implement collision.
5. **Treat transitions as data.** `map.transitions` gives regions and destinations. Automatic transitions are edge-triggered (`stepAutomaticTransitions`), so don't route paths that end inside an automatic region unless travel is intended.
6. **Spawns.** Use `map.spawns` (`default`, `entry`, `recovery`, `landmark`) for restore and fallback positions. All of them are validated as clear for the player footprint.

## Guarantees tested in `src/tests/worldContracts.test.ts`

- Geometry is deterministic and frozen, and identical across visual changes.
- Segment tests catch tunnelling through thin colliders and footprint grazing.
- Every live interaction has at least one reachable anchor.
- Conditional colliders invalidate the cache only when their condition changes.
