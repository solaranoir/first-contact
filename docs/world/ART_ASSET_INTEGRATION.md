# Art Asset Integration: Replacing a Visual Without Touching Gameplay

This guide is for artists and integrators. Since GUG-010, a building's **look** and its **collision and interaction** are separate fields. Replacing artwork can't move a wall, trap the player or change progression, and the tests enforce this.

## What you may change, and what you must not

| You change | You don't touch |
| --- | --- |
| `visuals[]`: `assetId`, `displaySize`, `origin`, `offset`, `flipX`, `opacity`, `layer`, `sortOffset` | `colliders[]` |
| The asset registry entry (`src/content/assets/assetRegistry.ts`) | `interaction` (ID, focus, anchors, range) |
| The `occlusion[].visual` for canopies, roofs and overhangs | `transitions[]`, `spawns[]`, `position` |
| The object `label`: drop it if the art carries its own signage | IDs of any kind |

If the art doesn't fit the existing footprint (for example, the building should physically be larger), that's a **gameplay change**, not an art change. Raise it on the issue so collision and anchors can be re-validated deliberately.

## Steps

1. **Prepare the art.** Follow the [Visual Design Bible](../design-bible/VISUAL-DESIGN-BIBLE.md).
   - Use a transparent PNG.
   - Make the ground-contact line obvious.
   - Record provenance.
2. **Register the asset** in `src/content/assets/assetRegistry.ts` as an `image` asset.

   ```ts
   {
     id: 'art.workshop-v1',
     kind: 'image',
     fallbackAssetId: 'placeholder.structure', // drawn if the image fails to load
     sourceSize: { width: 1536, height: 1024 },
     provenance: { creatorOrTool: '…', date: '…', licenseOrUsageRights: '…', source: '…' },
     status: 'draft', // 'approved' only after design bible §11 review
     description: 'Workshop exterior, basic state',
   }
   ```

   Every image asset needs a procedural fallback. Validation rejects unknown asset IDs and missing fallbacks.
3. **Load the texture** under the same key as the asset `id` (Phaser `load.image(id, url)`). Until the texture exists, the renderer draws the fallback and logs one DEV warning.
4. **Point the object's visual at it.** Set `displaySize` to the world size. The image may be larger than the collider: roofs, porches and antennae can overhang. Then set `origin` so the art's ground-contact point lands on the object's `position`. The `y` value is (ground-contact pixel row) ÷ (image height); `0.94` for the kit workshop is an example.

   ```ts
   visuals: [{ assetId: 'art.workshop-v1', displaySize: { width: 264, height: 176 }, origin: { x: 0.5, y: 0.94 } }]
   ```

5. **Add occlusion if actors walk behind it.** Move the overhanging layer (a canopy or roof) into `occlusion[]` with `behavior: 'fade-when-actor-behind'` and a `region`. Layered art should share one registration point, like the ironwood trunk, canopy and shadow.
6. **Verify:**
   - Open the map in `npm run dev` with `?worldDebug=visual,collision,anchor,depth`. The blue visual box may extend past the red collider, and the amber anchors must still be reachable.
   - Walk around and behind the object, and confirm the depth ordering looks right.
   - Run `npm run test`. `worldContracts.test.ts` and `worldMigration.test.ts` must pass unchanged, especially the geometry and interaction parity tests.
   - Update the asset manifest using `docs/design-bible/asset-manifest-template.json`.

## Worked example in the repository

`?worldPreview=geometry-kit` (dev only) applies `applyGeometryKitPreview` from `src/content/dev/geometryKitPreview.ts` to the ranch.
- The workshop placeholder (192×128) is replaced with the geometry-kit illustration (264×176), whose roof overhangs the footprint.
- An ironwood tree is added, with a 24×10 trunk collider and a fading canopy.

The test *"artwork replacement demonstration"* proves the workshop's colliders, anchors and interaction output are identical before and after. The fixture images and their provenance are in `docs/world/geometry-kit-fixture-manifest.json`.
