# Save Schema & Migration Guide

## Storage Keys
- **Primary Save:** `gug.save.v1`
- **Backup Save:** `gug.save.backup`
- **Settings (separate):** `gug.settings.v1`

## Envelope Format (Schema Version 1)
```json
{
  "version": 1,
  "savedAt": "2026-12-15T12:00:00.000Z",
  "state": {
    "schemaVersion": 1,
    "playerName": "Juno",
    "dogName": "Scout",
    "location": "ranch",
    "position": { "x": 608, "y": 544 },
    "step": "arrival",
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

## Safety & Recovery Guarantees
1. **Pre-Write Validation:** Every save passes `GameStateSchema` (Zod) and coordinate clamping (`clampPositionToLocation`) before serialization. Reads are validated more strictly (item 6).
2. **Rolling Backup:** Before overwriting `gug.save.v1`, an existing valid v1 primary save is copied to `gug.save.backup`.
3. **Backup Fallback:** If `gug.save.v1` is corrupt or truncated, `saveRepository.inspect()` validates and restores `gug.save.backup` and displays a non-blocking recovery banner.
4. **Newer-Version Protection:** If `version > 1` is detected, the repository refuses automatic overwrites and displays a warning on the Title Screen; overwriting requires explicit user confirmation via New Game.
5. **Storage Error Resilience:** Quota or privacy/security exceptions are caught and surfaced via a non-blocking HUD warning; players can export/import JSON snapshots from Pause & Settings.
6. **Cross-Field Invariants (GUG-003):** Every read reconciles quest, puzzle, inventory, badge, discovery and location fields so they agree with each other. See "Cross-Field Invariants" below.
7. **Restored Position Validation (GUG-002):** Every read (Continue, backup recovery and JSON import) checks the saved position against the map. It runs after the invariant reconciliation. See the section after that.

## Cross-Field Invariants (GUG-003)
The Zod schema checks each field on its own. `reconcileState()` in `src/domain/invariants.ts` checks that the fields agree with each other. In First Contact, almost every field follows from the mission `step`:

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

## Future Migrations (v1 → v2+)
When incrementing `CURRENT_SAVE_VERSION`:
1. Keep `SaveEnvelopeV1Schema` alongside `SaveEnvelopeV2Schema`.
2. Add a pure `migrateV1ToV2(v1): v2` function in `src/persistence/saveRepository.ts`.
3. Record the contract change in a new ADR under `docs/ADRs/`.
4. Add unit tests verifying v1 fixture upgrade and v3 newer-schema protection.
