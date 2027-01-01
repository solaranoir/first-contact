# Redshift Observatory art integration (GUG-046)

In engine since 2026-12-22, **approved by the owner 2026-12-31** (A-6 in `docs/design-bible/ASSET-APPROVAL.md`). All assets are registered at status `approved` in `src/content/assets/observatoryArt.ts`. Each has a procedural fallback. Where each decal sits and how strong it is: `docs/world/TERRAIN_USAGE.md`.

- **Originals:** `docs/design-bible/reference/observatory/`.
- **Runtime textures:** `src/assets/art/observatory/`, made by `npm run art:observatory` at exactly 2× display size.

## Status against the #46 minimal asset list

| # | Asset | Status | Runtime file | Notes |
|---|---|---|---|---|
| T1 | Floor | In engine | `obs-floor` | Slate deck plates, 256 repeat. |
| T2 | Walkway | In engine | `obs-walkway` | Plain plate from between the crosswalk's hazard stripes. It's a 48 × 256 repeat, with the horizontal wrap cross-faded. The hazard edging is drawn by `terrain.pathEdge`, with square corners from `pathCornerRadius`. |
| T3 | Drifted sand decal | In engine | `obs-sand-a`, `-b`, `-c` | Three drifts inside the airlock. The sheet's cream matte is keyed out by the prep script (colour-to-alpha). |
| T4 | Cable trench | Deferred, not required | — | Decoration only. The story needs just the severed feeder cable (I4, in engine) and the replacement cable in the salvage crate. Can be requested later. |
| T5 | Scuff decal | In engine | `obs-scuff-patch`, `obs-scuff-grid` | At the console, junction and relay approaches (keyed). |
| T6 | Wall-base transition | In engine | `obs-grime-north`, `-south`, `-side`, `obs-grime-rust` | Grey grime along every wall base; rust-red sand along the airlock wall. |
| S1 | North wall with moon window | In engine | `obs-wall-north` | West of the window: inside corner, utility wall, wall station. East of it: the structure atlas lamp module and star panel, so nothing is mirrored any more. The window is now visible; v1.0 drew it beneath the wall. |
| S2 | South wall with airlock | In engine | `obs-wall-south` | Guard-rail halves either side of the airlock portal. |
| S3 | Side walls | In engine | `obs-wall-side` | The purpose-drawn steel wall strip, one 520 px repeat tiled down the wall; the east wall is flipped. |
| S4 | Pillars, north pair | In engine | `obs-pillar-north` | Structure atlas narrow column, 96 wide as its footprint. |
| S5 | Pillars, south pair | In engine | `obs-pillar-south` | Structure atlas buttressed column, 128 wide as its footprint. |
| I1 | Telemetry console | In engine | `obs-console-dark`, `obs-console-powered` | Swaps on `power-restored`. The batch 1 console is superseded: it had lettering baked in. |
| I2 | Power junction | In engine | `obs-junction-damaged`, `obs-junction-repaired` | From the O3 power components sheet; swaps on `power-restored`. |
| I3 | Relay rack | In engine (both states) | `obs-relay-rack`, `obs-relay-rack-online` | A matched pair: loose cables and dim lights until the relay is solved (new `relay-solved` state key), then seated cables and amber lights. It replaces the first rack, so the A/B/C letters are gone. |
| I4 | Feeder cable run | In engine (one piece) | `obs-feeder-broken`, `obs-feeder-spliced` | One straight horizontal section south of the junction, cut until power is restored and spliced after. A decal with no footprint; it looks raised, so it may want one (owner decision). The vertical and corner pieces are cut but not placed. |
| I5 | Star chart | In engine | `obs-star-chart` | — |
| I6 | Salvage crate | In engine | `obs-equipment-cases` | O5 transit cases. |
| P1 | Storage crates | In engine | `obs-toolbox` | O5 open repair toolbox, replacing the crate placeholder. |
| E1 | Exterior | In engine (Badlands) | `obs-exterior-dark`, `obs-exterior-lit` | At three-quarter scale on the crest above Observatory Pass, behind the right-hand pass wall; lit once power is restored. No collider. |
| — | Telescope | In engine | `obs-telescope` | Owner-approved addition, aimed at the moon window. |
| — | Furniture | In engine | `obs-utility-shelf`, `obs-workbench`, `obs-trolley` | O4, against the walls of the west and east bays. |
| — | Small props | In engine | `obs-diagnostic-instrument`, `obs-cable-bundle` | The cable bundle shows only until power is restored. |
| — | Fixtures | In engine | `obs-emergency-light`, `obs-floor-hatch` | Emergency lights on both side walls, and a floor hatch in the south-east. |
| — | Emergency glow | In engine | `obs-emergency-glow` | Red floor pools under both emergency lights, dormant state only. |
| — | Light | In engine | `obs-window-light`, `obs-light-pool-large`, `obs-light-pool-medium` | Daylight from the moon window always; lamp pools only once power is restored (keyed). |
| — | Battery bank | In engine | `obs-battery-dark`, `obs-battery-lit` | From the O3 sheet, beside the junction. It shows the "Battery" in the power circuit. The dark state is derived by dimming the amber cells. |

## Layout changes
Recorded in `APPROVED_MIGRATIONS` in `src/tests/worldMigration.test.ts`:

- **Telescope:** approved 2026-12-22. A 40 × 16 footprint at (330, 190).
- **Approved 2026-12-31:** footprints for the star chart table (80 × 22), relay rack (48 × 22), power junction (36 × 14), battery bank (64 × 16), salvage crate (40 × 12), utility shelf (64 × 14), workbench (72 × 14) and trolley (36 × 12). Without them the player would walk through the art. Interaction anchors are unchanged and still reachable, and both full-ending traversals still pass.

## Not placed yet
- **Cable coil:** the Shielded Feeder Cable item, for an inventory icon or pickup.
- **Conduits and floor channel:** for I4 and T4.
- **Other relay racks:** the green routed rack (asset sheet 1) and the faulty/repaired pair are not used; the fault/online pair matches the room's materials and keeps amber for power.
- **Exteriors not placed:** the painted pair (asset sheet 1) and the unlit sandstone blueprint, kept for the map screen or location card.
- **Weathered wall tile:** drawn at an angle, not the game's view.
- **Square and long wall panels** (asset sheet 1): front faces, so neither works as a top-view side wall (S3) or a floor-edge strip (T6).
- **Signal workstation:** decoration, waiting for an approved spot.
- **O5 notebook and rolled star charts:** for the journal, not the room.

## Not used from batch 1
`obs-wall-panel-night-window` shows night outside its windows, while the moon window shows day, so the two can't share a wall. `obs-wall-corners-mixed` is kept for later corner work.
