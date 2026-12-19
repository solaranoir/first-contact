# ADR-011: Redshift Badlands V4 — Bespoke B9.06–B9.08 Finishing Artwork Integration

- **Status:** Accepted
- **Date:** 2026-12-19
- **Branch:** `feat/redshift-badlands-v4` (built on `feat/redshift-badlands-v3`)
- **Context:** Following V3's structural escarpment and ground-contrast refinement, the remaining bespoke high-resolution RGBA artwork (`B9.05` stepped ridge junction variant, `B9.06` purpose-built Observatory Pass opposing canyon walls, `B9.07` large overhanging southern/SE foreground canyon frames, and `B9.08` high-contrast orbital-blue/steel/amber survey antenna rigs) arrived to finish the Badlands visual climax.

## Decision

1. **Strictly Downsampled `@2x` Extraction (`scripts/prepare-canyon-v4.py`):**
   - Extract all 8 finishing assets at exact `@2x` display density (downsampled `1.95×–5.2×` from native `1199×1312`–`1774×887` transparent RGBA sources, zero upscaling).
   - Apply subtle organic alpha feathering along the straight canvas-cropped borders of `B9.07` (`canyon-v4-fg-left`, `canyon-v4-fg-right`) so the overhanging basin frames blend seamlessly in Overview `[V]` mode as well as Exploration mode.
2. **Coherent Observatory Pass Passage (`B9.06`):**
   - Replace mirrored generic cliff junctions flanking `canyon-observatory-gate` with the paired purpose-built `art.canyon-v4-pass-left` and `art.canyon-v4-pass-right` canyon walls whose curving sandy road leads straight into the recessed wooden trailhead arch.
3. **Distinct High-Contrast Survey Station Rigs (`B9.08`):**
   - Assign `art.canyon-v4-rig-yagi` (orbital-blue oscilloscope + brass Yagi beam) to North Spire Arch Survey, `art.canyon-v4-rig-loop` (crossed copper DF loop) to Ironwood Ridge Open Bearing Survey, and `art.canyon-v4-rig-solar` (rugged solar mast + glowing amber console) to Dry Wash Basin Canyon Survey, paired with tripod contact shadows and tailored telemetry screen glows in `worldRenderer.ts`.
4. **Non-Repetitive Western Ridge & Southern/SE Foreground Basin Framing (`B9.05`, `B9.07`):**
   - Use `art.canyon-v4-cliff-junction-b` on West Mesa's western extension to eliminate repeated cliff junction silhouettes.
   - Frame the southwestern and southeastern canyon rims with overhanging `art.canyon-v4-fg-left` and `art.canyon-v4-fg-right` occluders (`fade-when-actor-behind`, `minimumOpacity: 0.44`).

## Consequences

- **Zero gameplay or collision regression:** All canonical V1 colliders, spawn, transitions, and interactable anchors remain identical.
- **Complete B9.01–B9.08 commission coverage:** Every commissioned V3/V4 Badlands asset is integrated at native-downsampled `@2x` sharpness.
