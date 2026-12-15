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
1. **Pre-Write Validation:** Every save passes `GameStateSchema` (Zod) and coordinate clamping (`clampPositionToLocation`) before serialization.
2. **Rolling Backup:** Before overwriting `gug.save.v1`, an existing valid v1 primary save is copied to `gug.save.backup`.
3. **Backup Fallback:** If `gug.save.v1` is corrupt or truncated, `saveRepository.inspect()` validates and restores `gug.save.backup` and displays a non-blocking recovery banner.
4. **Newer-Version Protection:** If `version > 1` is detected, the repository refuses automatic overwrites and displays a warning on the Title Screen; overwriting requires explicit user confirmation via New Game.
5. **Storage Error Resilience:** Quota or privacy/security exceptions are caught and surfaced via a non-blocking HUD warning; players can export/import JSON snapshots from Pause & Settings.

## Future Migrations (v1 → v2+)
When incrementing `CURRENT_SAVE_VERSION`:
1. Keep `SaveEnvelopeV1Schema` alongside `SaveEnvelopeV2Schema`.
2. Add a pure `migrateV1ToV2(v1): v2` function in `src/persistence/saveRepository.ts`.
3. Record the contract change in a new ADR under `docs/ADRs/`.
4. Add unit tests verifying v1 fixture upgrade and v3 newer-schema protection.
