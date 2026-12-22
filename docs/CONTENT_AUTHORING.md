# Content Authoring Guide

All game content lives under `src/content/` and is strictly validated at test and build time by `validateContentRegistry()` in [`src/content/index.ts`](../src/content/index.ts).

## Conventions
1. **Stable Kebab-Case IDs:** Every item, badge, discovery, survey post, territory, and map interactable uses a unique lowercase `kebab-case` ID (`^[a-z0-9-]+$`).
2. **Domain Alignment:**
   - Collectable `sourceId` values must match keys in `COLLECT_SOURCES` (`src/domain/worldRules.ts`).
   - Survey post IDs must match `SURVEY_POST_IDS` (`src/domain/worldRules.ts`).
   - Map bounds and the default spawn are read from the location registry (`locationGeometry(id)`, `src/domain/locations/registry.ts`); map files never restate them.
3. **Walkability Guarantee:** `validateContentRegistry()` runs the world validators (`src/world/validation.ts`): every spawn and every interaction approach anchor must be clear for the 22×20 player footprint, inside the map bounds, and anchors must be within their interaction's activation range, so no landmark or spawn point can be trapped inside an obstacle. See [World Content Authoring](world/WORLD_CONTENT_AUTHORING.md).
4. **Authored Narrative Only:** All dialogue in `src/content/dialogue.ts` is deterministic, state-driven authored copy—never runtime LLM output.

## Adding New Content
- **Items:** Add to `ITEMS` in `src/content/items.ts`.
- **Discoveries / Badges / Mission Beats:** Add to `src/content/mission.ts`.
- **Dialogue:** Add state-driven functions to `src/content/dialogue.ts`.
- **Quests (GUG-008):** Define a `QuestDefinition` and add it to `QUEST_REGISTRY` in `src/domain/quests/registry.ts`. A quest lists its stages in order, says how it starts (`{ on: 'new-game' }` or a domain event), and declares each transition as `{ from, to, on: <event type>, when? }`. Transitions must move forward, every stage must be reachable from the first, and a stage with no outgoing transition is terminal. The registry is validated at startup and by `validateContentRegistry()`. Quests react to domain events, so a new quest usually needs no reducer change; put world facts (items, flags) in game state and read them in `when`. See [ADR-012](ADRs/ADR-012-quest-engine-and-save-v2.md).
- **Locations (GUG-009):** Add a `LocationDefinition` to `LOCATION_REGISTRY` in `src/domain/locations/registry.ts`: a kebab-case ID, a display name, its size in tiles and arrival spawn, and an access rule (`always`, `quest-stage` with a locked reason, or `flag` on a boolean state field). Then add its map file in `src/content/maps/` (same ID and name, bounds and default spawn from `locationGeometry(id)`, and an optional `camera` profile) and list it in `WORLD_MAP_LIST`. `validateContentRegistry()` reports a location without a map, a map without a location, mismatched names, bounds or spawns, and access rules naming unknown quests or stages. See [ADR-013](ADRs/ADR-013-location-registry.md).
- **Maps & Interactables:** Edit the map files in `src/content/maps/` (world objects with separate visuals, colliders, depth and interactions), then run `npm run test` to confirm `validateContentRegistry()` reports zero errors. To replace artwork without changing gameplay, follow [Art Asset Integration](world/ART_ASSET_INTEGRATION.md).

## Narrative continuity review (GUG-091)
All narrative content must conform to the approved [Lore Bible](./narrative/LORE-BIBLE.md) and its machine-readable [canon register](./narrative/canon-register.json). `src/tests/canonRegister.test.ts` fails if the register and the runtime registry drift apart. `src/tests/branchContinuity.test.ts` guards branch parity, spoiler timing and dynamic names.

Before merging any new dialogue, discovery, journal entry, item text or quest, answer each question in the PR:

- [ ] **Status:** Is every claim established, approved, approved candidate, proposed or an open mystery? Proposed material isn't promoted to canon by being implemented.
- [ ] **Branch safety:** Is it correct for both `reconnect` and `isolate`? Is it gated on state predicates (`decision`, `upgradeInstalled`, `recordingDecoded`) rather than guessed mission order? It makes no branch-specific claim before the decision, and doesn't describe the upgrade before it's installed.
- [ ] **Knowledge holder:** Does the speaking character plausibly know this?
- [ ] **Dates and geography:** Does it match the chronology (2287 setting, 2244 Redshift Incident, c. 2277 indicator outage)? It doesn't infer distances or travel times from chart coordinates.
- [ ] **Dynamic names:** Does it use `playerName` and `dogName` rather than "Juno" or "Scout"? It doesn't fix the player's surname, age, ancestry or pronouns.
- [ ] **Accessibility:** Does essential information have a text equivalent? It isn't conveyed only by colour or audio, and doesn't depend on precise pointer input.
- [ ] **Persistence:** Does it change persisted IDs, prerequisites or saves? If so, attach an approved migration.
- [ ] **Mysteries:** Does it confirm or resolve M-01–M-06? If so, attach the coordinator's approval. Keep hypotheses attributed to characters.

New dates, named characters, geography, technology rules and mystery resolutions need coordinator approval. Record the change, rationale, affected IDs, save impact, test evidence and approver in the canon register.
