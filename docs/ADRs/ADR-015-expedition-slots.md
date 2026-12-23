# ADR-015: Expedition Slots

- **Status:** Accepted (implemented for GUG-014; awaiting owner review in its PR)
- **Date:** 2026-12-22
- **Amends:** ADR-004 and ADR-014 (one save becomes three independent slots; each slot keeps every guarantee the single save had)
- **Context:** The game kept one save per browser. Starting a second playthrough meant replacing the first, and the title screen could only offer "Continue" or "Replace". GUG-014 asks for named expeditions, independent slots and versioned migration fixtures.

## Decision
1. **Three slots, each a complete save.** Each slot has its own primary key and rolling backup, and its own validation, migration, cross-field repair, position check, newer-version protection and concurrent-tab guard. `createSaveRepository(storage, keys)` is the single-save repository, parameterised by keys. `createSaveSlots()` (`src/persistence/saveSlots.ts`) hands out one repository per slot.
2. **Slot 1 keeps the original keys.** Slot 1 is `gug.save.v1` and `gug.save.backup`. Slots 2 and 3 are `gug.save.slot-N` and `gug.save.slot-N.backup`. An existing save therefore simply appears as slot 1: nothing is copied, moved or rewritten, and nothing can be lost in a migration step.
3. **The active slot is remembered.** `gug.save.active` holds the slot Continue, autosave and manual saves use. It is written whenever the player picks or starts a slot. A missing or unknown value means slot 1.
4. **Names live in the envelope.** The envelope gains an optional `name` (1–40 characters). It is optional and additive, so `CURRENT_SAVE_VERSION` stays 2:
   - saves without a name show "Player & Companion";
   - a build from before GUG-014 reads a named save normally, and drops the name if it writes the save;
   - writes keep the slot's current name unless they set one: New Game, Rename and Import set it, and a blank name clears it;
   - Export includes the name.
5. **Switching slots starts a fresh session base.** The ADR-014 guard compares a slot's text with what this session last read or wrote *in that slot*. Selecting another slot drops the old base, any conflict and any permission to overwrite a newer-version save. A `storage` event counts only for the active slot's key, so another tab playing a different slot is not a conflict.
6. **Title screen.**
   - **Continue** resumes the active slot.
   - **New Game** starts in the first empty slot without asking. Only when every slot is in use does it offer to replace the active slot, with confirmation.
   - An **Expeditions** list shows each slot's name, location, mission beat and save time. Its actions are Play, New Expedition (empty slots), Rename, and Delete (with confirmation).
   - The list and slot numbers appear only once a slot holds a save, so a first launch looks as before.
7. **Versioned fixtures.** `src/tests/fixtures/saves/` holds frozen save files: one per envelope version this build reads (v1, v2 unnamed, v2 named) and one newer version. A test requires a fixture for every version up to `CURRENT_SAVE_VERSION`, and loads each in every slot.

## Consequences
- A newer-version save is better protected than before. A plain New Game now goes to an empty slot instead of asking to replace it.
- Deleting a slot removes its save and backup. It is the only destructive action, and it asks first.
- Three slots are a fixed list (`SAVE_SLOT_IDS`). Adding a fourth is a one-line change with no migration.
- `localStorage` holds up to three saves plus backups, about 6 × 1–2 KB, which is far below any quota.
- Pause, export and import act on the active slot.
