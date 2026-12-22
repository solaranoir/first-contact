# ADR-004: Persistence, Recovery, and Schema Protection

- **Status:** Accepted
- **Date:** 2026-12-15
- **Context:** Section 9 and acceptance criteria A11–A12 require resilient local saves without silent overwrite of corrupt or newer-version saves, plus graceful handling of storage quota/security errors.

## Decision
1. **Storage Keys:**
   - Primary save: `gug.save.v1`
   - Backup save: `gug.save.backup`
   - Separate settings key: `gug.settings.v1`
2. **Envelope Format:** `{ version: 1, savedAt: ISO8601, state: GameState }`. *Amended by ADR-012 (GUG-008): version 2, with version 1 saves upgraded on read.*
3. **Write Safety:** Every save validates `GameState` with Zod before serialization. Before overwriting `gug.save.v1`, if an existing valid primary save is present, it is copied to `gug.save.backup`. All `localStorage` calls are wrapped in `try/catch`; failures return a structured warning surfaced in a non-blocking banner without crashing gameplay.
4. **Load & Recovery:**
   - Inspect primary first. If its numeric `version > 1`, report `newer_version` and refuse to overwrite unless the user explicitly confirms New Game.
   - If primary is corrupt or fails Zod validation, attempt to load `gug.save.backup`. If backup succeeds, report `recovered_from_backup` and restore valid progress.
   - If both are corrupt, report `corrupt` and present explicit Recovery / Export Raw / Start New Game choices without silently wiping storage.
   - Coordinate validation clamps out-of-bounds or non-finite spawn positions to the location's valid safe spawn point.
5. **JSON Export/Import:** Included in Pause/Settings with full Zod validation before replacing active state.

## Consequences
- Satisfies A11 and A12 deterministically and supports safe future schema migrations.
