# Ranch visual benchmark (GUG-037)

The ranch is the first scene built to the [perspective and sprite standards](../design-bible/PERSPECTIVE-AND-SPRITE-STANDARDS.md) with production art. **The art director signed off the integrated scene on 2026-12-17** (issue #37), so other environments can now follow it.

## Status

| Ranch element | Art | State |
| --- | --- | --- |
| Cabin, with radio console and supply locker | R4 | Integrated |
| Wayfarer and landing pad | R5 | Integrated, true scale |
| Solar panel, water barrel, two lamp posts | R6 | Integrated |
| Ironwood (trunk, fading canopy) | R6 | Integrated |
| Workshop | R7 | Integrated |
| Greenhouse | R8 | Integrated |
| Standing Wave mast (pennant and upgrade states) | R9 | Integrated: five layers chosen by state (`visibleWhen`) |
| Sandstone outcrops | R10 | Integrated |
| Boundary fence | R11 | Integrated (`ranchFence.ts`); colliders unchanged |
| Yuccas, barrel cacti, sagebrush | R12 | Integrated (background keyed out by the art script) |
| Path texture | R12 | Integrated (`terrain.pathTexture`) |
| Ground texture (sand) | R12 | Integrated (`terrain.groundTexture`, 0.6 over the flat tan) |
| Cowgirl and Scout in-game sprites | R2, R3 | GUG-040 to 043 |

The art requests are in the [art brief](../design-bible/GUG-036-ART-BRIEF.md).

## Pipeline

1. Approved images live in `docs/design-bible/reference/`.
2. `npm run art:ranch` (`scripts/prepare-ranch-art.mjs`) crops each one, resamples it to exactly 2× its world size (S-5), and makes the generator's near-opaque pixels fully opaque. The output goes to `src/assets/art/ranch/` and is committed, so builds never run the script.
3. `src/content/assets/ranchArt.ts` registers each texture as an `image` asset with provenance, a procedural fallback, and status `approved` (it was `in-engine-review` until sign-off). At either status the sprite-standards test enforces its texel density.
4. `src/game/rendering/productionArt.ts` maps asset IDs to URLs, and `FrontierScene.preload` loads them before the first world build. A failed load draws the fallback.
5. `src/content/maps/ranch.ts` points visuals at the assets, with `origin` at each image's ground-contact point.

The art director approved the scene on 2026-12-17, and the statuses were changed to `approved`.

## Approved gameplay migration

Three changes move geometry or hotspots. Each was approved on 2026-12-17 (issue #37):

| Change | v1.0 | Now |
| --- | --- | --- |
| Wayfarer position, cabin-sized hull | (1096, 608), hull 144 × 192 | (1050, 600), hull 260 × 80 |
| Wayfarer boarding point | (968, 512) | (1002, 628), the foot of the ramp |
| Radio hotspot | x 560 | x 536 |
| Locker hotspot | x 704 | x 684 |
| Greenhouse hotspot | (312, 496), east wall | (244, 592), in front of the door |
| Ironwood trunk collider | none | 24 × 10 at (880, 440) |

`worldMigration.test.ts` still compares the whole ranch against the frozen v1.0 golden. It allows differences only inside the rectangles declared in `APPROVED_MIGRATIONS`, and separate tests check the new behaviour. New decoration (lamps, barrel) has no colliders, so walkability elsewhere is unchanged.

## Verification

- Unit tests: `npm test`, including the migration parity and sprite-standards tests.
- End to end: `npm run test:e2e`. Both endings are played through the ranch on foot (`traversal.spec.ts`) on Chromium, Firefox and WebKit.
- Visual: `npm run dev`, then walk around the cabin, behind the ironwood (the canopy fades) and up to the Wayfarer's ramp. Add `?worldDebug=visual,collision,anchor,depth` to see the boxes.

## Art director review

When reviewing, look for:
- one consistent camera angle and light direction across all the art;
- characters at believable scale against doors and props;
- ground contact: nothing floats or sinks;
- the canopy fades cleanly with no cut branch ends;
- hotspots and labels sit on the objects they name.

**Result:** approved by the art director on 2026-12-17, with R4–R12 integrated as shown in PR #114.
