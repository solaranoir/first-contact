# Redshift Observatory art integration (GUG-046)

First batch in engine for the owner's review, 2026-12-22. All assets are registered at status `in-engine-review` in `src/content/assets/observatoryArt.ts`. Each has a procedural fallback.

- **Originals:** `docs/design-bible/reference/observatory/`.
- **Runtime textures:** `src/assets/art/observatory/`, made by `npm run art:observatory` at exactly 2× display size.

## Status against the #46 minimal asset list

| # | Asset | Status | Runtime file | Notes |
|---|---|---|---|---|
| T1 | Floor | In engine | `obs-floor` | Slate deck plates, 256 repeat. |
| T2 | Walkway | In engine | `obs-walkway` | Plain plate from between the crosswalk's hazard stripes. It's a 48 × 256 repeat, with the horizontal wrap cross-faded. The hazard edging is drawn by `terrain.pathEdge`, with square corners from `pathCornerRadius`. |
| T3 | Drifted sand decal | In engine | `obs-sand-a`, `-b`, `-c` | Three drifts inside the airlock. The sheet's cream matte is keyed out by the prep script (colour-to-alpha). |
| T4 | Cable trench | Not yet | — | The O3 floor cable channel, together with I4. |
| T5 | Scuff decal | In engine | `obs-scuff-patch`, `obs-scuff-grid` | At the console, junction and relay approaches (keyed). |
| T6 | Wall-base transition | Not yet | — | — |
| S1 | North wall with moon window | In engine | `obs-wall-north` | West of the window: inside corner, utility wall, wall station. East of it: the structure atlas lamp module and star panel, so nothing is mirrored any more. The window is now visible; v1.0 drew it beneath the wall. |
| S2 | South wall with airlock | In engine | `obs-wall-south` | Guard-rail halves either side of the airlock portal. |
| S3 | Side walls | Derived | `obs-wall-side` | The utility wall's steel post repeated down the wall; the east wall is flipped. The structure atlas wall strip was tried and rejected: it is a front face, not the top view a side wall needs. |
| S4 | Pillars, north pair | In engine | `obs-pillar-north` | Structure atlas narrow column, 96 wide as its footprint. |
| S5 | Pillars, south pair | In engine | `obs-pillar-south` | Structure atlas buttressed column, 128 wide as its footprint. |
| I1 | Telemetry console | In engine | `obs-console-dark`, `obs-console-powered` | Swaps on `power-restored`. The batch 1 console is superseded: it had lettering baked in. |
| I2 | Power junction | In engine | `obs-junction-damaged`, `obs-junction-repaired` | From the O3 power components sheet; swaps on `power-restored`. |
| I3 | Relay rack | In engine (one state) | `obs-relay-rack` | Fault state only; the routed state is still needed on the same canvas. |
| I4 | Feeder cable run | In engine (one piece) | `obs-feeder-broken`, `obs-feeder-spliced` | One straight horizontal section south of the junction, cut until power is restored and spliced after. A decal with no footprint; it looks raised, so it may want one (owner decision). The vertical and corner pieces are cut but not placed. |
| I5 | Star chart | In engine | `obs-star-chart` | — |
| I6 | Salvage crate | In engine | `obs-equipment-cases` | O5 transit cases. |
| P1 | Storage crates | In engine | `obs-toolbox` | O5 open repair toolbox, replacing the crate placeholder. |
| E1 | Exterior | Ready, not placed | `obs-exterior-dark`, `obs-exterior-lit` | The building alone, unlit and lit, registered on one canvas (origin 0.5, 0.94; 192 × 148 units). The unlit version still has a lit lamp over the door. Placing it on the Badlands map is GUG-048: the only space north of the pass gate is the north-east canyon wall. |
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
- **Proposed for approval:** footprints for the star chart table (80 × 22), relay rack (48 × 22), power junction (36 × 14), battery bank (64 × 16), salvage crate (40 × 12), utility shelf (64 × 14), workbench (72 × 14) and trolley (36 × 12). Without them the player would walk through the art. Interaction anchors are unchanged and still reachable, and both full-ending traversals still pass.

## Not placed yet
- **Cable coil:** the Shielded Feeder Cable item, for an inventory icon or pickup.
- **Conduits and floor channel:** for I4 and T4.
- **Relay rack, routed (green) state:** not used. It is a different drawing from the in-game fault rack (different frame, no A/B/C plates), so swapping between them would look like a different object. It matches the amber rack in the structure atlas instead.
- **Square and long wall panels** (asset sheet 1): front faces, so neither works as a top-view side wall (S3) or a floor-edge strip (T6).
- **Signal workstation:** decoration, waiting for an approved spot.
- **O5 notebook and rolled star charts:** for the journal, not the room.

## Not used from batch 1
`obs-wall-panel-night-window` shows night outside its windows, while the moon window shows day, so the two can't share a wall. `obs-wall-corners-mixed` is kept for later corner work.
