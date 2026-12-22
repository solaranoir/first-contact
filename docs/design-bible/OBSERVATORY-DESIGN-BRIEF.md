# Redshift Observatory design brief (GUG-046)

The look, light, scale and layout of the Redshift Observatory interior, where the moon window sits, how the exterior reads from the Badlands, and the art still to request. It is written from the first art sets, which are now in engine. Their status is tracked in [docs/world/OBSERVATORY_ART.md](../world/OBSERVATORY_ART.md).

All rules in [PERSPECTIVE-AND-SPRITE-STANDARDS.md](./PERSPECTIVE-AND-SPRITE-STANDARDS.md) (S-1 to S-10) apply. The style block and negative prompt in [GUG-036-ART-BRIEF.md](./GUG-036-ART-BRIEF.md) start every prompt below.

## 1. What the place is

A decommissioned Meridian listening station on the Redshift crest, reached through Observatory Pass from the Badlands. The map describes it as *"an octagonal steel-and-brass listening station beneath a giant desert moon window."* It is the mission's workshop: the player salvages a cable, restores power, routes the relay, decodes the recording, and makes the ending decision here.

Its job in the story is **dormant → restored**. The room is readable and safe from the first visit, but it is visibly asleep. Restoring power is the payoff, so the powered state must be clearly warmer and more alive.

## 2. Look and materials

Cosmic Frontier Modernism, as in the ranch and Badlands, but indoors and engineered rather than weathered timber and rock.

| Material | Where | Approximate colour (sampled from the approved art) |
|---|---|---|
| Teal-slate deck plate, riveted, with rust bloom | Floor | #2F4A4F base, #263C46 shadow |
| Gunmetal steel with rivets and verdigris scratches | Wall frames, pillars, cabinets | #55666A, outline #1B2326 |
| Stardust cream enamel panels | Wall infill, consoles, cases | #EADCC3 |
| Redshift copper stripe | One horizontal band on panels and cases | #B5532F |
| Brass and copper fittings | Pipes, trims, hinges, telescope | #C89A4B, #B06A3B |
| Signal amber | Lamps, lit screens, indicator lights only | #F2BD78 to #D6A050 |
| Hazard yellow | Walkway edging and floor hatch stripes only | #E0A63C |

Rules:

- Every object has the same heavy dark outline (S-6) and the same light grime and edge wear. Nothing is pristine and nothing is wrecked.
- **Amber means power.** Use it only on lit lamps, screens and indicators, so it reads as a state cue.
- Navy blue is not part of this room. Some preview sheets drifted towards navy panels. Use gunmetal teal-grey instead.
- No baked text or lettering (bible rule). The relay rack's single A/B/C channel letters are the one proposed exception, because they match the puzzle.

## 3. Light (S-9)

The key light is from the upper left in every piece. Contact shadows are separate (S-9), never painted in.

| State | When | What changes |
|---|---|---|
| **Dormant** | Before power is restored | Consoles dark, battery cells dim, junction damaged with a red fault lamp, feeder cable lying loose. Light comes only from daylight through the moon window (a warm patch on the floor below it) and the caged red emergency lights. The overall read is cool teal. |
| **Restored** | From `power-restored` onwards | Console screens amber, battery cells lit, junction repaired with an amber lamp, lamp pools under the wall lamps and over the central floor. The overall read is warm. |

The moon-window daylight is present in both states. It is the room's constant, and it points the eye north to the window and console.

## 4. Scale (S-4)

- 1 m ≈ 24 world units. The cowgirl is 44–48 tall and doors are 32 × 52.
- The north wall face is 96 tall, so wall furniture painted into it (lockers, shelves) is 40–60 tall.
- Free-standing furniture: consoles about 160 × 88, benches and shelves 80–96 wide, the trolley about 52 wide.
- Small props are at least 24 units on their shortest side, or they become unreadable. Anything smaller belongs in the interface (journal, inventory) rather than the room.

## 5. Layout (footprints are fixed)

The room is 960 × 768 (30 × 24 tiles). Coordinates are world units, measured at each object's ground-contact point. Existing v1.0 colliders don't change. New footprints are listed in `APPROVED_MIGRATIONS` (`src/tests/worldMigration.test.ts`), and each needs the owner's approval.

```
 x:0        160       330    480        688   800     960
 y:0   ┌──────────── north wall, moon window at centre ───────────┐
       │corner│utility│station│  MOON WINDOW  │station│utility│corner│
   96  ├──────────────────────────────────────────────────────────┤
       │ [pillar]   telescope   daylight patch     chart  [pillar] │
  224  │ shelf                  ┌─CONSOLE─┐               workbench│
       │ crate                  └────┬────┘                        │
  352  │ battery  ┌────────────── walkway ──────────────┐   relay  │
       │ junction │                                     │   instr. │
  528  │ cable    └──────────────┐      ┌───────────────┘  trolley │
       │ [pillar]                │ path │        hatch    [pillar] │
  704  ├─────── rail ───────── AIRLOCK (exit) ───────── rail ───────┤
  768  └──────────────────────────────────────────────────────────┘
```

| Zone | Contents | Purpose |
|---|---|---|
| North | Wall with the moon window; console (480, 288); telescope (330, 190); star chart table (688, 240) | Story focus: decode the recording, make the decision |
| West bay | Utility shelf, salvage crate (144, 352), battery bank, power junction (144, 512), loose cable | Salvage the cable and restore power, in circuit order top to bottom |
| East bay | Workbench, relay rack (800, 416), diagnostic instrument, trolley | Diagnose and route the relay |
| Centre | Cross-shaped crosswalk walkway | Routes between the stations; kept clear of props |
| South | Guard rails and the airlock exit (480, 680); sand drifted in from the Badlands | Arrival and departure |

Keep the walkway and every interaction anchor clear. Furniture stands against the side walls, never in the middle of the floor.

## 6. The moon window

- **Position:** centred in the north wall, at about x 377–583 and y 0–96. It's painted into the wall art (S1), not a separate object.
- **View:** a large pale moon over red mesas, in daylight. The view must match from every window in the room. The batch 1 wall panel that shows night outside is not used, for this reason.
- **On the floor:** a warm patch of daylight (`obs-window-light`) at (480, 150), between the window and the console, in both states.
- **Compared with v1.0:** the window used to be hidden beneath the wall. Making it visible is a deliberate visual change.

## 7. The exterior from the Badlands (E1)

The observatory should be seen before it is entered.

- **Where:** on the crest north of the Observatory Pass trailhead (the gate at (1360, 224) on the Badlands map). It's drawn as a backdrop at the map's north-east edge, about (1400, 96), above the pass walls. It has no footprint and is never walkable.
- **What:** a cream-and-rust domed observatory with a small steel annex and a short dish or antenna, on a rock ledge. It's drawn in the Badlands art style (B9 sandstone, warm desert light) rather than the interior style, matching editorial illustration O7.01.
- **States:** a dark dome slit and unlit windows before power is restored, and a lit amber slit and windows after. Seen from the Badlands, that shows the player's progress.
- **Size:** about 192 × 128 world units (384 × 256 px), with its origin at the base of the ledge.

## 8. Still to request

**Received after this brief was first written** (structure atlas and exterior): the I4 straight channel pieces in both states (O-R2, in engine), the S4 and S5 pillars at their footprint sizes (O-R4, in engine), east wall modules (O-R6, in engine), the red emergency glow (O-R7, in engine), and the exterior (O-R8, now prepared as a registered unlit and lit pair, not yet placed). A green routed relay rack arrived, but it is a different drawing from the in-game fault rack, so O-R1 still needs a matching pair. The atlas wall strip is a front face, so O-R3 is still open.

Each item below is ready to paste after the style block. Every request needs real transparency (S-10): no cream or white matte, no coloured fringe, one object per file, and paired states on identical canvases.

**Needed for the room's states and layout**

1. **O-R1. Relay rack, routed state.** *"The same Meridian relay rack as the reference, identical canvas, position and proportions. All three channel modules lit with steady amber indicators, the patch cables plugged neatly into their sockets, no loose cables. Front view, three-quarter overhead."* It must register with `obs-relay-rack-fault.png`.
2. **O-R2. Feeder cable run (I4).** *"A low steel floor cable channel with a grated top, seen from three-quarter overhead: a straight horizontal piece, a straight vertical piece and a 90° corner. Each piece in two states on identical canvases: BROKEN (the cable cut, with frayed copper ends and an empty gap in the channel) and SPLICED (a new black cable clamped with brass splice sleeves)."* It runs from the junction (144, 512) east along the walkway's west edge.
3. **O-R3. Side wall (S3).** *"The observatory's side wall seen from three-quarter overhead: the gunmetal wall top with rivets and a narrow strip of the cream inner face, 80 units wide, as a vertical strip that repeats seamlessly every 128 units."* East may be the west wall mirrored, if the art director approves.
4. **O-R4. Pillars sized to their footprints (S4, S5).** *"A sturdy riveted gunmetal support column with a broad stepped base and a brass collar, in two versions: a base exactly 96 wide by about 48 deep, and a base exactly 128 wide by about 40 deep, each about 130 tall."* These replace the derived plinths.

**Polish**

5. **O-R5. Wall-base strip (T6).** A soft grime-and-shadow band where the floor meets the walls, repeating seamlessly in both a horizontal and a vertical version, on real transparency.
6. **O-R6. East wall modules.** One or two north-wall modules for the east half (for example, an archive or instrument wall), lit from the upper left. They replace the mirrored station and utility pieces.
7. **O-R7. Emergency glow.** Soft red light pools for the floor and the wall base under the emergency lights, for the dormant state.

**Exterior**

8. **O-R8. Observatory exterior (E1).** As described in §7, dark and lit, on identical canvases.

## 9. Acceptance

The acceptance checklist in [GUG-036-ART-BRIEF.md](./GUG-036-ART-BRIEF.md) applies, plus:

- the material and amber rules in §2;
- the light states in §3;
- footprint sizes exactly as requested;
- no change to an existing collider without an approved migration.

Assets enter at `in-engine-review` and are approved through [ASSET-APPROVAL.md](./ASSET-APPROVAL.md).
