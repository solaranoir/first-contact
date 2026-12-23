# Save Schema & Migration Guide

## Storage Keys
Since GUG-014 there are three independent expedition slots (ADR-015). Each has a primary save and a rolling backup:

| Slot | Primary | Backup |
|---|---|---|
| 1 | `gug.save.v1` | `gug.save.backup` |
| 2 | `gug.save.slot-2` | `gug.save.slot-2.backup` |
| 3 | `gug.save.slot-3` | `gug.save.slot-3.backup` |

- **Active slot:** `gug.save.active` (`slot-1`, `slot-2` or `slot-3`; missing or unknown means slot 1).
- **Settings (separate):** `gug.settings.v1`.

Slot 1 uses the original single-save keys, so a save from before GUG-014 is slot 1 with nothing moved. Everything below applies to each slot on its own.

## Envelope Format (Schema Version 2, since GUG-008)
```json
{
  "version": 2,
  "savedAt": "2026-12-21T12:00:00.000Z",
  "name": "Mesa Run",
  "state": {
    "schemaVersion": 2,
    "playerName": "Juno",
    "dogName": "Scout",
    "location": "ranch",
    "position": { "x": 608, "y": 544 },
    "quests": { "last-broadcast": { "stage": "arrival" } },
    "inventory": {},
    "collectedSources": [],
    "surveyPosts": [],
    "radioIdentified": false,
    "cableFound": false,
    "power": { "fuseInstalled": false, "cableInstalled": false, "switchClosed": false },
    "relaySolved": false,
    "recordingDecoded": false,
    "decision": null,
    "upgradeInstalled": false,
    "badges": [],
    "discoveries": [],
    "pennant": "rust",
    "appearance": { "outfit": "rust", "hatBadge": "star" }
  }
}
```

`name` (GUG-014) is the expedition's name, 1–40 characters, and is optional. It was added without a version change:
- saves without it show "Player & Companion";
- builds from before GUG-014 read a named save normally, and drop the name if they write it;
- writes keep the slot's name unless New Game, Rename or Import sets it.

`quests` holds each started quest's stage, keyed by quest ID. First Contact is `last-broadcast`, and its stages are the twelve v1.0 mission steps. The mission step that the HUD, journal and objectives show is read from it with `missionStep(state)`.

**Version 1 (v1.0 to GUG-007)** was identical except for `"version": 1`, `"schemaVersion": 1` and a single `"step": "<mission step>"` in place of `quests`.

## Migration v1 → v2 (GUG-008)
- **Automatic on every read.** Continue, backup recovery and JSON import accept a version 1 envelope, convert it with the pure `migrateV1State()` in `src/domain/migrations.ts` (`step` becomes `quests["last-broadcast"].stage`; nothing else changes), then run the usual cross-field and position checks on the result.
- **Silent.** An upgrade is not a repair, so the player sees no notice. The load result carries `migratedFrom: 1`.
- **Persisted on Continue.** Continue writes the upgraded state as version 2 straight away. The rolling backup keeps the original version 1 save until the next write replaces it.
- **One-way.** A v1.0 build sees a version 2 save as a newer version: it shows the "Newer Save Protected" notice and does not change it.
- **Storage keys are unchanged.** `gug.save.v1` is a key name, not a schema version, so every build finds the same slot.

### Location IDs (GUG-009)
`location` is validated against the location registry (`src/domain/locations/registry.ts`) rather than a fixed enum. The stored value is the same string, so no version change or migration is needed. A save naming an unregistered location is rejected as invalid, exactly as an unknown enum value was. Removing or renaming a registered location would need a migration.

## Safety & Recovery Guarantees
1. **Pre-Write Validation:** Every save passes `GameStateSchema` (Zod) and coordinate clamping (`clampPositionToLocation`) before serialization. Reads are validated more strictly (item 6).
2. **Rolling Backup:** Before overwriting `gug.save.v1`, an existing valid primary save (current version, or an older one this build can upgrade) is copied to `gug.save.backup`.
3. **Backup Fallback:** If `gug.save.v1` is corrupt or truncated, `saveRepository.inspect()` validates and restores `gug.save.backup` and displays a non-blocking recovery banner.
4. **Newer-Version Protection:** If a `version` above the build's own (2 since GUG-008) is detected, the repository refuses automatic overwrites and displays a warning on the Title Screen; overwriting requires explicit user confirmation via New Game.
5. **Storage Error Resilience:** Quota or privacy/security exceptions are caught and surfaced via a non-blocking HUD warning; players can export/import JSON snapshots from Pause & Settings.
6. **Cross-Field Invariants (GUG-003):** Every read reconciles quest, puzzle, inventory, badge, discovery and location fields so they agree with each other. See "Cross-Field Invariants" below.
7. **Restored Position Validation (GUG-002):** Every read (Continue, backup recovery and JSON import) checks the saved position against the map. It runs after the invariant reconciliation. See the section after that.

## Cross-Field Invariants (GUG-003)
The Zod schema checks each field on its own. `reconcileState()` in `src/domain/invariants.ts` checks that the fields agree with each other. In First Contact, almost every field follows from the mission step (First Contact's stage in `quests`):

| Field | Rule |
|---|---|
| `radioIdentified` | true from `prepare` |
| `collectedSources` | known IDs only, each from its minimum step; both ranch locker sources from `depart`; the salvage crate whenever the cable is installed |
| `surveyPosts` | known IDs, no duplicates; empty before `survey`; a partial set during `survey`; all three from `companion` |
| `cableFound` | true from `power` |
| `power` | all false before `power`; switch open during `power`; all true from `relay` |
| `relaySolved` / `recordingDecoded` | true from `decode` / `decide` |
| `decision` | null before `return`; required from `return` |
| `upgradeInstalled` | true only at `complete` |
| `inventory` | rebuilt: repair kit if collected; spare fuse if collected and not installed; replacement cable if collected and not installed; recording once the relay is solved; receiver upgrade once installed; nothing else |
| `badges` / `discoveries` | exactly the milestone records for the step (and the ending that matches `decision`) |
| `location` | the ranch before `survey`; the observatory only from `power` |

`playerName`, `dogName`, `appearance`, `pennant` and `position` are left to the player and to GUG-002.

**Repair policy (migrate, don't reject).** A save that passes the schema is always repaired and loaded, never rejected:

1. **The step is the spine.** The HUD shows the step, so it is kept wherever possible.
2. **A stalled advance is completed.** If the evidence for the next milestone is already there (for example, all three survey posts sampled while the step still says `survey`), the step moves forward exactly as the reducer would have, repeating while the evidence continues.
3. **A choice is never invented.** If the step is `return` or later but there is no ending decision, the save rolls back to `decide` and the player chooses again.
4. **Everything else follows the step.** Flags behind the step are filled in, flags ahead of it are cleared, and derived fields are rebuilt. If the location changes, the player is placed at that map's default spawn.
5. **The quest log holds only known quests (GUG-008).** Entries for quests the game does not define, or at a stage their quest does not have, are dropped. A missing or unknown First Contact stage is rebuilt from the evidence, starting at `arrival` and advancing by rule 2.

For every state the reducer can produce, the reconciliation changes nothing. Tests check the full story, both endings and 2,000 randomised play sessions that reach every step. Saves that fail the schema are still rejected as before, and the backup save is used if it is valid.

**Player feedback.** The load result carries `stateRepair` with the list of corrected fields and a message: *"Some of your saved progress didn't fit together, so it was repaired. Your mission continues from: {step title}."* It is shown the same way as the position notice (a banner on Continue, appended text on import). If both apply, both messages are shown, and Continue then saves the repaired state.

## Restored Position Validation (GUG-002)
`restorePosition()` in `src/persistence/saveRepository.ts` calls the pure `validateRestoredPosition()` in `src/world/restore.ts`. A position is valid when all of these hold:

- both coordinates are finite;
- the player footprint (`PLAYER_FOOTPRINT`, 22×20, centred) stays inside the map bounds;
- the footprint overlaps no collider in the geometry for the **saved state**, so a doorway that the save has already opened counts as open.

Validation uses the rounded whole-pixel position, because that is the point the game uses. A valid position is kept exactly. An invalid one is **replaced, not clamped or nudged**: a clamped point can land inside a wall or a sealed pocket.

**Safe spawn order.** The map's `recovery` spawns are tried first, nearest the saved position first. Then the `default` spawn, then any other spawn. Each candidate must be clear in the live geometry. No shipped map has a `recovery` spawn yet, so today every recovery goes to the map's `default` spawn. Location, story progress, inventory and every other field are unchanged.

**Player feedback.** The load result carries a `positionRecovery` record with the issue (`non-finite`, `outside-bounds` or `blocked`), the overlapped collider IDs, the original and restored positions, and a message. On Continue, the message is shown as a warning banner; if the backup was also used, both notices are shown together. On import, it is appended to the import confirmation. Continue then saves the corrected position immediately, so the notice does not repeat.

**What is not changed.** Reading never rewrites storage on its own. The write path still clamps with `clampPositionToLocation` as before. For every valid restored position on the shipped maps, that clamp is a no-op, and a test checks this.

## Session Exit and Multiple Tabs (GUG-012)
See ADR-014. The storage format is unchanged.

- **Write guard.** Each session remembers the exact primary-slot text it loaded or last wrote. Autosave and manual save write only if the slot still holds that text (`save(state, { expectedPrimary })`). Otherwise the write is refused with `conflict: true`, and the slot and backup are not touched.
- **Detection.** A refused write, a `storage` event for the active slot's primary key from another tab, or returning to a tab whose slot has changed all put the session into a conflict: autosave pauses and the "Saved in another tab" panel opens.
- **Choices.** *Load Newer Save* continues from the slot (the world is unmounted first). *Keep This Tab's Progress* overwrites it. *Decide later* keeps playing unsaved; Pause shows "Autosave paused" with a button to choose. New Game and Import also overwrite and clear the conflict.
- **Session exit.** Hiding the tab or closing the page checkpoints the player's position at once, unless the slot has already changed.

**Manual check.** Start a game, then open the game in a second tab and Continue. Walk in the first tab and press Esc. The second tab shows "Saved in another tab". Choose *Keep This Tab's Progress*, and the first tab now shows the panel. Choose *Load Newer Save* there, and the player appears where the second tab left them.

## Versioned Fixtures (GUG-014)
`src/tests/fixtures/saves/` holds frozen save files: `v1-survey.json`, `v2-power.json`, `v2-named-arrival.json` and `v3-future.json`. `saveSlots.test.ts` requires a fixture for every version up to `CURRENT_SAVE_VERSION` plus one newer, and loads each in every slot:
- v1 upgrades silently to the same stage;
- v2 loads as-is, with or without a name;
- the newer version is protected.

Fixtures are never edited. A new save version adds a new fixture.

## Future Migrations (v2 → v3+)
When incrementing `CURRENT_SAVE_VERSION`:
1. Keep each older envelope schema (`SaveEnvelopeV1Schema` and the current one) and add the new one.
2. Add a pure `migrateV2State(v2): v3` in `src/domain/migrations.ts`, and chain it after `migrateV1State` so every older save reaches the current shape.
3. Record the contract change in a new ADR under `docs/ADRs/`.
4. Add unit tests for upgrading each older version and for protecting the next version up.
5. Add a frozen fixture for the new version to `src/tests/fixtures/saves/`. The fixture test fails until you do.
