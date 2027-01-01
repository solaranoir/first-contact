# Wayfarer interior and cockpit: art brief (GUG-044)

The Wayfarer's **exterior is already in the game** (`art.wayfarer-ship`, 328 × 226 on the ranch, and the Badlands version at 256 × 176). What's missing is the inside: a **cockpit** and a **living interior**, drawn at a consistent scale and with the same identity as the hull. There is **no interior map yet**; engineering builds it once this art is approved, and authors the collision footprints to fit the art (the owner approves them, as for the observatory).

## Decisions the brief assumes (owner: change before generating if you disagree)
1. **A cutaway interior, 640 × 448 world units.** It is a little bigger on the inside than the 328-unit hull outside, the usual cozy-ship licence. The cowgirl stays 22 × 46 in it, so the room is about 29 cowgirls wide. *Alternative:* a compact 480 × 320 cabin at true scale, with fewer props (drop the bunk or the galley).
2. **One main room.** Cockpit at the bow (north), living area in the middle, boarding ramp and hatch at the stern (south). A second room can follow later.
3. **Single lit state**, warm and lived-in. The ship always has power, so there is no dark and lit pair. Lamp glows are separate images so the game can make them breathe.
4. **Nothing new in the story.** No new characters, places, names or lore. Objects only suggest a well-used, inherited frontier ship: patched, mended, cozy.

## Paste first in every prompt
The **Style block** and **Negative prompt** from [GUG-036-ART-BRIEF.md](./GUG-036-ART-BRIEF.md).

## Attach as references
- `reference/r5-wayfarer-and-pad.png` (the hull: cream and rust, orbit-blue cockpit window, rounded mid-century shapes, rivets and service hatches).
- The in-game Wayfarer: `src/assets/art/ranch/wayfarer-ship.png`.
- The approved observatory for the interior look: `reference/observatory/` (materials, light and the way the room is laid out).
- `OBSERVATORY-DESIGN-BRIEF.md` for how a room brief is structured.

## Look
- **Materials:** oxidised steel, painted corrugated metal, timber trim, canvas, brass, worn leather, dusty glass. The hull's **cream and rust** appear as wall panels; **orbit blue** only in the canopy and a few instrument lights.
- **Mood:** a well-loved inherited ship: patches over welds, a hand-stitched pennant, a mended seat, mismatched mugs. No military look, no weapons, no neon.
- **Light (S-9):** key light upper-left (the canopy is the window), warm lamps inside. Warm cream and gold highlights, cool midnight shadows lower-right.
- **Scale (S-4):** the cowgirl is 46 tall, so a bunk is about 64 long, a doorway about 56 high.

## Layout (fixed; the art must fit it)
```
   ┌───────────── curved bow wall with canopy ─────────────┐   north
   │   pilot seat         helm console        chart table  │
   │  ┌──┐              ┌──────────┐          ┌────────┐   │
   │                                                       │
   │   comm rack     (open middle: walkway)    bunk        │
   │   ┌──┐                                    ┌──────┐   │
   │   galley nook     dog bed     lockers     workbench   │
   └──────────────── stern wall with hatch ────────────────┘   south
```
The walkway between the props stays clear (no prop in the centre 160-unit lane).

## Minimal asset list (sizes are world units = display size; PNG exactly 2×)

**Terrain**
| # | Asset | Size |
|---|---|---|
| W-T1 | Deck plating floor, seamless | 256 repeat (512 × 512 px) |
| W-T2 | Walkway runner (worn red rug or taped route), seamless | 48 × 256 repeat |
| W-T3 | Scuff and wear decal | ~96 × 64 |
| W-T4 | Wall-base transition (floor meets bulkhead) | ~256 × 32 |

**Structure**
| # | Asset | Size |
|---|---|---|
| W-S1 | Bow wall with the **cockpit canopy** (glass, frame, view left empty so the sky can be placed behind) | 640 × 96 |
| W-S2 | Stern wall with the **boarding hatch** (the exit interactable) | 640 × 64 |
| W-S3 | Side bulkhead, west; east mirrored if approved | 80 × 288 |
| W-S4 | Structural ribs, a pair | 64 × 96 |
| W-S5 | Canopy **sky**, day and night (two images, so the time of day can show) | 600 × 72 |

**Interactables**
| # | Asset | Size | States |
|---|---|---|---|
| W-I1 | Helm console with flight controls, screens left blank (no text, no readable glyphs) | 160 × 80 | one |
| W-I2 | Pilot seat, mended | 48 × 56 | one |
| W-I3 | Star chart table | 96 × 64 | one |
| W-I4 | Radio and comm rack | 64 × 96 | dark, lit |
| W-I5 | Bunk with a patchwork quilt | 96 × 64 | made |
| W-I6 | Galley nook: stove, kettle, mugs | 96 × 72 | one |
| W-I7 | Storage lockers | 48 × 80 | closed |
| W-I8 | Repair bench | 72 × 40 | one |
| W-I9 | Scout's bed, with a folded red bandana | 40 × 28 | one |

**Props and light**
| # | Asset | Size |
|---|---|---|
| W-P1 | Small props sheet: mug, lantern, tool roll, rolled charts, a boot, a plant in a can (separate images, transparent) | each ≤ 32 × 32 |
| W-P2 | Hand-stitched pennant on the bulkhead (colour-neutral, no lettering) | 32 × 48 |
| W-L1 | Lamp glow, small | 64 × 64 |
| W-L2 | Canopy light falling across the deck | 240 × 100 |

**Illustration (optional)**
| # | Asset | Size |
|---|---|---|
| W-O1 | The cockpit looking out over the ranch at dusk, for the travel screen. Same format as the story panels: 16:9, 1672 × 941, no text, two characters from behind. | 1672 × 941 |

That is **32 images** with state variants, plus the optional illustration.

## Rules for every asset (S-1 to S-10)
- Exact **2× density**; the **origin at the ground-contact point**; **contact shadows drawn separately**, not baked in; **kebab-case** names (`wayfarer-helm-console.png`).
- **No baked text, numbers or readable screens.** Labels are added by the game.
- Three-quarter overhead, front face and a narrower right face, parallel projection (no vanishing points).
- Transparent PNG-32, straight alpha, clean edges. Tiling textures must tile seamlessly.
- The art is **independent of collision**: engineering authors footprints; the art may overhang its footprint up-screen.

## Acceptance checklist
- [ ] Reads as the same ship as the exterior: cream, rust, orbit blue, rounded shapes, rivets.
- [ ] Every asset the same scale against a 46-unit cowgirl; beds, doors and consoles plausible.
- [ ] Light from the upper-left; canopy light falls consistently.
- [ ] Cozy, lived-in, patched; nothing military, nothing new in the story.
- [ ] State pairs align pixel for pixel (radio dark and lit).
- [ ] No text, screens are blank, no baked shadows or ground.
- [ ] Walkway lane stays clear; a 22 × 46 cowgirl and a 36 × 28 dog can move through every gap.
- [ ] Manifest entry per asset; reference sheets in `reference/wayfarer/`; approval through `ASSET-APPROVAL.md`.
