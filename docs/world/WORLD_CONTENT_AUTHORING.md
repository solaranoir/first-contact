# World Content Authoring (GUG-010)

Maps live in `src/content/maps/{ranch,canyon,observatory}.ts`. Each one is a `WorldMapInput` defined by `src/world/schemas.ts`. `src/content/maps/index.ts` parses and validates them on load, and `npm run test` fails on any diagnostic. The design rationale is in [ADR-006](../ADRs/ADR-006-world-geometry-and-rendering-separation.md).

## Coordinate conventions

| Convention | Rule |
| --- | --- |
| Units | World pixels. One tile is `TILE_SIZE` (32) px. Maps are `LOCATION_GEOMETRY.widthPx × heightPx`. |
| Axes | The origin is the top-left of the map. +x points east and +y points south. |
| Object `position` | The object's **ground-contact point**: where it meets the floor, usually the bottom-centre of its footprint. Depth sorting uses this point. |
| Collider `offset` | The **top-left** corner of the rectangle, relative to `position`. A 100×60 footprint whose base sits at `position` is `offset: { x: -50, y: -60 }`. |
| Visual `origin` | Normalized (0–1) point of the image placed at `position + offset`. Default `(0.5, 1)` means bottom-centre. |
| Interaction `focus`, anchor `position` | Relative to the object's `position`. |
| Transition `region`, spawn `position` | Absolute world coordinates. |
| Actor footprint | `PLAYER_FOOTPRINT` is 22×20 px, centred on the actor's ground point. Colliders are open, so touching an edge is allowed. |

## Common operations

**Add decoration with no collision.** Give the object a position and a visual, and leave out `colliders`:

```ts
{ id: 'ranch-cactus-3', position: { x: 500, y: 600 }, visuals: [{ assetId: 'placeholder.cactus', displaySize: { width: 24, height: 30 } }] }
```

**Add an obstacle.** Add one or more `colliders`. Several rectangles can be combined for L-shapes and gaps. An object with colliders but no visuals is an invisible barrier.

**Add ground decoration** (rugs, pads, decals). Set the visual's `layer: 'ground-detail'` so actors always draw above it.

**Add something tall that actors can walk behind** (a tree or tower).
- Keep the collider to the trunk or base only.
- Draw the parts that should cover the actor through `occlusion` with `behavior: 'fade-when-actor-behind'`, and give it a `region` that marks where the actor counts as behind.
- `PREVIEW_IRONWOOD` in `src/content/dev/geometryKitPreview.ts` is a working reference.

**Add or move an interaction.**
- Set `interactionId`. Keep existing IDs stable, because saves and domain commands refer to them.
- Set `focus`, where the marker and prompt appear.
- Add at least one approach `anchor` where the player stands to use it. It must be clear for the player footprint, inside the bounds and within `activationRange` of the focus.
- Use `activationRange` only when 48 px is wrong for that object.
- Link domain sources with `sourceId` or `postId`.

**Change the world when progress changes.**
- *Appearance:* add `stateBindings: [{ key: 'power-restored', target: 'visual' }]`, and the visual's painter receives the value. With `target: 'marker'`, the interaction marker reacts instead.
- *Walkable space:* add `activeWhen` to a collider, for example `{ key: 'cable-found', equals: false }`. The geometry revision changes only when that condition flips.
- *Allowed keys:* only declared `WORLD_STATE_KEYS` (`src/world/conditions.ts`) can be used. Unknown keys, a missing `arg` and impossible values are validation errors.

**Connect maps.** Add a `transitions[]` entry with a region, `destinationMapId`, `destinationSpawnId` and either:
- `activationMode: 'interaction'` plus an `interactionId`. Its single destination becomes the interaction's `targetLocation`.
- `activationMode: 'automatic'`, which fires once on entry. The domain still authorizes `TRAVEL`.

**Add a spawn.** Use `spawns[]` with a `purpose`. Each map has exactly one `default` spawn, which comes from `LOCATION_GEOMETRY`. Spawns must be clear for the player footprint.

**Control draw order.**
- `depth.layer` picks the layer.
- Inside `world-object`, objects sort by ground Y (`position.y + sortAnchor.y`).
- `sortOffset` nudges an object within its layer. For example, walls are at terrain +10 and the observatory window at terrain +5.
- Equal depths keep authoring order.

## Validation messages

Diagnostics name the map, object, component, reference and reason:

```text
map "ranch" › object "ranch-workshop" › interaction.anchors[0] (approach): anchor blocked for 22x20 actor footprint by ranch-workshop/ranch-workshop-body
map "canyon" › object "canyon-wall-n" › colliders.0.kind: unsupported collision shape "circle"; only "rectangle" is supported
map "ranch" › transitions (exit): destination spawn "ledge" not found in map "canyon"
```

## Debugging

Run `npm run dev` and open:
- `/?worldDebug=all`
- `/?worldDebug=collision,anchor,range` (categories: `bounds`, `visual`, `collision`, `depth`, `anchor`, `range`, `occlusion`, `spawn`, `transition`)

Press **F8** to toggle the overlay. Every overlay element has a text tag as well as a colour:
- `C` collider
- `A` anchor
- `O` occlusion
- `S` spawn
- `T` transition

The overlay can't receive input and is never included in production builds.
