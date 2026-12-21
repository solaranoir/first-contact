# ADR-008: Standing Wave Ranch V3 Environmental Composition, R2/R3 Character Restoration & 3-Mode Camera

## Status
Accepted (2026-12-17)

## Context
Following the V2 ranch environment sprint (`feat/ranch-v2-environment`), a design critique identified 16 targeted improvements needed to move Standing Wave Ranch from a recognizable ranch to a lived-in home:
1. **P0 Integration:** Restore the approved illustrated R2 Cowgirl and R3 Scout turnaround artwork (replacing the procedural pixel-art fallbacks), ensure sprite scale/filtering integrity (`@2x` texel density, `32×48` cowgirl and `36×28` Scout), prevent HUD overlap on objective landmarks, and fit all landmarks inside Overview mode without clipping the Wayfarer, workshop, or southern entrance gate.
2. **P1 Environmental Composition:** Break up the radial asterisk path hub around spawn into a clear hierarchy of routes (gate-to-cabin spine, workshop-to-Wayfarer equipment route, homestead-to-greenhouse garden trail, cabin-to-mast radio service trail), consolidate radio yard equipment with terminated cable runs, arrange the 4 greenhouse planting beds into a framed 2×2 kitchen garden, ground the workshop tools on a worn maintenance apron, clear the Wayfarer landing pad perimeter with balanced guidance lights and a designated cargo loading area, tuck the Ironwood bench deeper beneath the canopy, and relocate Scout's bowl to the cabin porch.
3. **P2 Visual Refinement:** Replace uniform elliptical contact shadows with object-type-specific shadows, desaturate dirt paths into boot-worn compacted earth, layer subtle low-opacity gravel/sand/footprint terrain decals while preserving open desert space, and add restrained ambient life (greenhouse vent fan rotation, alternating pad lights, radio equipment amber pulses, character breathing/blinking/tail sway).

## Decision
- **Asset Preparation (`scripts/prepare-ranch-v3.py`):** Slice all 4 directional turnaround views for R2 Cowgirl (`64×96` `@2x`), all 4 views for R3 Scout (`72×56` `@2x`), and 20 V3 ground decals/edging/connectors from `docs/design-bible/reference/r14-desert-ground-decals.png` with soft perimeter feathering on ground decals so no rectangular edges appear on desert sand. Register all 28 assets in `src/content/assets/ranchArt.ts`, `src/game/rendering/productionArt.ts`, and `public/assets/manifest.json`.
- **Character & 3-Mode Camera (`src/game/FrontierScene.ts`):** Render directional R2/R3 character sprites at exact `0.5` base scale (`32×48` / `36×28` world units; ~`72px` / `42px` at `1.5×` Exploration zoom) with restrained idle breathing, blinking, and Scout tail sway (honoring `reducedMotion`). Distinguish **Exploration** (`1.5×` HUD-offset follow), **Inspection** (gentle follow offset toward nearby interactable), and **Overview** (dynamic `fitZoom` computed from viewport bounds with removed bounds and HUD-safe vertical offset so 100% of `1280×960` fits without clipping).
- **Rendering & Composition (`src/game/rendering/worldRenderer.ts`, `src/content/maps/ranch.ts`):** Desaturate path dirt via offscreen tile compositing, tailor contact shadows by object category (including multi-lobe dappled canopy shadow under the Ironwood and zero cast shadow under the landing pad), attach data-driven greenhouse vent fan spin + alternating pad light pulses + radio LED pulses, and keep all new dressing props collider-free so the canonical V1 navigation/collision contract (`worldMigration.test.ts`) remains 100% intact.

## Consequences
- Every approved R2–R14 artwork piece now coexists cohesively at `@2x` texel density with zero placeholder regressions.
- Overview mode adapts automatically to any viewport aspect ratio (including `1280×720`) with zero clipped landmarks.
- Walkability, collision geometry, and all existing story/navigation tests remain strictly preserved.

## Amendment: GUG-040 cowgirl sprites (2026-12-20)
The R2 cowgirl part of this decision is superseded by GUG-040:
- **Size and registration:** the cowgirl draws at **22×46** world units (44×92 at 2×), with the figure filling the canvas, and her soles sit **6.56 units below the actor position**, on the v1.0 sole line, instead of the 32×48 canvas at origin 0.94. Collision, depth sorting and occlusion line up as they did in v1.0. The occlusion box and the Overview locator ring are derived from the sprite (`COWGIRL_BOX` in `src/content/assets/characterArt.ts`).
- **Jackets:** all three title-screen jackets (rust, sage, orbit; exception E-3) have their own drawn set, from R2 and its approved jacket edits `r2-cowgirl-sage.png` and `r2-cowgirl-orbit.png`.
- **Names (S-8, S-10):** `art.cowgirl-{outfit}-{south,east,north,west}`. West is drawn, not mirrored.
- **Pipeline:** `scripts/prepare-ranch-art.mjs` (`npm run art:ranch`) prepares the cowgirl; `scripts/prepare-ranch-v3.py` keeps Scout and the V3 decals.
- **Status:** `in-engine-review` until the art director approves the sprites in engine (bible §11), not `final`.
- **Contact shadow:** S-9 Midnight #192A32 at 30%, offset down-right at the sole line.
- **Idle motion:** the drawn blink overlay is removed (it was tied to the old canvas); breathing and walk bob stay until GUG-042 replaces them with frame animation.
