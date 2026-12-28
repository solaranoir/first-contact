# Story panels: art brief (GUG-054)

Six illustrated moments, delivered as `src/assets/art/story/<id>.webp`. The art was supplied by the owner on 2026-12-25 (1672 × 941); the originals stay with the owner. Which moments, and their captions, are proposed in [STORY-PANELS.md](../narrative/STORY-PANELS.md).

## Shared instructions (paste with every panel)
> Retro-futurist frontier illustration for a cozy sci-fi western game. Painterly pixel-art finish matching the existing game art: warm desert palette (Midnight Meridian #192A32, Redshift Rust #AD5035, Solar Gold #D6A050, Desert Sage #929F87, Stardust Cream #EADCC3). Key light from the upper-left, warm cream and gold highlights, cool midnight-blue shadows lower-right. Cinematic 16:9 widescreen composition, 2560×1440 px. **No text, letters, numbers, logos or signatures anywhere**, including on screens, signs and dials. Characters: a young cowgirl in a wide-brim hat, rust or teal outfit, and a brown-and-white spaniel companion. Keep faces simple and turned partly away, because players rename both characters. Attach the cowgirl and Scout portrait sheets as character references.

## Panels
| File | Moment | Prompt |
|---|---|---|
| `ghost-carrier` | The signal is found | Night-lit ranch porch. The cowgirl leans toward an old brass-and-teal radio receiver whose indicator glows amber; the spaniel beside her has ears lifted, listening. Distant red mesas under a deep blue sky. Intimate, curious mood. |
| `into-the-badlands` | Setting out | The cowgirl and spaniel seen from behind, walking a survey trail into layered red sandstone canyons. Weathered relay poles lean along the path, some broken. Wide, open, adventurous mood, warm afternoon light. |
| `observatory-wakes` | Power restored | Inside a steel-and-brass octagonal observatory. Consoles flicker on with amber screens, and a large pale moon shows through the north window in daylight. The cowgirl stands at the repaired junction, her hand on the switch; the spaniel looks up at the lights. Wonder. |
| `the-recording` | The choice ahead | The cowgirl sits at the telemetry console listening through headphones, a magnetic tape reel turning beside her; the spaniel rests at her feet. Quiet and thoughtful, lit by screen glow. Nothing shows what the recording says. |
| `ending-reconnect` | Ending: Reconnect | Back at the ranch at dusk, the cowgirl on the radio mast fitting a new pre-amp. Across the horizon, three distant settlement lamps glow green for the first time in years; a faint, calm shimmer drifts in the sky beyond. Hopeful. |
| `ending-isolate` | Ending: Isolate | Back at the ranch at dusk, the cowgirl at her home receiver deck. A tape reel sits archived on a shelf, a small marker pulses on a private paper chart, and the spaniel is curled beside the warm receiver. The distant observatory on the crest is dark. Peaceful and protective. |

The two endings must match in size, framing and warmth, so that neither reads as the "good" ending.

## Delivery contract
- **Format:** WebP at quality 0.92, converted from the PNG (about 450-650 KB each; the PNGs were 2.7-3.2 MB). A 1:1 crop of PNG and WebP showed no visible difference on the pixel-art edges.
- **Size:** 1672 × 941. Shown up to 836 px wide, so 2× density holds. Larger source art is welcome; keep the 16:9 shape.
- **Names:** kebab-case ids, exactly as in the table. A panel without a file shows as its caption alone.
- **No baked text.** Captions and alt text live in `src/content/storyPanels.ts`.
- **Review notes:** the supplied set stays within the palette and shows the cowgirl and Scout consistently. In `observatory-wakes` the moon is large and pale in a daylit sky, matching OBSERVATORY-DESIGN-BRIEF §6.
