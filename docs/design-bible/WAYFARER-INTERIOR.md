# Wayfarer interior (GUG-044)

The ship's cabin is a fourth location, `wayfarer`, reached from the ranch and always open. Status of the art: `in-engine-review` (owner approves the look in the PR).

## How the player gets in and out

- **In:** the *Boarding Ramp* on the ranch pad (`ranch-wayfarer-hatch`, action "Board the Wayfarer"). It is a travel object; it is not the navigation console.
- **Out:** the *Boarding Hatch* at the stern (`wayfarer-exit`). Leaving returns the player to the ranch's default spawn (`TRAVEL` always uses the destination's default spawn).
- **Helm:** the helm opens the existing navigation panel, so flying still works from inside. The cabin is not a flight destination; the panel is driven by territory content, not the location registry.

## Room

- 384 × 288 world units (12 × 9 tiles), one scale for every piece: 0.34 world units per sheet pixel. The brief planned 640 × 448; the delivered art is drawn larger, so a compact cabin keeps it crisp at 2× density.
- The camera centres the cabin and does not follow (it fits the window whole); the backdrop fills the rest. Wider maps are unchanged.
- Walls are 48 units thick because the domain keeps the player 1.5 tiles inside every edge.
- Fittings are inspect-only notices: pilot seat, chart table, radio rack, bunk, galley, storage locker, bench and the dog bed. Each has one sentence of flavour. **Nothing new in the story**; the text is "proposed" and the owner approves it in the PR.

## Assets

`scripts/prepare-wayfarer-art.mjs` (`npm run art:wayfarer`) cuts 32 PNGs from `reference/wayfarer/wayfarer-asset-sheet.png` into `src/assets/art/wayfarer/`. Originals stay in the repo root and in `reference/wayfarer/`. Registered in `src/content/assets/wayfarerArt.ts`.

Registered but not yet used: the day and night canopy sky strips (the bow art has a baked daytime sky and there is no time-of-day switch for it), the pennant, tool roll, charts, the cream mug, the dark rack and the ship's lamp glow.

## Sound and light

- Ambience and music: a warm engine hum with a quiet settling tick; the ranch tune, very soft. Footsteps use the deck-plate ("grating") foley.
- The interior has no day/night wash (it is not sky-lit); dust and lamp glows come from the `wayfarer` atmosphere profile. Reduce motion stops the drifting dust.

## Open for the owner

See the decision list in the pull request.
