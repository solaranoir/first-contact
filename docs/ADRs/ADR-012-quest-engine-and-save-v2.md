# ADR-012: Data-Driven Quest Engine and Save Version 2

- **Status:** Accepted (owner approved the plan for GUG-008 on 2026-12-21)
- **Date:** 2026-12-21
- **Amends:** ADR-002 (the normative `step` field) and ADR-004 (envelope version)
- **Context:** First Contact's progress was one `step` field, advanced inside the reducer in eleven places and read across the UI. Concurrent quests (GUG-008), side quests (GUG-030) and later expansions need several quests with independent progress, and definitions that can be checked rather than reducer code.

## Decision
1. **Quests are data.** A `QuestDefinition` (`src/domain/quests/types.ts`) lists its stages in order, how it starts (with every new game, or on a domain event), and transitions `{ from, to, on: <domain event type>, when? }`. `when` is a pure predicate over the post-command state and the event.
2. **One generic engine** (`src/domain/quests/engine.ts`). After each command, `reduceGameState` passes the command's events, in order, to `applyQuestEvents`. Each event can start the quests waiting for it and move each active quest along at most one declared transition. The engine emits `QUEST_STARTED` and `QUEST_ADVANCED` after the command's own events. The reducer itself no longer writes quest progress.
3. **Validated definitions.** `validateQuestRegistry` rejects duplicate IDs or stages, transitions that name unknown stages or do not move forward, ambiguous unguarded transitions, and unreachable stages. The registry throws at module load if invalid, and `validateContentRegistry()` reports the same errors.
4. **Per-quest progress.** `GameState.quests` maps quest ID to `{ stage }`. Quests not yet started are absent.
5. **First Contact migrated unchanged.** `FIRST_CONTACT_QUEST` (`last-broadcast`) has the twelve v1.0 steps as its stages, and each transition is the event that used to advance the step. `missionStep(state)` reads it for the HUD, journal, objectives, gates and save repair.
6. **World facts stay in game state.** Puzzle and story flags (`radioIdentified`, `power`, `relaySolved`, `decision`, ...) remain top-level fields: the map, panels and save repair read them directly. Quests read them in `when`; they do not own them.
7. **Save version 2.** The envelope and `schemaVersion` move to 2, with `quests` in place of `step`. Version 1 saves are upgraded on every read by `migrateV1State`, then reconciled (GUG-003) and position-checked (GUG-002) as before. Continue persists the upgrade. Storage keys are unchanged.

## Consequences
- New quests are added by definition, usually without reducer changes. A test-only second quest proves concurrent, independent progress through the real reducer.
- First Contact advances exactly as before: a test compares every step of both endings against the v1.0 sequence, and the GUG-003 invariant suites pass unchanged in substance.
- One-way format change: a v1.0 build treats a version 2 save as newer and leaves it untouched (ADR-004 protection).
- Predicates in `when` make definitions TypeScript rather than JSON. If quests later need to come from external files, add a small declarative condition vocabulary that compiles to these predicates.
- `QUEST_ADVANCED` events trigger an autosave like any other event (no extra writes: they always accompany a command event).
