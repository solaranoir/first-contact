# Dialogue portraits (GUG-050)

The two recurring characters, the cowgirl (Juno by default) and Scout, each have four expressions. The places and machines that "speak" in notes (the Greenhouse, Mast and Orrery) have no portrait. Metadata and provenance are in `src/content/assets/portraits.ts`, and the bundled files are mapped in `src/ui/portraitUrls.ts`. GUG-063 (contextual dialogue) puts them on screen.

| Character | Expression | Portrait ID | Used for (from the brief) |
|---|---|---|---|
| Cowgirl | `steady` | `portrait-cowgirl-rust-steady` | Deck log, mission start |
| Cowgirl | `thinking` | `portrait-cowgirl-rust-thinking` | Field observations |
| Cowgirl | `surprised` | `portrait-cowgirl-rust-surprised` | Discoveries |
| Cowgirl | `smile` | `portrait-cowgirl-rust-smile` | Endings, the upgrade |
| Scout | `alert` | `portrait-scout-alert` | Hearing the signal |
| Scout | `happy` | `portrait-scout-happy` | Pride, the trail found |
| Scout | `sniffing` | `portrait-scout-sniffing` | The buried cable dig |
| Scout | `curious` | `portrait-scout-curious` | Questions, new places |

Originals as supplied: *Retro Cowgirl Expression Quartet.png* and *Retro Spaniel Portrait Grid.png*, both on 2026-12-23. Both match the identity in bible §8: the hat with star badge, red bandana, radio pack and rust jacket; Scout's orange-and-white coat, red bandana and harness with its radio pack, as on his sprite.

## Files and sizes
- **Originals:** `docs/design-bible/reference/portraits/<character>-sheet.png`, a transparent 1254 px 2×2 sheet.
- **Runtime:** `src/assets/art/portraits/<portrait-id>.png`, 128 × 128 RGBA, exactly 2× the 64 px display size. `<portrait-id>-large.png` is 256 × 256, 2× the 128 px size. Together they are about 1.1 MB, loaded only when a portrait is shown.
- **Regenerate** with `npm run art:portraits` (`scripts/prepare-portraits.mjs`). The script:
  - cuts the four cells and removes stray specks not joined to the figure;
  - frames all four expressions of a sheet with **one** square crop, so a character keeps the same size and position whatever the expression; the bust's flat bottom edge sits on the bottom of the square;
  - resamples in Chromium, and warns if any corner is not fully transparent;
  - finds the painted star on the cowgirl's hat in each expression and writes its centre and size to `src/assets/art/portraits/badge-anchors.json`.

## Use
- `<Portrait name=… character="cowgirl" expression=… appearance=… />` or `character="scout"`. `large` uses the 256 px file.
- It is **decorative by default**, because the speaker's name is always shown beside it. With `decorative={false}` its alt text is the character's current name plus the expression, such as "Biscuit, nose to the ground, sniffing". Players rename both characters, so no portrait carries text.
- **Hat badge.** The portraits are drawn with the star. For a crescent or sun, a small round badge pin (the same drawing as on the ranger card) is placed over the star at the measured point, 1.7 × the star's width so none of it shows.
- **Jacket.** Only the rust set has been drawn. Sage and orbit players see the rust portraits until those sheets arrive (`COWGIRL_PORTRAIT_OUTFIT`).
- A missing file renders nothing, and the name still says who is speaking.

## Still to come
Two sheets, sage and orbit. Attach the rust sheet as the reference and prompt: *"Repeat this sheet exactly; change only the jacket colour to #6E856B"* (sage), then *#4B6F7A* (orbit). To add them:
1. Save them as `docs/design-bible/reference/portraits/portrait-cowgirl-sage-sheet.png` and `…-orbit-sheet.png`.
2. Add them to `SHEETS` in the script, run `npm run art:portraits`, and check the badge anchors still match.
3. Point `COWGIRL_PORTRAIT_OUTFIT` at them and add their entries to `PORTRAIT_SHEETS`.

`src/tests/portraits.test.tsx` fails if any expression or jacket lacks a 2× file, or a badge anchor is missing or off the hat.
