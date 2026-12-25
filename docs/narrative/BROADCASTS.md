# Fictional broadcasts (GUG-077): APPROVED

**Status: approved by the owner, 2026-12-24.** Each broadcast is an `approved` record in [canon-register.json](./canon-register.json) (`broadcasts`). Changing any wording needs a new review.

## Rules the broadcasts follow

- **No voices** (AUDIO-STYLE-GUIDE §4): a broadcast is text on the station's teletype line, so its transcript is the text itself.
- **Stations stay modest and local:** Porch Light carries homestead notices, Weather Sonde automatic reports and Long Night unattributed transmissions. No new named characters or institutions; Kit Rook (approved in GUG-092) is mentioned once, with no pronoun.
- **No mysteries confirmed (M-01 to M-06):** Long Night's source stays unnamed, and the archived test card is dated only to the Connected Frontier era (approved chronology).
- **Branch safety:** nothing branch-specific before the decision. After it, Long Night carries one line per ending, of equal length. Reconnect lists the three indicators answering (an established branch fact); Isolate carries a quiet request for careful notes, consistent with the private-research marker. Neither is the "good" ending.
- **Finding them:** play the station at the ranch for a few seconds of game time while a broadcast is on air. Volume doesn't matter (narrative gates never depend on audio perception). Heard broadcasts are kept per expedition slot beside the save, not in it, and cleared by a new game or a deleted slot.

## The broadcasts

| Id | Station | Kind | On air when | Branch | Spoiler |
|---|---|---|---|---|---|
| `sonde-dust-advisory` | Weather Sonde | announcement | step ≥ `arrival` | both | none |
| `porch-repair-exchange` | Porch Light | announcement | step ≥ `arrival` | both | none |
| `porch-courier-route` | Porch Light | announcement | step ≥ `prepare` and `radioIdentified` | both | none |
| `sonde-badlands-gusts` | Weather Sonde | announcement | step ≥ `power` and `cableFound` | both | mid-mission |
| `nightsky-archive-test` | Long Night | transmission | step ≥ `decode` and `relaySolved` | both | mid-mission |
| `nightsky-after-reconnect` | Long Night | transmission | step ≥ `return` and `relaySolved` | reconnect | post-decision |
| `nightsky-after-isolate` | Long Night | transmission | step ≥ `return` and `relaySolved` | isolate | post-decision |

### `sonde-dust-advisory`: Dust advisory, Standing Wave lanes

```text
WEATHER SONDE · AUTOMATIC REPORT
Standing Wave lanes: wind rising after noon, gusts strong. Visibility falling in blowing dust.
Advice: close greenhouse vents, tie down loose sheeting, keep animals in.
```

### `porch-repair-exchange`: Repair exchange notice

```text
PORCH LIGHT · HOMESTEAD NOTICES
Repair exchange this week: bring what’s broken, take what’s mended. Spare fuses wanted; seed trays offered.
Leave a note on the board if you can lend a hand with a pump or a roof.
```

### `porch-courier-route`: Courier route posted

```text
PORCH LIGHT · HOMESTEAD NOTICES
Kit Rook’s courier route passes the Standing Wave lanes again. Packets for the Drift can wait at any working radio.
Label them clearly. Kit does not open other people’s mail and would like everyone else to return the favour.
```

### `sonde-badlands-gusts`: Gust bulletin, Redshift Badlands

```text
WEATHER SONDE · AUTOMATIC REPORT
Redshift Badlands: canyon gusts funnelling through the northeast cleft. Loose scree on the service path.
Advice: secure cable reels and watch your footing near the cut.
```

### `nightsky-archive-test`: An archived test card

```text
LONG NIGHT · TEXT LINE
Between tracks, the text line replays an old test card from the years of the Connected Frontier:
“Weather and correspondence net. Station test. Relays report in order. Thank you for keeping the line.”
No date is given, and no one says who is replaying it.
```

### `nightsky-after-reconnect`: Three indicators answering (reconnect)

```text
LONG NIGHT · TEXT LINE
A new line appears between tracks: indicators answering for Copper Meridian, Dry Creek and Solitude.
Then the usual sign-off, and the music carries on.
```

### `nightsky-after-isolate`: A quiet request (isolate)

```text
LONG NIGHT · TEXT LINE
A new line appears between tracks: keep notes of anything unusual near 7.1 MHz, and share them with people you trust.
Then the usual sign-off, and the music carries on.
```

## Review checklist (Content Authoring, GUG-091)

- [x] **Status:** all approved 2026-12-24.
- [x] **Branch safety:** no branch claim before the decision; equal-weight endings; gated on step plus a saved flag and the decision.
- [x] **Knowledge holder:** stations broadcast what a local notice board, an automatic sonde or an archive could carry.
- [x] **Dates and geography:** only the Connected Frontier era, no dates or distances.
- [x] **Dynamic names:** no player or companion names are needed.
- [x] **Accessibility:** text only; discovery doesn't need sound; transcripts in Journal → Broadcasts; a notice names each one heard.
- [x] **Persistence:** the save format is unchanged (a per-slot log sits beside it).
- [x] **Mysteries:** none confirmed.
