# Collectibles (GUG-055)

Illustrated patches, discovery stamps and postcards, shown in the Journal's **Collection** tab. Art brief: [COLLECTIBLES-ART-BRIEF.md](./COLLECTIBLES-ART-BRIEF.md). Art status: `in-engine-review` (the owner approves the look in the pull request).

## What is earned, and for what

Nothing new is saved. Each collectible is earned by something the save already records (a badge, a discovery or the decision), so it persists with the save and is repaired with the rest of the state by the invariants. `earnedCollectibles(state)` in `src/content/collectibles.ts` is the whole rule.

| Piece | Earned by |
|---|---|
| Patch: Signal Wrangler, Frontier Engineer | the two existing badges (the patch art replaces the placeholder icon in the Badges tab) |
| Patch: Standing Wave Homestead; postcard: Standing Wave at Dusk | discovery `ranch-radio-log` (the first signal) |
| Postcard: A Radio Porch at Night | discovery `signal-7113` |
| Patch: Redshift Badlands Expedition; postcard: Wayfarer in Flight | discovery `observatory-bearing` |
| Postcard: The Redshift Badlands | discovery `buried-conduit` |
| Patch: Redshift Observatory Restored; postcard: Through the Moon Window | discovery `observatory-powered` |
| Patch: Meridian Reconnected; postcard: Three Lamps | the Reconnect decision |
| Patch: A Quiet Frontier; postcard: A Quiet Frontier | the Isolate decision |
| Ten stamps | one per discovery, in the discovery order (scene-to-discovery mapping below) |

Both endings earn exactly one patch and one postcard, equal in number and weight. Locked pieces show a dashed slot and how they are earned, never the picture.

Stamp scenes: radio set (`ranch-radio-log`), lattice tower (`signal-7113`), mesas (`observatory-bearing`), paw print (`buried-conduit`), dome (`observatory-powered`), dish (`relay-channel-b`), night sky (`beyond-the-line`), wildflowers (`ending-reconnect`), yucca (`ending-isolate`), crystal (`standing-wave-upgraded`). The scenes are an object or a place, never the recording's contents.

Names, hints and alt text are written in code; the art has no text. They are **proposed**, and the owner approves them in the pull request. Nothing adds to the story and no mystery is confirmed.

## Files

`scripts/prepare-collectibles.mjs` (`npm run art:collectibles`) cuts the 25 pieces from `reference/collectibles/collectibles-sheet.png` (a copy of the owner's sheet; the original stays in the repo root) into `src/assets/art/collectibles/`. The sheet's ground is a pale, partly transparent wash, so each piece is found from its opaque pixels and its edge is feathered one pixel inward.

| Kind | Display | File |
|---|---|---|
| Patch | 96 × 96 | 192 × 192 |
| Stamp | 40 × 48 | 80 × 96 |
| Postcard and back | 200 × 140 | 400 × 280 |

Pieces are centred on these canvases in proportion, so the delivered postcards (about 1.5:1) and stamps have a little transparent padding against the brief's 10:7 and 5:6.

## Not in this ticket

- Photo-mode postcards are unchanged; they keep the player's own screenshot.
- The later display wall (#87) and any "new collectible" notice. Notices carry one message per event, so adding one needs a design of its own.
- The postcard back's caption is the postcard's name; the brief's date is not shown because the save does not record when something was earned.
