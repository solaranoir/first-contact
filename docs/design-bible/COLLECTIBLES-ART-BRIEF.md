# Collectible patches and postcards: art brief (GUG-055)

Persistent illustrated collectibles awarded for expeditions and discoveries. Today the game has **two badges** (Signal Wrangler and Frontier Engineer, with placeholder SVG icons), **ten discoveries**, and a photo mode whose postcards are composed by code from a screenshot, a border and a caption. There are **no illustrated collectibles** and nothing persistent beyond the two badges.

The art is the request here. Which collectible is awarded for what, where it is shown (the Journal, the later display wall, #87) and how it is saved are engineering and story work done once the art exists; captions and names are added by the game, never drawn.

## Paste first in every prompt
The **Style block** and **Negative prompt** from [GUG-036-ART-BRIEF.md](./GUG-036-ART-BRIEF.md). Change the camera line: collectibles are **flat, front-on, straight-on objects** (no three-quarter overhead view). Keep the light (upper-left), palette, linework and dry-print grain.

## Attach as references
`reference/items/` (the approved item icons, for linework and palette at small sizes), `reference/r4-ranch-cabin.png`, `reference/r5-wayfarer-and-pad.png`, and `reference/observatory/` for the three places.

## Rules for every piece
- **No baked text, letters, numbers or logos.** Not even embroidered lettering. Use **symbols and scenes**; the game adds the name.
- **Transparent background**, clean edges, no halo, no drop shadow.
- **Exact 2× density.** Files kebab-case, PNG-32 straight alpha.
- **Spoiler-safe.** Nothing shows the recording's contents or hints at a mystery. The recording is a reel, never a face or a message.
- **Both endings equal.** The two ending patches match in size, detail, colour weight and warmth; neither is the "good" or "bad" one.
- **Originals only.** No real-world brand, agency or mission insignia.

## A. Patches (embroidered cloth patches)
Look: a merrowed (stitched) border, visible thread texture, slightly uneven hand-made edge, rust, sage, cream, gold and orbit blue, one central symbol. Two or three colours of thread plus the cloth ground.

**Size:** display **96 × 96**, so **192 × 192 px**, with a little empty margin. Round, shield, or arched-top shapes; vary the silhouette by category so patches are recognisable in a row.

| # | Patch | Shape | Central symbol |
|---|---|---|---|
| P1 | **Signal Wrangler** (profession, replaces the SVG) | Round | A lasso loop drawn as a radio wave around a small antenna, three survey-post dots |
| P2 | **Frontier Engineer** (profession, replaces the SVG) | Round | A wrench crossed with a cable coil over a junction box, a lit spark |
| P3 | **Standing Wave Homestead** (the ranch) | Shield | The radio mast with its dish and pennant over the cabin roof and the porch lamp |
| P4 | **Redshift Badlands Expedition** | Arched top | The sandstone arch at Observatory Pass, a relay pole leaning beside it |
| P5 | **Redshift Observatory Restored** | Octagon | The dome and the moon window, a single amber light in it |
| P6 | **Meridian Reconnected** (ending: Reconnect) | Round | Three small lamps glowing green across a horizon line, a soft ring signal above |
| P7 | **A Quiet Frontier** (ending: Isolate) | Round | A single small marker glowing on a chart, a tape reel below, a dark dome far behind |

**Count:** 7 patches. **Minimum to ship:** P1 to P5 (they cover everything in First Contact before the decision); P6 and P7 are requested together so they match.

**Prompt (per patch, after the style block):**
> Embroidered cloth patch, flat and front-on, {shape}, merrowed border, visible thread texture, {symbol}, in rust, cream, sage and a little gold on a dark cloth ground, **no text or lettering of any kind**, transparent background, 192 × 192 px, centred with a small margin.

## B. Discovery stamps
One small **postage-style stamp** per discovery (ten today), as a souvenir in the Journal. They are small, simple and decorative.

**Size:** display **40 × 48**, so **80 × 96 px**. A perforated edge, a tiny scene or object inside, a single inked postmark ring overlapping the corner (a blank ring: **no letters**). Two or three inks only.

Requested as **ten images** named `stamp-<discovery-id>.png`, one per discovery id in `src/content/mission.ts` (the list is the ticket's; engineering supplies a one-line description of each, so the scene matches). Keep every scene to an **object or a place the player has already seen**, so none is a spoiler.

**Minimum to ship:** the first four discoveries (the ones found before the observatory).

## C. Collectible postcards
Illustrated postcards awarded for reaching a place or finishing a chapter. They are **separate from photo-mode postcards**, which keep using the player's own screenshot.

**Size:** display **200 × 140**, so **400 × 280 px** (10:7), front art only, with a thin cream border and slightly worn corners.

| # | Postcard | Scene |
|---|---|---|
| C1 | Standing Wave at dusk | The ranch from the road: cabin, mast, Wayfarer on its pad, the porch lamp lit |
| C2 | The Redshift Badlands | The survey trail and a leaning relay pole beneath layered sandstone |
| C3 | Through the Moon Window | The observatory interior with the moon window and the telescope, daylight, amber consoles |
| C4 | Wayfarer in flight | The ship small against a huge sky over the mesas, from below |
| C5 | A Radio Porch at Night | The receiver on the porch, a lamp, a dog asleep |
| C6 | Three Lamps (Reconnect) | Three green settlement lamps across a dark plain |
| C7 | A Quiet Frontier (Isolate) | The ranch at dusk, one lit window, a calm horizon |

C6 and C7 are equal in size, warmth and detail.

**Also, one postcard back** (`postcard-back.png`, 400 × 280): cream card stock with a blank address area (faint ruled lines), a blank stamp box in the corner, and a blank round postmark ring. **No text.** The game writes the caption and date.

**Count:** 7 fronts + 1 back. **Minimum to ship:** C1 to C3 and the back.

## Summary of the request
| Set | Count | Minimum first |
|---|---|---|
| Patches | 7 | 5 |
| Discovery stamps | 10 | 4 |
| Postcards (front) | 7 | 3 |
| Postcard back | 1 | 1 |
| **Total** | **25** | **13** |

## Acceptance checklist
- [ ] Same hand, palette and grain as the approved items and reference sheets.
- [ ] No text, letters, numbers, logos or real-world insignia anywhere, including thread and postmarks.
- [ ] Each piece is recognisable at its display size and at half size (the Journal shows them small).
- [ ] Transparent, clean edges, no halo or baked shadow; exact 2× sizes.
- [ ] No spoilers: nothing shows the recording's contents or confirms an unsolved mystery.
- [ ] The two ending patches and the two ending postcards match in size, detail and warmth.
- [ ] Manifest entry per asset; approval through `ASSET-APPROVAL.md`.
