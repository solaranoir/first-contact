# Character animation: art brief (GUG-042 cowgirl, GUG-043 Scout)

What to ask the art AI for, so the cowgirl and Scout can move. Today each has **four static directional sprites** and the game only bobs and breathes them in code (`characterMotion.ts`). Nothing here changes a collider, a footprint or gameplay: animation is visual only.

**Order of work:** cowgirl first (#42), then Scout (#43). Cosmetic layers (#56) are made **after** these frames are approved, because they must fit the same cells.

## Paste first in every prompt
The **Style block** and **Negative prompt** from [GUG-036-ART-BRIEF.md](./GUG-036-ART-BRIEF.md), with these changes: the subject is a *character animation strip*, the background is transparent (or flat #00FF00), and "one isolated subject" becomes "one row of equally spaced frames, none overlapping, none cropped".

## Attach as references
- Cowgirl: `reference/r2-cowgirl-turnaround.png`, `reference/r2-cowgirl-sage.png`, `reference/r2-cowgirl-orbit.png`, and the four current sprites `src/assets/art/characters/cowgirl-rust-{south,east,north,west}.png`.
- Scout: `reference/r3-scout-turnaround.png` and `src/assets/art/characters/scout-{front,right,back,left}.png`.

## Rules for every frame (standards S-1 to S-10)
- **Same character, every frame.** Same proportions, costume and colours as the attached sprites. No new props, no redesign.
- **Fixed cell, fixed ground line.** Every frame of a character sits in the **same cell size** and the **soles (or paws) on the same pixel row**. Only the natural lift of a step may leave that row. The character must not drift sideways between frames.
- **Frame 0 of the idle clip is exactly the current static sprite.** This is what shows under *Reduce motion* and when an animation stops, so stopping never pops.
- **Exact 2× density.** Runtime cell = display size × 2, even whole numbers. You may generate larger (4×) and we downscale, but keep the same aspect and the same ground line.
- **Drawn, not mirrored.** East and west are each drawn (the hat badge, bandana knot and pack are asymmetric, S-8), unless the art director approves mirroring per clip.
- **Colour.** The cowgirl's jacket stays **one flat colour region** so the pipeline can recolour it to sage and orbit, as in #40. Only the rust jacket is requested.
- **No baked shadow, ground, background, text or outline halo.** The contact shadow is drawn separately by the game.
- **Lighting and camera** exactly as the style block: three-quarter overhead, key light upper-left.
- **Files:** one strip per clip per direction, kebab-case, **PNG-32 straight alpha**, frames left to right, equal width: `cowgirl-walk-east.png` (strip), and a 2-line manifest listing the frame count and cell size.

## #42 Cowgirl (Juno by default; the player renames her)
**Cell:** display **22 × 46**, so **44 × 92 px** per frame (currently the whole sprite). Directions: south, east, north, west.

| Clip | Frames | Speed | Loop | What it shows |
|---|---|---|---|---|
| `idle` | 4 | 3 fps | yes | Standing. Slow breath, a small hat-brim and braid sway, weight shifting once. Frame 0 = current sprite. |
| `walk` | 6 | 8 fps | yes | Relaxed stride: contact, down, passing, contact (other foot), down, passing. Arms swing opposite the legs. |
| `run` | 6 | 12 fps | yes | Lean forward, longer stride, a flight frame, the braid and neckerchief trailing. Not a sprint: still a cozy frontier trot. |
| `use` | 5 | 8 fps | once | Standing, reaches one hand forward at chest height and turns or presses: for tuning the radio, throwing a switch, using a console. Ends back in the idle pose. |
| `crouch` | 5 | 8 fps | once | Kneels to inspect something on the ground: a cable, a footprint, a survey post. Ends in a held kneeling pose, then returns. |

**Count:** (4 + 6 + 6 + 5 + 5) = 26 frames × 4 directions = **104 frames**.

**Minimum to ship:** `idle` and `walk` in all four directions (40 frames). `run`, `use` and `crouch` can follow.

**Prompt per clip (append to the style block):**
> Character animation strip of the attached cowgirl, **{clip} cycle, facing {direction}**, {frames} equally spaced frames in one row, each frame 44 × 92 px at the same scale as the reference sprite, soles on the same baseline in every frame, identical costume and proportions to the reference, {clip description from the table}. Transparent background, no ground shadow.

## #43 Scout (the player's dog; the player renames him)
Orange-and-white Brittany spaniel, floppy ears, red bandana, a harness with a small pack (bible §8). **Cell:** display **36 × 28**, so **72 × 56 px** per frame, paws on the row the current sprite uses (origin at 0.92 of the height). Sitting and sleeping poses still fit the same cell.

**Names:** the current sprites are `front, right, back, left`. The new frames use the standard names, so **south = front, east = right, north = back, west = left** (S-10).

| State | Frames | Speed | Loop | Views | What it shows |
|---|---|---|---|---|---|
| `idle` | 4 | 3 fps | yes | S, E, N, W | Standing: tail swish, one ear flick, a breath. Frame 0 = current sprite. |
| `walk` | 6 | 10 fps | yes | S, E, N, W | Trot, floppy ears bouncing, tail up. |
| `sniff` | 6 | 6 fps | yes | S, E, W | Nose to the ground, snuffling side to side, tail level. |
| `sit` | 4 + 4 | 6 fps, 3 fps | in, then loop | S, E, W | Sits down (4 frames), then a held sit with a tail thump and head tilt (4-frame loop). |
| `sleep` | 4 + 4 | 6 fps, 2 fps | in, then loop | E, W | Circles and curls up (4 frames), then a slow breathing loop with one ear twitch (4 frames). |
| `excited` | 6 | 10 fps | yes | S, E, W | Bouncing on the spot, tail wagging fast, ears flapping, mouth open in a happy pant. |

**Count:** idle 16, walk 24, sniff 18, sit 24, sleep 16, excited 18 = **116 frames**.

**Minimum to ship:** `idle` and `walk` (40 frames). Next `sniff` and `excited`, then `sit` and `sleep`.

**Mood rules:** warm and gentle. Nothing scared, hurt, aggressive or sad. No new accessories.

## What the game will do with them (so you know what matters)
- Animations play only while the matching thing is happening: walking and running follow the movement; `use` and `crouch` play once on an interaction; Scout's states follow what he's doing (following, waiting, finding something).
- Under **Reduce motion**, every character holds its idle frame 0 and nothing cycles.
- Foot sliding is tuned by the game's speed, so the stride length in the art should match the walk speed shown by the current sprite's bob (about one body length per two steps).

## Acceptance checklist
- [ ] Same character, costume and colours as the references, in every frame and every direction.
- [ ] Every frame in one cell size; feet or paws on one baseline; no sideways drift.
- [ ] Idle frame 0 equals the current static sprite, pixel for pixel in silhouette.
- [ ] Exactly 2× (or a clean 4× source that downscales to 2×), transparent, clean edges, no halo, shadow, ground or text.
- [ ] East and west drawn, not mirrored; the hat badge, bandana knot and pack are correct on each side.
- [ ] Jacket is one flat colour region (cowgirl).
- [ ] Cycles loop without a visible pop; one-shot clips end in the idle pose.
- [ ] Tested in engine against the ranch and Badlands floors at gameplay scale (1× and 1.5×), and reads clearly at 22 × 46 and 36 × 28.
