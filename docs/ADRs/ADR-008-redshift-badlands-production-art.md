# ADR-008: Redshift Badlands Production Art, Terrain & Environmental Storytelling

## Status
Accepted (2026-12-17)

## Context
Standing Wave Ranch achieved production visual quality through V2/V3 sprints (`feat/ranch-v2-environment`, `feat/ranch-v3-composition`), while Redshift Badlands (`src/content/maps/canyon.ts`) still used v1.0 procedural placeholders (`placeholder.mesa`, `placeholder.wall`, `placeholder.joshua-tree`, `placeholder.trailhead-gate`, flat rounded-rect paths). The `feat/redshift_assets` branch supplied 35 commissioned Cosmic Frontier Modernism assets including B1 geological briefs (all 5 mesas), B2 survey station briefs (3 distinct stations + unsampled/sampled state flags), B3 buried conduit discovery states, B4 Observatory Pass locked/active states, seamless sandstone/ochre terrain textures, and Badlands prop/flora sheets.

## Decision
- **Deterministic `@2x` Asset Pipeline (`scripts/prepare-canyon-art.py`):** Extract 50 production PNGs into `src/assets/art/canyon/` at exact `@2x` texel density (even integer dimensions, `<= 2048px`, transparent alpha edges verified against both light ochre and dark rust terrain, zero baked text or checkerboard matte). Seamless terrain tiles (`canyon-ground-rust`, `canyon-path-ochre`, `canyon-cliff-rim`) use toroidal crossfade blending (`512×512` → `256` world repeat).
- **Registry & Fallback Policy (`src/content/assets/canyonArt.ts`, `src/game/rendering/productionArt.ts`, `public/assets/manifest.json`):** Register all 50 assets in `ASSET_REGISTRY` with procedural fallbacks and full provenance so `spriteStandards.test.ts` and GUG-010 missing-artwork guarantees hold.
- **Renderer, Camera & HUD Parity (`src/game/rendering/worldRenderer.ts`, `src/game/FrontierScene.ts`, `src/ui/GameHud.tsx`, `src/app/App.tsx`):**
  - Paint feathered ochre organic trails (`organicPaths`) over the rust sandstone canyon floor plus seamlessly textured marbled cliff-rim perimeters (`canyon-cliff-rim`) with upper-left key-light inner shadows.
  - Extend object-type-specific contact shadows, wind sway (survey flags, Joshua trees, ocotillo, grasses), data-driven instrument/beacon/camp lantern glows, state-bound Observatory Pass active lamp glow, and drifting warm ochre dust motes to `canyon` (all honoring `reducedMotion`).
  - Enable the `[V]` Overview fitZoom toggle in Redshift Badlands so the full `1536×1024` canyon fits inside HUD-safe viewport bounds with zero landmark clipping.
- **Lore-Faithful Composition (`src/content/maps/canyon.ts`):** Preserve 100% of canonical V1 colliders, spawn, transitions, and interaction anchors (`worldMigration.test.ts`), while dressing each district to reflect `LORE-BIBLE.md` ("Field researchers and trail keepers; discovery, lost infrastructure, environmental archives"): northern sandstone arch behind North Spire Station, abandoned 2244 researcher radio camp in Red Butte's lee, Dry Wash Basin eroded creek bed with rusted culvert and bleached driftwood, trail-keeper survey cairns along junctions, Meridian relay dish/beacon leading into the buried conduit, and a stargazing telescope camp tucked into the eastern alcove.

## Consequences
- Redshift Badlands matches Standing Wave Ranch's Cosmic Frontier Modernism visual standard with zero remaining procedural placeholders.
- Every interactive landmark in the Badlands expresses live progression state diegetically (unsampled/sampled survey flags, hidden/exposed conduit mound, unlit/active Observatory Pass lantern).
- All 206+ Vitest invariants and Chromium E2E playthroughs remain 100% compatible.
