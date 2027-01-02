# Scout animation (GUG-043)

**Status: in engine review.** The owner-generated sheet replaces the static Scout sprite while he stands and trots, which changes how he looks on screen, so the look is the owner's to approve. The static sprites (R3) stay as the fallback.

## What is in the game

| Clip | Frames | Drawn | Plays |
|---|---|---|---|
| idle | 4 at 3 fps, looping | S E N W | standing |
| walk | 6, advanced by distance (one cycle per 26 world units) | S E N W | trotting, so the paws keep pace with the ground |
| sniff | 5 (6 south) at 6 fps, once | S E W | standing still 4 seconds |
| sit | 8: sit down (0-4), then breathing (5-7) | S E W | standing still 11 seconds; stands again before sleeping |
| sleep | 8: lie down (0-4), then slow breathing (5-7) | E W | still 42 seconds; plays after the stand-up |
| excited | 6 at 10 fps, once | S E W | the player uses something within 140 units of him (not leaving) |

Moving cancels any pose at once. Excitement wakes a sitting or sleeping Scout and is ignored while he is trotting. The world pausing (a panel) holds the pose, because time only moves with play.

**Views the sheet doesn't draw:** sniff, sit and excited have no north view, and sleep has neither south nor north. A pose facing one of those uses the nearest drawn view (south, or east for sleep), so he turns to face the player as he sits. North facing idle and walk are drawn.

## Rules kept

- **Exactly 2× (S-5).** Each frame is a 76 × 56 px cell, drawn at 38 × 28. The paws sit on the static sprite's ground line (row 54) and the origin is the same (0.92), so shadow, follow distance and collider are unchanged.
- **Visual only.** No behaviour, follow distance or route depends on the clip (companion/scoutFollower.ts is untouched).
- **Reduce motion:** holds idle frame 0 (docs/ACCESSIBILITY.md).
- **Budget:** 19 strips, 114 frames, about 1.9 MB decoded against a new 2 MB `scoutAnimationBytes` budget (the 1 MB essential set is unchanged). If the strips are not loaded the scene draws the static sprite.

## How the art was prepared

`npm run art:scout-anim` (scripts/prepare-scout-anim.mjs) reads `docs/design-bible/reference/animation/scout-animation-sheet.png` (the owner's "Brittany Spaniel Animation Sprite Sheet-2.png"; the original stays in the repo root) and writes the strips to `src/assets/art/characters/anim/`:

1. Finds each frame by connected components on the sheet's alpha, joins the antenna and tail tips to their dog, and cuts each figure out fully opaque.
2. Uses one scale per direction (east and west share one), so his idle frame 0 matches the static sprite's 54 px height; frames are centred on the body's mass with the lowest paw in the strip on one ground row (jump frames keep their height).

**Clip layout was read from the sheet** (rows and frame counts matched the layout below). Please confirm it is what you intended.

**Unused:** the second sheet ("Brittany Spaniel Adventure Sprite Sheet-1.png"). Its idle, walk and excited rows duplicate the animation sheet; its sit and sleep rows are turn-around sequences rather than four clean directions, and there was no reason to mix two renderings of the dog.
