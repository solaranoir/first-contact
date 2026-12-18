# ADR-010: Redshift Badlands V3 — Refinement Through Subtraction, Escarpment Cohesion & Sprite Sharpness Audit

- **Status:** Accepted
- **Date:** 2026-12-18
- **Branch:** `feat/redshift-badlands-v3` (built on `feat/redshift-badlands-v2`)
- **Context:** Redshift Badlands V2 established the dusty terracotta palette, informal landing site, and natural canyon borders, but V2 design review identified: (1) noisy ground texture contrast, (2) modular stone-fence repetition along the northern and southern rims, (3) overly subtle trails hurting wayfinding, (4) floating geological islands, (5) grainy sharpness on upscaled B8 contact-sheet crops, (6) stacked Observatory Pass walls, (7) understated survey station anchors, and (8) duplicate interaction prompts plus hard-to-spot characters at overview scale.

## Sprite Resolution & Filtering Audit (Review §9)

| Asset Group | V2 Source Crop | Export `@2x` | Scale Factor | V3 Fix |
|---|---|---|---|---|
| Ground tile (`B8.01` → `B9.01`) | `206×206` (sheet) | `512×512` | **2.49× upscaled** | Downsampled `0.5×` from native `1536×1024` `B9.01` |
| Trail tile (`B8.02` → `B9.02`) | `164×144` (sheet) | `512×512` | **3.3× upscaled** | Downsampled `0.5×` from native `1536×1024` `B9.02` |
| Boundary cliffs (`B8.06/07` → `B9.04`) | `374×140` (sheet) | `480×216` | **1.54× upscaled** | Downsampled `0.63×` from native `1774×887` `B9.04` escarpments |
| Pass walls (`B8.12` → `B9.05`) | `224×172` (sheet) | `336×272` | **1.55× upscaled** | Downsampled `0.42×` from native `1536×1024` `B9.05` cliff junction |
| Sediment & washes (`B8.04/09` → `B9.03`) | `218×196` (sheet) | `288×192` | **1.32× upscaled** | Downsampled `0.33–0.43×` from native `1536×1024` RGBA sheets |
| B1 mesas (`art/*Brief.png`) | `~950×600` (brief) | `512–960px` | `0.54–0.98×` (crisp) | Retained intact |
| B2 survey stations | `~496×298` (brief) | `208×192` → `240×220` | `0.48×` (crisp) | Re-exported 15% larger natively (`120×110` world) |
| Canvas 2D renderer (`createGame.ts`) | `imageSmoothingQuality: 'low'` (default) | — | — | Enabled `imageSmoothingQuality = 'high'` on boot & resize |

## Decision

1. **Calm Low-Contrast Ground & Readable Trail Hierarchy (`worldRenderer.ts`, `prepare-canyon-v3.py`):**
   - Replace `art.canyon-v2-ground` with `art.canyon-v3-ground` (internal contrast softened 30% so terrain acts as negative space) and `art.canyon-v2-trail` with smoother lighter `art.canyon-v3-trail`.
   - Replace noisy sandstone overlay patches with broad low-alpha tonal drifts + darker mesa-base grounding collars; raise main expedition spline width (`56u`) and core opacity (`0.88`) so the route from Wayfarer ramp to Observatory Pass reads clearly without returning to V1's bright painted roads.
2. **Sweeping Escarpments & Subtraction of Floating Islands (`canyon.ts`):**
   - Replace all repeated modular `canyon-v2-cliff-*` rows with three vertically staggered `B9.04` northern escarpments, a continuous SW South Rim escarpment, a single unified SE Iron Wall extension (removing the separate bottom strip), and a seamless West Mesa western extension.
   - Remove ~25% of standalone floating rocks, shelves, and excess talus; blend major formation skirts using native soft-alpha `B9.03` sediment decals and frame East Spire and Red Butte with clean negative space.
   - Compose Observatory Pass using matching opposing `B9.05` cliff junction walls flanking the recessed B4 trailhead.
3. **Stronger Survey Anchors, Southern/SE Foreground Framing & UI Polish (`FrontierScene.ts`, `GameHud.tsx`, `styles.css`, `worldRenderer.ts`):**
   - Enlarge all three survey stations by 15% natively (`120×110` world) and add an orbital-blue/midnight anchor halo on survey markers.
   - Add three southern/southeastern foreground framing occluders (`fade-when-actor-behind`, `minimumOpacity: 0.44`).
   - Streamline the floating world-space proximity badge to a compact `[E]` keycap so the bottom HUD bar is the single primary action prompt, add subtle Overview-only character locator rings for Juno and Scout, and slim the top-left mission card in Overview mode.

## Consequences

- **Zero gameplay or collision regression:** All canonical V1 colliders, spawn `(160, 512)`, transitions, and interactable anchors remain identical.
- **Zero upscaled canyon terrain/cliff sprites:** Every active V3 canyon terrain, escarpment, junction, wash, sediment, and station sprite is strictly downsampled from high-resolution native source art.
