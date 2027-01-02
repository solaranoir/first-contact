# Asset Loading and Texture Budgets (GUG-015)

See ADR-016. The budgets are constants in `src/game/rendering/assetLoading.ts` (`ASSET_BUDGETS`), checked by `src/tests/assetBudgets.test.ts` (static, from PNG headers) and `e2e/assetBudgets.spec.ts` (measured in the running game).

## What loads when
| Set | What | When |
|---|---|---|
| **Essential** | Every cowgirl outfit and direction, and Scout's four directions (`ESSENTIAL_IMAGE_IDS`) | Every scene start; fetched once, then kept for the session |
| **Territory** | The images the map draws: ground and path textures, and every visual and occlusion layer of its objects (`territoryImageIds`) | Lazily, when the map is entered |
| **Procedural** | Generated sprites and markers (`sprites.ts`) | Drawn once, kept |
| **Painted terrain** | The map's ground and path canvas (`terrain-fill:<map>:…`) | Painted on entry |
| **Overview backdrop** | Badlands tile backdrop beyond the map edge | Only while Overview is shown |

Entering a map releases the previous map's images and painted terrain (`texturesToRelease`). Images the new map also uses are kept. Only one territory is resident at a time. Coming back to a map fetches its images again from the browser's HTTP cache and repaints its terrain, which takes a few milliseconds.

## Budgets
Memory is **decoded** RGBA (width × height × 4): what a texture occupies once uploaded, whatever its PNG file size.

| Budget | Limit | Largest today |
|---|---|---|
| Essential set, decoded | 1 MB | 0.25 MB |
| One outfit's cowgirl animation (GUG-042), decoded | 2 MB | 1.7 MB (80 frames, 60 × 92 px) |
| Scout's animation strips (GUG-043), decoded | 2 MB | 1.9 MB (114 frames, 76 × 56 px) |
| Journal collection (GUG-055), decoded, all 25 pieces | none (interface images, outside the game canvas) | 4.9 MB; only earned pieces are drawn, and only while the Collection tab is open |
| One territory's images, decoded | 32 MB | 24.9 MB (Badlands) |
| One territory's images, download | 12 MB | 8.8 MB (Badlands) |
| Longest image edge | 2048 px | 1920 px (observatory) |
| All textures held at once, any time | 64 MB | 46 MB (Badlands in Overview) |

Measured textures held at once, in chromium after this change (before it, in brackets):
- Ranch: 15.5 MB (15.5 MB)
- Badlands: 31.2 MB (61.4–71.6 MB, growing with each visit)
- Badlands in Overview: 46 MB
- Observatory: 10.5 MB (56.6 MB)

The resident peak is now fixed instead of growing over a session. Before this change, every territory stayed loaded and the Badlands kept a 15 MB Overview backdrop (2560 × 1536) even while hidden.

## When a budget fails
- **Territory over budget:** look at `textureMemory.largest` in `window.__GUG_DIAGNOSTICS__()` or the test's message. Usually one oversized piece is the cause. Crop transparent margins, or split it, before raising a limit.
- **Longest edge:** split the image. Some mobile GPUs cannot hold textures over 2048 px.
- **Resident memory:** check that a new canvas or `TileSprite` is created only while needed. In Canvas mode a `TileSprite` owns a canvas as large as itself.
- Raising a budget is an owner decision. Record it here and in the PR.

## Diagnostics
`window.__GUG_DIAGNOSTICS__().textureMemory` reports `bytes`, `textures`, `canvasBytes` and the eight `largest` textures with their size and kind.
