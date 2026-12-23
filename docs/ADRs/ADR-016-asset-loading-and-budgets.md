# ADR-016: Asset Loading and Texture Budgets

- **Status:** Accepted (implemented for GUG-015; awaiting owner review in its PR)
- **Date:** 2026-12-22
- **Amends:** ADR-003 (its "5 MB compressed bundle" target predates production art: the art is now about 23 MB of PNGs, so this ADR budgets it per territory instead)
- **Context:** Since GUG-037 each scene queued only its own map's art, but nothing was ever released. A session that visited every map kept every territory's textures, and the Badlands kept a 15 MB Overview backdrop even while it was hidden. Measured in chromium, textures held at once grew from 15.5 MB at the ranch to 71.6 MB after a tour. Nothing stated or checked a budget.

## Decision
1. **Three loading sets.** The *essential* set (every character sprite, 0.25 MB) loads on every scene start and stays. A *territory's* images load lazily when its map is entered. Procedural sprites are drawn once and stay. The rule lives in one pure module, `assetLoading.ts`, used by `FrontierScene.preload` and the tests.
2. **One territory resident at a time.** Entering a map releases images and painted terrain that only other maps use. Returning reloads them from the HTTP cache.
3. **The Overview backdrop exists only while shown.**
4. **Documented budgets, enforced by tests.** See `docs/ASSET_BUDGETS.md`:
   - essential set ≤ 1 MB decoded;
   - each territory ≤ 32 MB decoded and ≤ 12 MB to download;
   - no image edge over 2048 px;
   - all textures at once ≤ 64 MB.
   A unit test checks the static budgets from PNG headers. A browser test measures the running game across a full tour and Overview, and checks that revisits return to the same figure.
5. **Measured memory is a diagnostic.** `__GUG_DIAGNOSTICS__().textureMemory` reports totals and the largest textures.

## Consequences
- Peak texture memory is about 46 MB and no longer grows with play time.
- A return to a map costs a cached image decode and a terrain repaint. Neither was noticeable in testing.
- New art that breaks a budget fails CI with the territory and size named.
- The JS bundle (about 560 KB gzipped, Phaser included) is not covered by these budgets. Nothing in this ticket changes it.
