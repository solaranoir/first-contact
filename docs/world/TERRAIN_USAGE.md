# Terrain usage (GUG-038, GUG-048)

How the ground, paths, decals and transitions are used on each map: the seamless textures, where the decals sit, how strong they are, and on which render layer. Numbers are read from the shipped map definitions (`src/content/maps/*.ts`) and are checked by `src/tests/terrainCoverage.test.ts`: every map must have a registered ground texture and organic paths or a path texture.

**Layers.** Ground textures and paths draw on the `terrain` layer (LAYER_BASE 100). Decals draw on `ground-detail` (500), above the terrain and below every world object, so they never cover a prop or an actor. Decals are visual only: they never change a collider, a walkable area or an interaction. Opacity is `visuals[].opacity`; sizes are world units (display size, PNG exactly 2×).

**Fallback.** If a ground texture fails to load, the map draws its flat ground colour plus soft overlapping ellipses of the alternate ground colour (`src/game/rendering/groundVariation.ts`: fixed hash, so it looks the same every time, alpha 0.12–0.24). The v1.0 repeated squares are gone on every map.

## Seamless textures

| Map | Ground texture | Repeat | Opacity | Path texture | Repeat | Opacity | Path shapes |
|---|---|---|---|---|---|---|---|
| Ranch | `ground-sand` | 256 | 0.6 | `path-dirt` | 256 | 0.78 | 8 organic (splines and courtyards) plus 1 rectangle fallback |
| Badlands | `canyon-v3-ground` | 256 | 0.98 | `canyon-v3-trail` | 256 | 0.88 | 6 organic (splines and courtyards) plus 6 rectangle fallback |
| Observatory | `obs-floor` | 256 | 1 | `obs-walkway` | 48 | 0.92 | 3 rectangles (steel deck, square corners, hazard edging) |

Ground textures are seamless and low contrast, so the props stay readable on top. The ranch sand is drawn at 0.6 so the flat ground colour stays in the mix; the ranch path dirt is desaturated compacted earth (ADR-008, approved in A-3).

## Ranch

| Decal family | Assets | Placed | Size (world units) | Opacity |
|---|---|---|---|---|
| Drifted sand (R14) | `v3-sand-a`, `v3-sand-b`, `v3-sand-c` | 6 | 96×64 | 0.42–0.48 |
| Gravel scatter (R14) | `v3-gravel-a`, `v3-gravel-b`, `v3-gravel-c` | 5 | 48×32 | 0.54–0.62 |
| Footprints (R14) | `v3-footprints-a`, `v3-footprints-b`, `v3-footprints-c` | 4 | 32×64 | 0.62–0.72 |
| Workshop apron | `v3-workshop-apron` | 1 | 160×96 | 0.88 |
| Landing pad | `landing-pad` | 1 | 310×130 | 1 |
| Cable and hose runs (R13) | `kit-cable-run-b`, `v3-conn-elec-a`, `v3-conn-elec-elbow`, `kit-cable-run-a`, `kit-cable-run-corner`, `kit-cable-coil`, `v3-conn-hose-elbow`, `v3-conn-hose-a` | 11 | 104×27, 18×14, 20×14, 24×10, 34×20, 78×20, 96×22 | 1 |
| Ground patches and light (R13) | `kit-light-dome`, `kit-ground-patch-b`, `kit-ground-patch-a` | 3 | 26×13, 62×18, 68×19 | 1 |

## Badlands

| Decal family | Assets | Placed | Size (world units) | Opacity |
|---|---|---|---|---|
| Landing clearing and leg marks | `canyon-v3-clearing`, `canyon-v2-leg-marks` | 2 | 224×96, 280×120 | 0.8–0.88 |
| Sediment (B9) | `canyon-v3-sediment-rocky`, `canyon-v3-sediment-broad`, `canyon-v3-sediment-drift` | 7 | 200×100, 220×104, 240×100 | 0.62–0.78 |
| Dry washes (B9) | `canyon-v3-wash-long`, `canyon-v3-wash-fork`, `canyon-v3-wash-bend` | 3 | 180×132, 200×132, 210×80 | 0.9–0.94 |
| Transition pieces (B9) | `canyon-v3-trans-sweep`, `canyon-v3-trans-channel`, `canyon-v3-trans-slope` | 3 | 144×88, 144×92, 152×92 | 0.52–0.76 |
| Footprints, cable runs | `v3-footprints-a`, `kit-cable-run-b`, `v3-conn-elec-a` | 5 | 24×10, 32×64, 78×20 | 0.42–0.86 |

## Observatory

| Decal family | Assets | Placed | Size (world units) | Opacity |
|---|---|---|---|---|
| Drifted sand (T3) | `obs-sand-b`, `obs-sand-a`, `obs-sand-c` | 3 | 88×55, 96×46 | 0.7–0.9 |
| Scuff patches (T5) | `obs-scuff-patch`, `obs-scuff-grid` | 3 | 112×44, 96×44 | 0.45–0.55 |
| Wall-base grime (T6) | `obs-grime-north`, `obs-grime-south`, `obs-grime-rust`, `obs-grime-side` | 22 | 188×20, 188×22, 22×112 | 0.9 |
| Floor hatch | `obs-floor-hatch` | 1 | 72×36 | 1 |
| Feeder cable (I4, two states) | `obs-feeder-broken`, `obs-feeder-spliced` | 2 | 160×36 | 1 |
| Light: window and lamp pools | `obs-window-light`, `obs-light-pool-medium`, `obs-light-pool-large` | 6 | 144×64, 240×108, 88×41 | 0.4–0.55 |
| Emergency glow (dormant only) | `obs-emergency-glow` | 2 | 96×35 | 0.8 |

## Using a decal

1. Put it on the `ground-detail` layer with a reasonable opacity (ranch and Badlands ground decals sit at 0.4–0.9; observatory grime at 0.9, scuffs at 0.45–0.55).
2. Vary the variants (`-a`, `-b`, `-c`) and the opacity between placements, so no two neighbours repeat.
3. Never put a decal where it would read as a walkable change: decals don't change walkability.
4. Register the asset (`src/content/assets/*Art.ts`), keep it at exactly 2× density, and record approval in `docs/design-bible/ASSET-APPROVAL.md`.
