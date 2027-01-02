# Story panels (GUG-054): APPROVED 2026-12-31

**Status: approved by the owner 2026-12-31.** The six moments and every caption are `approved` records in [canon-register.json](./canon-register.json) (`storyPanels`). The art is the owner's, supplied 2026-12-25 from [STORY-PANELS-ART-BRIEF.md](../design-bible/STORY-PANELS-ART-BRIEF.md). The owner approved the set as delivered, so it is canon.

## Rules the panels follow

- **Established facts only.** The 7.1 MHz carrier, the Meridian Line's lost relays, the observatory's moon window, the decoded tape, the three settlement lamps (Copper Meridian, Dry Creek, Solitude) and the unmapped carrier from the Silent Expanse all come from the Lore Bible and the existing ending text. No new named character, place or institution.
- **No mysteries confirmed (M-01 to M-06).** The recording's content is never shown or described. The new carrier stays "calm" and "unmapped".
- **Branch safety.** Nothing branch-specific before the decision. The two endings use the same layout, length and warmth, and each says what the ending *keeps*, not what it lost.
- **No pronouns.** Captions use {player} and {dog}, so players' renamed characters read naturally.
- **Text with every picture.** The caption is shown beside the art, so each moment reads in full without the picture, and `alt` describes the picture. The art carries no text.

## How they appear

| Moment | Shown |
|---|---|
| A Ghost Carrier, Into the Redshift Badlands, Power Returns | Once, as its own panel, when the journey reaches it and nothing else is open. Pauses the world; Continue or Esc returns. |
| The Recording | Inside the observatory console, above the decision it leads into (decoding and deciding happen in one sitting). |
| Three Lamps Answer / A Quiet Frontier | In the ending panel, for the branch chosen. |

Moments already reached when a journey loads never replay. Journal → Story keeps every reached moment, newest first. A panel with no art file shows as its caption alone.

## The panels

| Id | Title | Shown in | On when | Branch | Spoiler |
|---|---|---|---|---|---|
| `ghost-carrier` | A Ghost Carrier | own | step ≥ `prepare` and `radioIdentified` | both | none |
| `into-the-badlands` | Into the Redshift Badlands | own | step ≥ `survey` | both | none |
| `observatory-wakes` | Power Returns | own | step ≥ `relay` | both | mid-mission |
| `the-recording` | The Recording | console | step ≥ `decide` and `recordingDecoded` | both | mid-mission |
| `ending-reconnect` | Three Lamps Answer | ending | step ≥ `complete` and `upgradeInstalled` | reconnect | post-decision |
| `ending-isolate` | A Quiet Frontier | ending | step ≥ `complete` and `upgradeInstalled` | isolate | post-decision |

### `ghost-carrier`: A Ghost Carrier

**Caption:** On the porch at Standing Wave, the old receiver catches an unscheduled pulse in the 7.1 MHz band. {player} leans in to listen, and {dog}’s ears lift.

**Alt text:** {player}, in a wide-brimmed hat, leans toward a brass radio on a lamplit porch at night, chin in hand. {dog} sits close, ears lifted. Red mesas and a pale moon lie beyond the railing.

### `into-the-badlands`: Into the Redshift Badlands

**Caption:** {player} and {dog} follow the survey trail into the Redshift Badlands, past relay poles the Meridian Line lost years ago.

**Alt text:** Seen from behind, {player} and {dog} walk a dusty trail between red sandstone cliffs. Leaning, broken relay poles trail cables toward a deep canyon and a natural arch.

### `observatory-wakes`: Power Returns

**Caption:** With the junction repaired, Redshift Observatory wakes: consoles glow amber beneath the moon window, and {dog} looks up at the lights.

**Alt text:** {player} throws a switch on a wall junction inside the observatory. Rows of consoles light up amber, a great telescope points at a pale moon in a daylit sky, and {dog} gazes up, tail wagging.

### `the-recording`: The Recording

**Caption:** {player} listens to the decoded tape at the telemetry console while {dog} dozes underfoot. There is a choice to make.

**Alt text:** {player} sits at a console in headphones, chin in hand, watching a waveform beside turning tape reels. {dog} sleeps on a striped rug under the desk; desert mesas show through the curved window.

### `ending-reconnect`: Three Lamps Answer (reconnect)

**Caption:** Back at Standing Wave, {player} fits the Wideband Meridian Pre-Amp to the mast. Three settlement lamps glow green across the horizon, and a calm, unmapped carrier drifts in from the Silent Expanse.

**Alt text:** At dusk, {player} fits a small device to the ranch’s radio mast while {dog} looks up happily. Three green lights shine on distant mesas, and a faint green shimmer drifts across the sky.

### `ending-isolate`: A Quiet Frontier (isolate)

**Caption:** Back at Standing Wave, {player} settles in at the home receiver. The observatory on the crest stays dark, the recovered tape is archived safely, and a quiet marker glows on a private chart.

**Alt text:** At dusk, {player} sits at the ranch’s receiver desk, smiling, beside a paper chart with one glowing marker. A tape reel rests on a shelf, {dog} sleeps on a blanket, and the observatory stands dark on a far crest.

## Review checklist (Content Authoring, GUG-091)

- [x] **Status:** all approved 2026-12-31.
- [x] **Branch safety:** no branch claim before the decision; equal-weight endings.
- [x] **Knowledge holder:** each caption says only what the player has seen or heard by then.
- [x] **Dynamic names:** {player} and {dog}, no pronouns.
- [x] **Accessibility:** a caption with every picture, alt text describing it, still under reduced motion, keyboard and controller reachable, Journal copy.
- [x] **Persistence:** nothing stored; panels follow the saved step, decision and flags.
- [x] **Mysteries:** none confirmed.
