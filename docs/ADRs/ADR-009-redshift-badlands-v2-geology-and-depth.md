# ADR-009: Redshift Badlands V2 — Continuous Geology, Muted Terrain & 3-Layer Depth

- **Status:** Accepted
- **Date:** 2026-12-18
- **Branch:** `feat/redshift-badlands-v2` (built on `feat/redshift-badlands`)
- **Context:** Redshift Badlands V1 replaced placeholder geometry with production B1–B4 artwork, but design review identified key environmental composition issues: overly saturated marbled red terrain, a visible dark rectangular 64px perimeter arena border, isolated floating mesas, a Ranch concrete landing pad traveling with the Wayfarer, uniform survey stations surrounded by distracting non-interactive camps/dishes, a constructed southern road into the dry wash, and flat single-plane elevation.

## Decision

1. **B8.01–B8.14 Asset Pipeline (`scripts/prepare-canyon-v2.py`):**
   - Extract all 34 commissioned V2 environmental assets plus an expedition-scaled `canyon-wayfarer-ship.png` (`512×352` @2x → `256×176` world) into `src/assets/art/canyon/` at exact 2× texel density with flood-fill alpha cleanup and strict neighbor-fragment masking.
   - Register all 35 assets in `src/content/assets/canyonArt.ts`, `src/game/rendering/productionArt.ts`, and `public/assets/manifest.json`.
2. **Muted Dusty Terracotta Terrain & Natural Trail Breakup (`worldRenderer.ts` & `FrontierScene.ts`):**
   - Replace the saturated rust base tile with desaturated, softened dusty terracotta (`art.canyon-v2-ground`) and match Phaser's canyon camera backdrop (`#BA8567`) so Overview mode continues desert terrain beyond bounds without a dark rectangular frame.
   - Composite organic exposed stratified sandstone patches (`art.canyon-v2-sandstone`) and darker geological sediment collars immediately beneath all five B1 mesas directly into the cached terrain canvas.
   - Remove the 64px `art.canyon-cliff-rim` rectangular border and `strokeRect` frame completely.
   - Add deterministic irregular rocky edge breakup (`paintCanyonTrailBreakup`) along weathered pale sandstone trails (`art.canyon-v2-trail`).
3. **Continuous Geological Composition (`canyon.ts`):**
   - Conceal invisible perimeter colliders (`canyon-wall-n/s/w/e`, preserved unchanged) using overlapping natural cliff extensions (`B8.06`), cliff terminations/corners (`B8.07`), low sandstone shelves (`B8.08`), and talus aprons (`B8.05`).
   - Connect West Mesa westward, South Rim south/west, Iron Wall east/south, East Spire to stepped eastern ridges, and wrap Observatory Pass with flanking canyon walls (`B8.12`), while keeping Red Butte isolated as the central landmark with a broader talus field.
4. **Informal Wayfarer Clearing & Expedition Scale:**
   - Replace `art.landing-pad` with disturbed sediment clearing (`B8.10`), circular landing-leg impression overlays (`B8.11`), and `art.canyon-wayfarer-ship` (`256×176` world) so surrounding mesas dominate visually.
5. **Curated Survey Identities, Natural Dry Wash & 3-Layer Occlusion:**
   - Remove distracting non-interactive camps, relay dish, beacon tower, and wind vane (`canyon-radio-camp`, `canyon-stargaze-camp`, `canyon-sat-relay`, `canyon-wind-vane`, `canyon-beacon-tower`).
   - Differentiate North Spire (sheltered arch survey), Ironwood Ridge (exposed open-bearing survey with clear sightlines), and Dry Wash Basin (tucked against South Rim with culvert, rockfall, and chained flat `B8.09` dry-wash ground channels replacing the southern painted trail).
   - Add five foreground overhanging rock occluders (`B8.13`, `fade-when-actor-behind`, `minimumOpacity: 0.46`) and subtle horizontal wind-gust dust wisps (disabled under `reducedMotion`).

## Consequences

- **Zero gameplay or collision regression:** All canonical V1 colliders, spawn `(160, 512)`, interactable anchors, transitions, and navigation grids remain identical (`worldMigration.test.ts`, `traversal.spec.ts`).
- **Sprite standards preserved:** All 35 new assets pass exact 2× texel density and provenance checks (`spriteStandards.test.ts`).
