# Art brief: GUG-036 illustrated reference set

**For:** an image-generation model or illustrator.
**Purpose:** illustrated examples that prove the [perspective and sprite standards](./PERSPECTIVE-AND-SPRITE-STANDARDS.md) (S-1 to S-10) in the game's real art style. Once approved, they become the starting point for the ranch benchmark (GUG-037).
**Status of results:** each image enters the asset workflow as `draft` and goes through [ASSET-APPROVAL.md](./ASSET-APPROVAL.md). Nothing here is production art until it's approved.

## Attach these references to every request
1. `reference/workshop-comparison.png`: **the master reference** for camera angle, outline weight, colour, materials and level of detail. New art should look as if it came from the same artist on the same day.
2. `reference/geometry-test-yard.png`: the same style across buildings, props and vegetation at small scale.
3. `reference/ironwood-assembled.png`: foliage rendering only. **Don't copy its white halo** around the canopy and shadow: that's a known defect.
4. `reference/r2-cowgirl-turnaround.png` (approved): **the canonical cowgirl design** for every image she appears in. The geometry kit's `actors/cowgirl-standing.png` is a superseded concept: don't attach it.
5. `reference/r1-scale-lineup.png` (approved): character proportions and the lined-up style. Relative scale between separate images is set during integration, not by the generator.

## Approved so far

The reference set (R1–R6) is complete.
| Image | File | Approved | Notes |
|---|---|---|---|
| R1 scale line-up | `reference/r1-scale-lineup.png` | 2026-12-17 | Building is drawn 0.8× relative to the characters; its own proportions (eave ÷ door 1.44) meet S-4, so integration scales it 1.25×. Straight front view, allowed for R1. |
| R2 cowgirl turnaround | `reference/r2-cowgirl-turnaround.png` | 2026-12-17 | Canonical design, chosen over the kit concept for readability at 48 px: tan hat with dark band and star badge, rust jacket, grey cargo trousers, tan boots, about 3 heads tall. Left view drawn separately, not mirrored. |
| R3 Scout turnaround | `reference/r3-scout-turnaround.png` | 2026-12-17 | Canonical Scout design, standing in all four views, with a radio antenna on his pack. Side views about 1.6:1 wide. The first attempt (side and back views sitting) was rejected. |
| R4 ranch cabin | `reference/r4-ranch-cabin.png` | 2026-12-17 | At door = 52 the cabin is 321 × 212 units: matches the 320-wide slot; display height becomes 212 (overhang up-screen clears the north wall). Radio console and locker are painted in (they have no state art). Integration moves the radio hotspot about 32 units left and the locker about 16 left to sit on the art. Shares several motifs with `workshop-expanded`; differentiate the workshop when it is produced. |
| R5 Wayfarer and landing pad | `reference/r5-wayfarer-and-pad.png` | 2026-12-17 | Ship and pad share one file without overlapping; integration splits them. **True scale chosen:** the hatch must clear the 48-unit cowgirl, so the ship is about 320 units wide (cabin-sized) and the pad about 310 across, replacing the 144 × 192 placeholder slot. GUG-037 moves the ship and pad about 45 units west, between the NE and SE rocks, and moves the boarding hotspot to the foot of the ramp. The pad is a ground-detail decal. |
| R6 lamp post | `reference/r6-lamp-post.png` | 2026-12-17 | 16 × 64 units. |
| R6 solar panel | `reference/r6-solar-panel.png` | 2026-12-17 | 64 × 40 units. |
| R6 water barrel | `reference/r6-water-barrel.png` | 2026-12-17 | 24 × 32 units. |
| R6 signal mast | `reference/r6-signal-mast.png` | 2026-12-17 | 40 × 120 units; matches the kit radio tower. |
| R6 ironwood canopy | `reference/r6-ironwood-canopy.png` | 2026-12-17 | Canopy layer, 192 × 174 canvas. Trunk is a separate layer (next row). |
| R6 ironwood trunk | `reference/r6-ironwood-trunk.png` | 2026-12-17 | Trunk layer on the same 1316 × 1195 canvas as the canopy. Branches end inside the canopy outline (0.3% of trunk pixels outside, edge softening only), so it reads correctly when the canopy fades for a player behind it. Replaces a rejected first draft whose branches poked out above the canopy. |
| R7 workshop | `reference/r7-workshop.png` | 2026-12-17 | Separate high-resolution render (the concept-sheet version was the same design). About 230 units wide over the 192 footprint; the workbench is used from the open east end of the lean-to, so its hotspot stays put. |
| R8 greenhouse | `reference/r8-greenhouse.png` | 2026-12-17 | Drawn at 176 × 122 with the dome over the 144 footprint; the water tank overhangs on the left. The door is on the front face, so its hotspot moves from the east wall to in front of the door (approved the same day). |
| R9 Standing Wave mast | `reference/r9-mast-basic.png`, `r9-mast-upgraded.png`, `r9-pennant-{rust,sage,gold}.png` | 2026-12-17 | Five layers on the basic mast's 720 × 1080 canvas; pennants sit on the finial. The upgraded mast was a separate render on a 1024 × 1536 canvas: the art script scales it by 0.606 and aligns it by its finial and base. The first upgraded render had a cropped base and was rejected. |
| R10 sandstone outcrops | `reference/r10-sandstone-outcrops.png` | 2026-12-17 | Two outcrops in one file, cropped at a shared scale: the low one (108 × 42) is the north-east rock, the tall one (132 × 74) the south-east rock. Footprints unchanged. |
| R11 boundary fence | `reference/r11-fence.png` | 2026-12-17 | Three pieces in one file (horizontal run, vertical run, L corner), 24 units tall; a lone post is cut from the vertical run. Laid out in `ranchFence.ts` so rail ends tuck under the next post; the boundary bands keep their colliders. The first attempt (diagonal vertical run, arrowhead corner, doubled posts) was rejected. |
| R12 plants and path | `reference/r12-desert-plants.png`, `r12-path-dirt.png` | 2026-12-17 | Plants: three yuccas, two flowering barrel cacti, two sagebrush shrubs, cropped at one shared scale. The sheet had a painted checkerboard instead of transparency; the art script keys it out (the dark outlines stop the fill). Path: seamless red dirt, 256 world units a repeat, drawn inside the path shapes at 0.9 opacity. Ground: seamless sand (`reference/r12-ground-sand.png`), same repeat, blended at 0.6 over the flat tan, which it replaces as the tile grain. |

All approved files have subjects at alpha 252–253 rather than 255; integration clamps near-opaque alpha to 255.

## Style block (paste at the start of every prompt)

> Hand-illustrated 2D game asset for a cozy top-down space-frontier Western adventure. Style: "Cosmic Frontier Modernism", which blends mid-century space-age optimism, Southwestern ranch architecture and analog scientific instruments. Match the attached reference images exactly in rendering: warm dark outlines, simplified readable masses, selective interior linework, muted midtones, warm highlights and cool shadows, subtle dry-print grain, very restrained halftone. Materials: oxidized steel, painted corrugated metal, timber, sandstone, canvas, dusty glass, brass, ceramic. Everything is practical, repairable and lived-in.
>
> Camera: three-quarter overhead view, exactly as in the reference workshop. Camera raised about 35°, turned slightly so the **front face and a narrower right-hand side face** are visible, with the side receding up and to the right. Parallel projection: vertical lines stay vertical and parallel, with no vanishing points. Not isometric, no fisheye.
>
> Lighting: key light from the **upper-left**. Warm cream and gold highlights on top surfaces and upper-left edges, cool midnight-blue shadows on lower-right faces. If a ground shadow is shown, it is a soft, short ellipse toward the lower-right.
>
> Colour anchors (approximate, not a strict palette): Midnight Meridian #192A32, Redshift Rust #AD5035, Solar Gold #D6A050, Desert Sage #929F87, Stardust Cream #EADCC3, Orbital Blue #56777E, timber #51483D, sandstone #B89770, ironwood #765B41, burnt horizon #D46B49, signal amber #F2BD78. Use gold sparingly, for meaningful highlights.
>
> Output: one isolated subject, centred, whole and uncropped, with generous empty margin, on a **transparent background**. If transparency isn't possible, use a flat pure #00FF00 background with no gradient, texture or shadow. No ground plane or scenery, no text, labels, numbers, logos, signatures or watermarks. No white outline, sticker border or halo.

## Negative prompt (paste where supported)

> neon, cyberpunk, glowing sci-fi, military, weapons, photorealistic, 3D render, glossy plastic, pixel art, voxel, steampunk gears and ornament, isometric, fisheye, strong perspective, vanishing points, dramatic long cast shadows, text, letters, watermark, signature, white outline, sticker border, halo, background scenery, cropped, multiple angles mixed in one object

## Images needed

Sizes are the **world size** each subject is drawn at in game (1 world unit = 1 screen pixel; the cowgirl is 48 tall). Generate large (1024–2048 px on the long edge) in the stated **aspect ratio**. Integration downsamples to exactly 2× world size (S-5) and sets the registration point (S-7), so exact pixel sizes aren't needed from the generator.

### R1. Scale line-up (reference only, never shipped)
- **Subject:** the cowgirl, Scout and a ranch cabin front wall with its door, standing side by side on a thin neutral ground line, all at the same scale and camera angle.
- **Proportions:** cowgirl 48 tall including her hat; Scout 28 tall at the head; door 52 tall; wall eave 76. The cowgirl's head-to-hat-brim must be clearly below the top of the door.
- **Aspect:** 16:9. A plain flat background is fine here.
- **Why:** this is the image that locks scale (S-4).
- **Angle:** a straight front view is acceptable for R1 only, because it makes heights easy to measure. Everything else uses the three-quarter angle.
- **Cowgirl's jacket:** rust #AD5035, as in R2.

### R2. Cowgirl turnaround
- **Identity (protected, bible §8):** wide-brim hat, red bandana, practical utility clothing, radio backpack, boots. A small hat badge in the shape of a **star**. The **jacket is Redshift Rust #AD5035** by default: the game's outfit setting colours the jacket, and rust is the default.
- **Proportions:** stylised and cozy, about 3 heads tall (as approved in R2). Big readable hat and silhouette. Detail must survive being shown just **48 px tall**.
- **Content:** four standing poses on one sheet, **facing south (towards the camera), north, east and west**. Same height and the same ground line, evenly spaced, with no overlap.
- **Aspect:** 2:1.
- **Variants:** after the default is approved, make the same sheet with the jacket in **sage #6E856B** and in **orbit #4B6F7A** (approved variants, E-3), and with **crescent** and **sun** hat badges. Change nothing else.

### R3. Scout turnaround
- **Identity:** brown-and-white **Brittany spaniel** with floppy ears, a red bandana and a practical harness. Friendly and alert.
- **Content:** four **standing** poses facing south, north, east and west, on the same ground line: all four paws on the ground, back level, tail out. **Not sitting**: these views are the base for walking, and the side views must be wider than tall (the in-game canvas is 34×28). A sitting pose is a separate, later idle sheet. Readable at **28 px tall**.
- **Attach:** `reference/r2-cowgirl-turnaround.png`, so outlines, colour and detail match her.
- **Aspect:** 2:1.

### R4. Ranch cabin
- **Subject:** a single-storey Southwestern frontier cabin with a sandstone and timber base, a painted corrugated rust-red roof and a shaded front porch along the front face. A small rooftop vent and a modest antenna (not a large tower). The porch holds a **radio console desk** (analog dials, a brass microphone, a warm amber indicator) and a **metal supply locker**, both clearly separate objects on the porch.
- **Footprint:** wide and shallow, about 320 wide by 160 deep in world units. Front wall eave at about 76.
- **Aspect:** 4:3. It must sit in the same world as the reference workshop: same roof treatment, same outline weight.

### R5. Wayfarer on its landing pad
- **Subject:** a compact, repairable frontier spacecraft, landed. A rounded mid-century hull in cream and rust with an orbit-blue cockpit window, landing legs and a boarding ramp facing the camera. Practical panels, rivets and service hatches. **No weapons and no military look.**
- **Footprint:** about 144 wide by 192 deep. The landing pad is a **separate image**: a flat circular concrete pad with faded markings, seen from the same angle and drawn as a ground decal with no height.
- **Aspect:** 3:4 for the ship, 1:1 for the pad.

### R6. Prop set
Each prop is a separate image, at the same angle and scale, with transparent backgrounds:
- frontier lamp post (about 16×64)
- solar panel on a stand (64×40)
- water barrel (24×32)
- signal mast with a small dish (40×120)
- ironwood tree in **two layers on identical canvases**: trunk with roots, and canopy only (192×174, as in the existing ironwood)

**Aspect:** match each size given.

### Ranch benchmark round (GUG-037): R7–R12

These replace the remaining placeholders on the ranch. Attach the approved cabin (`r4-ranch-cabin.png`) and Wayfarer (`r5-wayfarer-and-pad.png`) as references as well as the workshop comparison. Sizes are world units, as before.

#### R7. Workshop
- **Subject:** the ranch's working shed, clearly **not a second cabin**. Industrial: a steel-framed shed with **corrugated steel walls** (weathered orbit-blue or sage paint over bare metal), a **roll-up door** on the front, and an open-sided **workbench under a lean-to awning on the right-hand (east) side**, where the player uses it: vise, tool board, soldering gear, a receiver chassis on the bench. Cable reels, a welding tank, crates.
- **Avoid** the cabin's motifs: no stucco, no green porch posts, no strip of high windows, no rooftop turbine vent, no beacon mast.
- **Footprint** 192 × 128; the image may overhang up and to the right. **Aspect** 3:2.

#### R8. Sun-Dome greenhouse
- **Subject:** a **glass geodesic dome** (triangular panes in a brass or oxidized-steel frame) on a low sandstone ring wall, packed with desert sage and tomato vines. The **door faces right (east)**, on the visible side, because the player approaches from the east. A small vent fan and water tank.
- **Footprint** 144 × 144; the dome is roughly as tall as it is wide. **Aspect** 1:1.

#### R9. Standing Wave mast, in layers
The mast changes in play: the player chooses a pennant colour (rust, sage or gold) and later installs an upgrade dish. Deliver **five images on identical canvases** (same size, same framing), so they stack:
- mast, basic: a lattice radio mast on a sandstone footing with a small equipment box, about 128 tall on an 80 × 80 base;
- mast, upgraded: the same mast with a mid-mast dish added and nothing else changed;
- pennant rust (#AD5035), pennant sage (#6E856B), pennant gold (#D6A050): only the pennant, flying from the masthead, on otherwise transparent canvases.

**Aspect** 2:3.

#### R10. Sandstone outcrops (two)
- **Subject:** two low, layered red-sandstone outcrops, different shapes, with a little grass at the base. Like the kit's `sandstone-formation`, but **without its white edge line or a baked dirt patch**.
- **Footprints** 96 × 64 and 112 × 64; about 50 tall. **Aspect** 3:2 each.

#### R11. Ranch boundary
The ranch is enclosed on all four sides. Deliver a **post-and-rail timber fence** in pieces that repeat seamlessly:
- a horizontal run, 64 wide, which must tile left to right;
- a vertical run (seen end-on, receding up the screen), 64 long;
- a corner post.

Same timber as the kit `fence-horizontal`, with **no ground patch, grass or shadow**.

#### R12. Desert plants and ground
- **Plants:** three Joshua-tree variations (about 44 × 52), two barrel cacti (about 24 × 30), two sagebrush clumps (about 32 × 20).
- **Ground:** one **seamlessly tiling** dry red-dirt ground texture, 256 × 256, low contrast and almost flat, so the art stays readable on top of it. One seamlessly tiling packed-dirt **path** texture, 128 × 128. Both are flat, seen from directly above, with no shadows, objects or lighting direction.

## How to keep the set consistent
- Generate the whole set in **one session**, with the same reference images attached and the same style block. If the tool supports it, reuse the seed or a saved style reference.
- Generate R1 first and get it approved, then use the approved R1 as an extra reference for everything else, so scale stays locked.
- If an output drifts (a different angle, side face on the left, outlines too thin, too saturated), regenerate. Don't fix it with heavy editing.

## Acceptance checklist (per image)
- [ ] Same camera angle as `workshop-basic`: front face plus a narrower **right** side, verticals vertical, no vanishing points.
- [ ] Light from the upper-left, cool shadows lower-right, no long cast shadows.
- [ ] Palette, outline weight, grain and detail match the reference workshop.
- [ ] Scale matches R1. The cowgirl, Scout, doors and props are consistent.
- [ ] Readable when shrunk to game size: cowgirl 48 px, Scout 28 px, props at their listed size.
- [ ] Transparent (or flat #00FF00) background. No halo, white edge, text, logo or watermark. Nothing cropped. **A checkerboard you can see is not transparency:** many generators paint one. Check the file, for example by opening it over a coloured background, and use the tool's transparent-background option or the flat #00FF00 fallback.
- [ ] Protected identity details are present: hat, red bandana, backpack, badge; Scout's markings and bandana.
- [ ] Provenance recorded: tool and model, date, prompt, and the usage rights of the output (needed for the asset manifest).

## What happens next (for the integrator)
Approved images are resized to exactly 2× their world size (S-5). Their ground-contact point is measured and recorded as `origin` (S-7), and they are registered as `image` assets with a procedural fallback ([ART_ASSET_INTEGRATION.md](../world/ART_ASSET_INTEGRATION.md)). `src/tests/spriteStandards.test.ts` then enforces the density and texture rules automatically.
