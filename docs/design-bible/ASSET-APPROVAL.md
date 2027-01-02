# Asset approval checklist
Asset ID / version / issue / reviewer / date / status:
- [ ] Provenance and usage rights recorded.
- [ ] Matches approved palette, material vocabulary, perspective and light direction.
- [ ] Readable silhouette and appropriate detail at gameplay scale.
- [ ] Transparent edges clean; no baked background, text or unintended border.
- [ ] Source and runtime dimensions recorded; aspect ratio preserved.
- [ ] Ground registration and render layer recorded.
- [ ] State variants and split layers align.
- [ ] Geometry and interactions remain independent; stable IDs preserved.
- [ ] In-engine screenshot on relevant terrain attached.
- [ ] Interaction, contrast, reduced motion and visibility checked where applicable.
- [ ] Performance and regression evidence recorded where applicable.
- [ ] Art, technical and gameplay reviewers approve; coordinator records final decision.

Exceptions: describe rule, rationale, affected assets, mitigation, approver and expiry/review date.

## Approval records

### A-1: cowgirl sprites (GUG-040)
| Field | Value |
|---|---|
| Asset IDs | `art.cowgirl-{rust,sage,orbit}-{south,east,north,west}` (12 sprites) |
| Version | PR #122, prepared by `scripts/prepare-ranch-art.mjs` |
| Issue | GUG-040 (#40) |
| Reviewer | Art director (repository owner) |
| Date | 2026-12-20 |
| Status | **Approved** in engine |

- [x] Provenance and usage rights recorded: `src/content/assets/characterArt.ts` and `public/assets/manifest.json`. Source: approved R2 turnaround and its jacket edits `r2-cowgirl-sage.png` and `r2-cowgirl-orbit.png`.
- [x] Palette, perspective and light direction match R2. The sage and orbit jackets carry the E-3 colours.
- [x] Readable at gameplay scale: checked at 1× (Badlands) and 1.5× (ranch).
- [x] Transparent edges clean. The painted ground line is removed in the pipeline.
- [x] Source 44×92, runtime 22×46 (exactly 2×, S-5). Aspect ratio preserved.
- [x] Ground registration: soles 6.56 below the actor position (the v1.0 line). The sprite draws on the actor layer with the S-9 contact shadow beneath.
- [x] Variants align: all three jackets share one crop per direction. West is drawn, not mirrored (S-8).
- [x] Geometry and interactions unchanged. The occlusion box and Overview ring are derived from the sprite.
- [x] In-engine screenshots: `docs/screenshots/11-ranch-v3-closeup.png`, `13-badlands-exploration.png`, plus PR #122 review.
- [x] Reduced motion is unchanged: walk bob and breathing stop. The hat badge is shown legibly on the Pack ranger card.
- [x] Regression evidence: unit tests and Playwright suites listed in PR #122.
- [x] Approved by the art director. Coordinator decision recorded here.

Open, outside this approval: the 22-unit width against S-4's 40-wide canvas (REPOSITORY-REVIEW D-10).

### A-2: Scout sprites (GUG-041)
| Field | Value |
|---|---|
| Asset IDs | `art.scout-{front,right,back,left}` (4 sprites) |
| Version | PR #116 (ranch V3), prepared by `scripts/prepare-ranch-v3.py` |
| Issue | GUG-041 (#41) |
| Reviewer | Art director (repository owner) |
| Date | 2026-12-23 |
| Status | **Approved** in engine |

- [x] Provenance and usage rights recorded: `src/content/assets/ranchArt.ts`. Source: the approved R3 Scout turnaround.
- [x] Identity (bible §8): orange-and-white Brittany spaniel, floppy ears, red bandana and harness with its pack. The GUG-050 portraits were checked against these sprites.
- [x] Readable at gameplay scale on the ranch, Badlands and observatory floors.
- [x] Source 72×56, runtime 36×28 (exactly 2×, S-5). Aspect ratio preserved.
- [x] Ground registration: origin at 0.92 of the height (paws), on the actor layer with the 24×7 contact shadow beneath.
- [x] Directions: four drawn views. Names stay front/right/back/left (not the S-10 south/east/north/west); renaming is left to GUG-043's frames.
- [x] Geometry and companion behaviour unchanged: Scout's follow and footprint (GUG-011) don't depend on the sprite.
- [x] Reduced motion: breathing, tail sway and trot bounce stop (`characterMotion.ts`).
- [x] In-engine screenshots: `docs/screenshots/11-ranch-v3-closeup.png`, `13-badlands-exploration.png`.
- [x] Approved by the art director on 2026-12-23. Coordinator decision recorded here.

Open, outside this approval: the 36-unit width against S-4's 34-wide Scout canvas. Behaviour states (sniff, sit, sleep, excited) are GUG-043.

### A-3: ranch ground decals and path colour (GUG-038, GUG-048)
| Field | Value |
|---|---|
| Asset IDs | `art.v3-sand-{a,b,c}`, `art.v3-gravel-{a,b,c}`, `art.v3-footprints-{a,b,c}` (the R14 decal atlas), `art.v3-workshop-apron`, and the ranch path colour (desaturated compacted earth over R12) |
| Version | PR #115 (ranch V2, ADR-007) and PR #116 (ranch V3, ADR-008), `scripts/prepare-ranch-v3.py` |
| Issue | GUG-038 (#38), GUG-048 (#48) |
| Reviewer | Art director (repository owner) |
| Date | 2026-12-31 |
| Status | **Approved** in engine |

- [x] Provenance and usage rights recorded: `src/content/assets/ranchArt.ts`. Source: `docs/design-bible/reference/r14-desert-ground-decals.png`.
- [x] Usage recorded: layer, size and opacity for every placement are in `docs/world/TERRAIN_USAGE.md`.
- [x] Decals are visual only, on the `ground-detail` layer: no collider, walkability or interaction changes.
- [x] Exactly 2× density (enforced by `spriteStandards.test.ts`).
- [x] **Path colour:** the desaturation in #116 changed the R12 path colour signed off in GUG-037 (#37). The owner approves the desaturated compacted-earth colour as the ranch path colour. This closes the drift flagged in the #38 and #48 comments.
- [x] Regression evidence: PR #115 and #116 test runs; both full-ending traversals pass.
- [x] Approved by the art director. Coordinator decision recorded here.

### A-4: Badlands terrain and asset set (GUG-038, GUG-045, GUG-048)
| Field | Value |
|---|---|
| Asset IDs | the B9 set: `art.canyon-v3-*` (ground, trail, clearing, sediment, wash, transition pieces, escarpments, stations), `art.canyon-v4-*` (pass walls, foreground frames, survey rigs), and the earlier `art.canyon-*` and `art.canyon-v2-*` pieces still in use (112 registered assets, all referenced by the map) |
| Version | PRs #117, #118, #119, #120 (ADR-009, ADR-010), `scripts/prepare-canyon-*.py` |
| Issue | GUG-038 (#38), GUG-045 (#45), GUG-048 (#48) |
| Reviewer | Art director (repository owner) |
| Date | 2026-12-31 |
| Status | **Approved** in engine |

- [x] Provenance and usage rights recorded: `src/content/assets/canyonArt.ts`.
- [x] Covers the #45 criteria: layered canyon walls (cliff extensions and ends, escarpments, shelves, occluders), geological features (talus, sediment, washes, the arch pass), vegetation (flora, yucca, grass, driftwood) and abandoned equipment (stations, data cases, conduit, survey rigs).
- [x] Usage recorded in `docs/world/TERRAIN_USAGE.md`.
- [x] No unreferenced assets: every registered Badlands asset is used by the map, so the earlier unused set is gone.
- [x] Colliders unchanged: the perimeter colliders are preserved (ADR-009).
- [x] Approved by the art director. Coordinator decision recorded here.

### A-5: ranch buildings and the Wayfarer (GUG-039)
| Field | Value |
|---|---|
| Asset IDs | `art.ranch-cabin` (R4), `art.wayfarer-ship` and `art.landing-pad` (R5), `art.workshop` (R7), `art.greenhouse` (R8), and the Badlands `art.canyon-wayfarer-ship` |
| Version | GUG-036 reference art (approved 2026-12-17, `GUG-036-ART-BRIEF.md`), in engine via PR #116 |
| Issue | GUG-039 (#39) |
| Reviewer | Art director (repository owner) |
| Date | 2026-12-31 |
| Status | **Approved** in engine |

- [x] Provenance and usage rights recorded: `src/content/assets/ranchArt.ts`, `canyonArt.ts`.
- [x] Geometry and interactions stay independent of the art: each building has its own collision footprint, and interaction anchors are separate map entries (the art can be replaced without changing either).
- [x] Footprints and anchors unchanged from v1.0, except the Wayfarer's approved move (A-migrations in `worldMigration.test.ts`, GUG-037).
- [x] Approved by the art director. Coordinator decision recorded here.

### A-6: Redshift Observatory asset set (GUG-046, GUG-048)
| Field | Value |
|---|---|
| Asset IDs | all 43 `art.obs-*` assets, including both states of the console, junction, relay rack and feeder cable, and the lit and dark exterior |
| Version | PRs #131 and #132, `scripts/prepare-observatory-art.mjs` |
| Issue | GUG-046 (#46), GUG-048 (#48) |
| Reviewer | Art director (repository owner) |
| Date | 2026-12-31 |
| Status | **Approved** in engine (status `approved` in `observatoryArt.ts`) |

- [x] Provenance and usage rights recorded: `src/content/assets/observatoryArt.ts`; originals in `docs/design-bible/reference/observatory/`.
- [x] The design brief is `OBSERVATORY-DESIGN-BRIEF.md`; the asset-by-asset status is `docs/world/OBSERVATORY_ART.md`.
- [x] Terrain is integrated (floor and walkway textures, sand, scuff and wall-base decals); usage in `docs/world/TERRAIN_USAGE.md`.
- [x] Exactly 2× density (enforced by `spriteStandards.test.ts`); no baked text (the batch 1 console was replaced for lettering).
- [x] **Footprints approved:** star chart table, relay rack, battery bank, power junction, salvage crate, utility shelf, workbench and instrument trolley (`APPROVED_MIGRATIONS`, observatory). Interaction anchors are unchanged and reachable, and both full-ending traversals pass.
- [x] **T4 (floor cable trench) is not delivered and not required.** The story needs only the severed feeder cable at the junction (I4, both states) and the replacement cable in the salvage crate. It is recorded as deferred, not requested.
- [x] Approved by the art director. Coordinator decision recorded here.
