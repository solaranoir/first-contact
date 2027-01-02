# Cowgirl animation (GUG-042)

**Status: in engine review.** The owner-generated sheets replace the static sprite while she moves and stands, which changes how she looks on screen, so the look is the owner's to approve. The static sprites (A-1) stay as the fallback.

## What is in the game

| Clip | Frames | Plays |
|---|---|---|
| idle | 4 at 3 fps, looping | standing still |
| walk | 6, advanced by distance (one cycle per 38 world units) | moving, so the feet keep pace with the ground |
| use | 5 (reach and return, 9 steps), once | radio, console, chart, relay rack, antenna, greenhouse, workshop, power junction, locker, salvage crate |
| crouch | 5 (kneel, hold, stand, 10 steps), once | survey posts and the buried cable |

Travel objects (Wayfarer, observatory gate and exit) play nothing: she just leaves. Moving cancels a gesture. Opening a panel does not freeze it: the gesture plays out behind the panel.

Four directions, each drawn (not mirrored), in three outfits. Rust is the sheets as drawn; sage and orbit recolour the jacket only, using the lightness ramp learned from the approved static sprites (neckerchief, hair, cuffs and boots keep their colours).

**Not built:** the run clip. The game has no sprint input; the sheets have run frames for a later ticket.

## Rules kept

- **Exactly 2× (S-5).** Each frame is a 60 × 92 px cell, drawn at 30 × 46. The soles sit on the bottom row, so origin, shadow and collider are the same as the static sprite's. The cell is wider than the static 44 px because a stride or a kneel is wider than standing.
- **Visual only.** No collider, speed or interaction depends on the clip.
- **Reduce motion:** holds idle frame 0 (docs/ACCESSIBILITY.md).
- **Budget:** only the chosen outfit's 16 strips load (about 1.7 MB decoded, against the 2 MB `animationBytes` budget approved for this ticket; the 1 MB essential set is unchanged). If they are not loaded, the scene draws the static sprite. An outfit changed mid-session keeps the static sprite until the next scene start.

## How the art was prepared

`npm run art:anim` (scripts/prepare-cowgirl-anim.mjs) reads the four sheets in `docs/design-bible/reference/animation/` (the owner's originals stay in the repo root) and writes 48 strips to `src/assets/art/characters/anim/`:

1. Finds each frame by connected components, and cuts the figure out fully opaque (removes the red and olive fringe from the generated sheets).
2. One scale per direction, so the figure matches the static sprite's height; frames are aligned on the head and shoulders with the soles on one row.
3. Recolours the jacket for sage and orbit.

**Clip layout was inferred** from frame widths and heights (south, east and north: idle 0-3, walk 4-9, use 15-19, crouch 20-24; west has two more run frames, so use is 17-21 and crouch 22-26). Please confirm it matches the sheets' intent.

**Unused:** the large front-view walk and run sheets (5 and 6, about 625 px tall).
