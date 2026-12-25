# Radio correspondence (GUG-092): APPROVED

**Status: approved by the owner on 2026-12-24 (PR #165).** Mara Venn, Inez Vale and Kit Rook were approved candidates (Lore Bible, 2026-12-15); the owner has now approved them for implementation in this scope: their names, broad roles and the letters below. Each letter is an `approved` record in [canon-register.json](./canon-register.json) (`correspondence`). Their biographies, appearances and pronouns remain pending (`npc-biographies-and-visuals`).

## Rules the letters follow

- **Approved roles only:** Mara repairs relays and shares repair knowledge; Inez archives seeds and worries about contamination; Kit carries mail on independent routes. No ages, appearances, families, histories or pronouns.
- **How they arrive:** as text packets on the ranch receiver. Kit's courier routes are the stated link; no network physics is implied (M-06 stays open).
- **No mysteries confirmed:** nothing about the reply's source, the crew or why the indicators went dark (M-01 to M-06).
- **Branch safety:** no branch claim before the decision. Mara's after-decision letter has a Reconnect and an Isolate version of equal length and warmth; neither calls the other choice wrong. The pre-amp is mentioned only once it is installed.
- **Gating:** each letter waits for both a mission step and a saved fact (`radioIdentified`, `relaySolved`, `upgradeInstalled`), plus the decision for branch letters. No save changes: what has arrived follows the existing save.
- **Names:** the profile's names are used (`{player}`, `{dog}`), never "Juno" or "Scout".
- **Established facts only:** "dark for ten years" and "43 years" are established; the Copper indicator lighting is the Reconnect branch fact.

## The letters

| Id | From | Arrives | Branch | Spoiler |
|---|---|---|---|---|
| `kit-first-packet` | Kit Rook | step ≥ `prepare` and `radioIdentified` | both | none |
| `inez-greenhouse-care` | Inez Vale | step ≥ `depart` and `radioIdentified` | both | none |
| `mara-relay-notes` | Mara Venn | step ≥ `decode` and `relaySolved` | both | mid-mission |
| `mara-after-reconnect` | Mara Venn | step ≥ `return` and `relaySolved` | reconnect | post-decision |
| `mara-after-isolate` | Mara Venn | step ≥ `return` and `relaySolved` | isolate | post-decision |
| `kit-pre-amp` | Kit Rook | step ≥ `complete` and `upgradeInstalled` | both | post-mission |
| `inez-beans` | Inez Vale | step ≥ `complete` and `upgradeInstalled` | both | post-mission |

### `kit-first-packet`: Courier packet

> Your receiver answered my ping. First time this set has talked back in a long while.
>
> I carry mail on my own routes, no relay schedule, so I’ll drop packets through your radio when I pass the Standing Wave lanes. Bag’s light this trip: a seed catalogue, two repair notes and a recipe nobody asked for.
>
> — Kit Rook

### `inez-greenhouse-care`: Seed archive notice

> Kit tells me the ranch greenhouse is growing again. Good. I keep a seed library on the Verdant side, and I worry about every tray I can’t see.
>
> If you’re heading into the Badlands, brush the red dust off your boots, and off {dog}, before you go back among the seedlings. I don’t know what canyon dust does to young plants, and I’d rather we never find out.
>
> — Inez Vale

### `mara-relay-notes`: For the shared manual

> Kit passed along that a Redshift relay rack is ticking again. One channel open, one noisy, one healthy: that’s the old pattern, and most people pick the loud one.
>
> If you write down what you did, I’ll copy it into the yard’s repair manual so the next technician doesn’t start from nothing. Credit to {player}, unless you’d rather not.
>
> — Mara Venn

### `mara-after-reconnect`: An indicator came back (reconnect)

> The yard board lit an indicator this morning that has been dark for ten years. Somebody linked Redshift to the backbone, and I’d bet my good pliers it was you.
>
> Busy days ahead: every relay that wakes up needs checking before anyone leans on it. Send me what you learn and I’ll send you ours.
>
> — Mara Venn

### `mara-after-isolate`: A careful call (isolate)

> Kit says Redshift stays off the public grid for now. That’s a fair call: a station nobody has listened to properly in 43 years deserves a careful ear first.
>
> When you want a second pair of hands on the relay notes, I’ll keep them in the yard’s private binder until you say otherwise.
>
> — Mara Venn

### `kit-pre-amp`: Courier packet

> Saw the new pre-amp on your mast from the landing lights. Means your set hears further than my routes go.
>
> Fair trade, then: you listen, I carry. If anything comes in for the Drift, hold it for me.
>
> — Kit Rook

### `inez-beans`: Seed archive notice

> A packet of drought-hardy beans is on its way with Kit, for the ranch greenhouse. Plant them away from anything that came back from the canyon, label the tray, and tell me what grows.
>
> That’s all an archive is, really: people writing down what happened.
>
> — Inez Vale

## Review checklist (Content Authoring, GUG-091)

- [x] **Status:** every letter and the three call tones were approved by the owner on 2026-12-24; biographies stay pending.
- [x] **Branch safety:** see above; tested in `src/tests/correspondence.test.tsx`.
- [x] **Knowledge holder:** Mara hears of the relay and the decision through Kit, or the Copper yard's indicator board (Reconnect). Inez hears of the greenhouse through Kit. Kit sees the mast from the landing lights.
- [x] **Dates and geography:** only established intervals; no distances or travel times.
- [x] **Dynamic names:** `{player}` and `{dog}`.
- [x] **Accessibility:** letters are text, read in Journal → Letters. A call tone always comes with a text notice naming the writer. Nothing in the letters is needed to finish the mission.
- [x] **Persistence:** no save or ID changes; new stable letter ids.
- [x] **Mysteries:** none confirmed or resolved.
