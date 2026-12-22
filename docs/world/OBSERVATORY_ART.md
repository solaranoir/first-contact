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
| S1 | North wall with moon window | In engine | `obs-wall-north` | Composed of the inside corners, utility wall, wall station and moon window. The east half mirrors the west, so its lighting is reversed. The window is now visible; v1.0 drew it beneath the wall. |
| S2 | South wall with airlock | In engine | `obs-wall-south` | Guard-rail halves either side of the airlock portal. |
| S3 | Side walls | Derived | `obs-wall-side` | The utility wall's steel post repeated down the wall; the east wall is flipped. Replace when S3 is drawn. |
| S4 | Pillars, north pair | In engine (plinth derived) | `obs-pillar-north` | The pillar art is far narrower than the 96-unit footprint, so it stands on a plinth built from its own base. |
| S5 | Pillars, south pair | Derived | `obs-pillar-south` | The S4 pillar on a 128-unit plinth. |
| I1 | Telemetry console | In engine | `obs-console-dark`, `obs-console-powered` | Swaps on `power-restored`. The batch 1 console is superseded: it had lettering baked in. |
| I2 | Power junction | In engine | `obs-junction-damaged`, `obs-junction-repaired` | From the O3 power components sheet; swaps on `power-restored`. |
| I3 | Relay rack | In engine (one state) | `obs-relay-rack` | Fault state only; the routed state is still needed on the same canvas. |
| I4 | Feeder cable run | Not yet | — | The O3 sheet's conduits and floor channel are in the reference folder; the run's route and its broken and spliced states still need designing. |
| I5 | Star chart | In engine | `obs-star-chart` | — |
| I6 | Salvage crate | In engine | `obs-equipment-cases` | O5 transit cases. |
| P1 | Storage crates | In engine | `obs-toolbox` | O5 open repair toolbox, replacing the crate placeholder. |
| E1 | Exterior | Reference only | — | O7.01. |
| — | Telescope | In engine | `obs-telescope` | Owner-approved addition, aimed at the moon window. |
| — | Furniture | In engine | `obs-utility-shelf`, `obs-workbench`, `obs-trolley` | O4, against the walls of the west and east bays. |
| — | Small props | In engine | `obs-diagnostic-instrument`, `obs-cable-bundle` | The cable bundle shows only until power is restored. |
| — | Fixtures | In engine | `obs-emergency-light`, `obs-floor-hatch` | Emergency lights on both side walls, and a floor hatch in the south-east. |
| — | Light | In engine | `obs-window-light`, `obs-light-pool-large`, `obs-light-pool-medium` | Daylight from the moon window always; lamp pools only once power is restored (keyed). |
| — | Battery bank | In engine | `obs-battery-dark`, `obs-battery-lit` | From the O3 sheet, beside the junction. It shows the "Battery" in the power circuit. The dark state is derived by dimming the amber cells. |

## Layout changes
Recorded in `APPROVED_MIGRATIONS` in `src/tests/worldMigration.test.ts`:

- **Telescope:** approved 2026-12-22. A 40 × 16 footprint at (330, 190).
- **Proposed for approval:** footprints for the star chart table (80 × 22), relay rack (48 × 22), power junction (36 × 14), battery bank (64 × 16), salvage crate (40 × 12), utility shelf (64 × 14), workbench (72 × 14) and trolley (36 × 12). Without them the player would walk through the art. Interaction anchors are unchanged and still reachable, and both full-ending traversals still pass.

## Not placed yet
- **Cable coil:** the Shielded Feeder Cable item, for an inventory icon or pickup.
- **Conduits and floor channel:** for I4 and T4.
- **Signal workstation:** decoration, waiting for an approved spot.
- **O5 notebook and rolled star charts:** for the journal, not the room.

## Not used from batch 1
`obs-wall-panel-night-window` shows night outside its windows, while the moon window shows day, so the two can't share a wall. `obs-wall-corners-mixed` is kept for later corner work.
