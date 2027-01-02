# Cosmetic variants: art brief (GUG-056)

Players already choose **outfit** (rust, sage, orbit) and **hat badge** (star, crescent, sun) from GUG-040, and a ranch **pennant** (rust, sage, gold). This brief covers what is missing: **gear** for the cowgirl and Scout, and **spacecraft** cosmetics for the Wayfarer. Every cosmetic is **visual only**: it never changes a collider, a footprint, a walk speed or an interaction.

## Do this after the animation frames (#42, #43) are approved
Gear must fit the animation cells exactly. If it is drawn on the four static sprites now it will have to be redrawn for every frame. **Recommended order:** #42 and #43 first, then the cosmetic overlays below against the approved cells. The Wayfarer livery (section C) does not depend on the animation and can be done any time.

## Paste first in every prompt
The **Style block** and **Negative prompt** from [GUG-036-ART-BRIEF.md](./GUG-036-ART-BRIEF.md).

## How they are made: separate layers on identical canvases
Each cosmetic is its own transparent image on a **canvas identical to the base sprite's cell**, in the same position, so the game can draw it over the base sprite or swap it. This is how the ironwood trunk and canopy already work.

- The base sprites, **the outfit colour, and the hat badge stay as they are.** A cosmetic never hides the outfit or badge.
- **Silhouette limit:** a cosmetic may add up to **4 px (display 2 units)** outside the base sprite's outline (a hat brim, a pack strap) and must never sit below the ground line. Bigger shapes are not allowed, so the occlusion box and the overview ring (derived from the sprite) do not change.
- **No text, logos or lettering.** Exact 2× density, transparent, straight alpha, kebab-case names.

## A. Cowgirl gear (display 22 × 46; 44 × 92 px cell)
Four directions (south, east, north, west), **drawn, not mirrored**. Each item is a layer over the approved rust sprite and is **colour-neutral or recolourable** (one flat colour region) so it works with all three outfits.

| # | Item | What it is |
|---|---|---|
| G1 | **Flat-crown hat** | A different hat shape in the same felt. The hat badge shows on it |
| G2 | **Wide straw hat** | A wide-brim straw hat with a cord |
| G3 | **Neckerchief colours** | One neckerchief in a single flat colour region, for the pipeline to recolour (requested once) |
| G4 | **Goggles** | Brass aviator goggles pushed up on the hat |
| G5 | **Field pack** | A bigger canvas pack with a bedroll, replacing the small pack |
| G6 | **Radio handset** | A small brass handset clipped at the belt |

**Count:** 6 items × 4 directions = **24 layers** (for the static cells; the animated set multiplies this by the frame count).

## B. Scout gear (display 36 × 28; 72 × 56 px cell)
Directions: front, right, back, left (south, east, north, west in the new names).

| # | Item | What it is |
|---|---|---|
| S1 | **Bandana colours** | The bandana as one flat colour region, recolourable (sage, orbit, gold). Requested once |
| S2 | **Harness pack, saddlebags** | Two small saddlebags in place of the pack |
| S3 | **Collar tag** | A small round brass tag on the harness, blank (no engraving) |
| S4 | **Lantern clip** | A tiny lantern hanging from the harness |

**Count:** 4 items × 4 directions = **16 layers**. Scout stays warm and comfortable in all of them: no costume, nothing that hides his face or ears.

## C. Spacecraft: Wayfarer liveries and details
The Wayfarer's exterior art exists in two sizes: **ranch 328 × 226** (656 × 452 px) and **Badlands 256 × 176** (512 × 352 px). Cosmetics are **re-paints and add-ons on the identical canvases**, so the landing footprint and the boarding ramp do not change. Attach `wayfarer-ship.png` and `canyon-wayfarer-ship.png`.

| # | Cosmetic | What it is |
|---|---|---|
| V1 | **Sage and cream livery** | The hull re-painted: cream body, desert-sage panels instead of rust |
| V2 | **Orbit-blue and cream livery** | Cream body, orbit-blue panels |
| V3 | **Midnight and gold livery** | Dark midnight-blue body, gold panel lines and trim, used sparingly |
| V4 | **Racing stripe** | A single stripe along the hull, a layer (colour-neutral) |
| V5 | **Nose mark** | A small star, crescent or sun emblem on the nose, a layer (one each) |
| V6 | **Patch panels** | A few visible repair patches on the hull, a layer |

**Count:** 3 liveries + 1 stripe + 3 nose marks + 1 patch layer = **8 layers** × 2 canvases (ranch and Badlands) = **16 images**. Each livery keeps the original's rivets, windows, ramp and lighting, and the **ramp, hatch and window do not move**.

**Livery prompt (after the style block):**
> Re-paint of the attached spacecraft, **identical shape, framing and canvas**, same three-quarter view, same rivets, panel lines, window, ramp and lighting, only the hull colours changed to {cream body with desert-sage panels}. No new parts, no text, no weapon look, transparent background.

## D. Pennants
The three ranch pennants (rust, sage, gold) exist. **Not requested now.** If more are wanted later, they follow the same mast layer.

## Summary
| Set | Count |
|---|---|
| Cowgirl gear (static cells) | 24 |
| Scout gear (static cells) | 16 |
| Wayfarer liveries and details | 16 |
| **Total** | **56** |

**Minimum to ship:** one Wayfarer livery in both sizes (V1: 2 images), the cowgirl neckerchief (4) and Scout's bandana (4): **10 images**, enough to prove the system. Everything else follows.

## Acceptance checklist
- [ ] Each layer sits on the canvas identical to its base sprite, aligned pixel for pixel.
- [ ] Nothing extends more than 4 px outside the base silhouette or below the ground line.
- [ ] The outfit colour and hat badge stay visible on every cosmetic.
- [ ] East and west are drawn, not mirrored (asymmetric details are correct).
- [ ] Recolourable items are one flat colour region.
- [ ] No text, engraving, logos or real-world marks; cosmetics stay in the game's palette.
- [ ] Wayfarer liveries keep every rivet, window and the ramp in the same place, on both canvases.
- [ ] Manifest entry per asset; approval through `ASSET-APPROVAL.md`. Collision footprints: **no change**.
