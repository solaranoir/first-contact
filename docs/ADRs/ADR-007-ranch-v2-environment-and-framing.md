# ADR-007: Standing Wave Ranch V2 Environmental Composition, Camera Framing & Diegetic HUD

- **Status:** Accepted
- **Date:** 2026-12-17
- **Context:** The V1 ranch design critique identified that while individual approved artwork (`R4–R12`) established a cohesive Cosmic Frontier Modernism identity, the overall ranch read like an asset showcase due to rigid rectangular paths, evenly spaced props, 1.0× wide framing, heavy prototype interaction boxes, and a full-width debug-style top bar.

## Decision
1. **Organic Footpaths & Cozy Courtyard (`organicPaths`):** Extend `TerrainDefinitionSchema` (`src/world/schemas.ts`) with an optional `organicPaths` list (`spline` and `courtyard` primitives). On Standing Wave Ranch, `WorldRenderer` composites a 3-pass feathered alpha mask over `art.ground-sand` filled with seamless `art.path-dirt`, replacing oversized overlapping rectangles with primary footpaths (`62–68` world units), secondary trails (`40–44` units), and a compact central ranch courtyard.
2. **Functional Districts & Natural Desert Clusters:** Organize the 49 `@2x` props sliced from `docs/design-bible/reference/r13-ranch-equipment-atlas.png` (`scripts/prepare-ranch-kit.py`) into six lived-in zones (Central Courtyard with Scout's water bowl, Homestead, Radio Yard with ground cable runs, Growing Yard with four raised planting beds, Maintenance Yard, Flight Operations with landing guidance lights and windsock), open the south-central fence for the timber Ranch Entrance Gate & Sign, and group desert vegetation into irregular pockets leaving deliberate open sand. All V1 colliders, footprints, and interaction anchors remain unchanged (`worldMigration.test.ts` preserved).
3. **1.5× Default Ranch Framing & Overview Toggle:** Default `settings.cameraView` to `'closeup'` (`1.5×` zoom on ranch so cowgirl renders ~72px and Scout ~42px without altering locked world scale) with smooth player follow, while preserving `'overview'` (`1.0×`) via `V` key, HUD `Overview [V]` toggle, and Settings.
4. **Diegetic Interactions & Persistent Labels Accessibility Mode:** Replace heavy 32×32 prototype boxes with restrained brass/amber diamond pips, subtle solar-gold active-objective halos & chevrons (`objectiveInteractableIds`), and a compact `[E]` keycap proximity prompt. Retain persistent landmark labels as an opt-in accessibility setting (`settings.persistentLabels`).
5. **Frontier Field Instrument HUD:** Replace the full-width top bar with a compact upper-left analog mission log card and upper-right instrument tool rack leaving the northern fence and sky unobstructed, plus a bottom-left collapsible Field Guide that auto-tucks after Beat 1.
6. **Grounding & Ambient Life:** Add restrained down-right runtime contact shadows matching the upper-left key light (`lightDirection`) under world objects and actors, plus subtle breeze sway (pennants, windsock, desert flora), mast/landing light pulses, drifting desert dust motes, and Scout idle breathing—all strictly disabled when `reducedMotion` is enabled.

## Consequences
- Preserves 100% of V1 collision geometry, `@2x` sprite standards (`checkSpriteStandards`), focus contrast (`D-1`), and status token (`D-2`) contracts.
- Elevates Standing Wave Ranch from an asset showcase into a warm, lived-in space-western homestead.
