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
6. **Restored Position Validation (GUG-002):** Every read (Continue, backup recovery and JSON import) checks the saved position against the map. See the next section.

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
