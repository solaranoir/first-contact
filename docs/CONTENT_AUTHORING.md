# Content Authoring Guide

All game content lives under `src/content/` and is strictly validated at test and build time by `validateContentRegistry()` in [`src/content/index.ts`](../src/content/index.ts).

## Conventions
1. **Stable Kebab-Case IDs:** Every item, badge, discovery, survey post, territory, and map interactable uses a unique lowercase `kebab-case` ID (`^[a-z0-9-]+$`).
2. **Domain Alignment:**
   - Collectable `sourceId` values must match keys in `COLLECT_SOURCES` (`src/domain/worldRules.ts`).
   - Survey post IDs must match `SURVEY_POST_IDS` (`src/domain/worldRules.ts`).
   - Map `cols`, `rows`, and `spawn` must match `LOCATION_GEOMETRY` (`src/domain/worldRules.ts`).
3. **Walkability Guarantee:** `validateContentRegistry()` checks every map's `spawn` and every interactable's `(approachX, approachY)` against all solid `colliders` so no landmark or spawn point can ever be trapped inside an obstacle.
4. **Authored Narrative Only:** All dialogue in `src/content/dialogue.ts` is deterministic, state-driven authored copy—never runtime LLM output.

## Adding New Content
- **Items:** Add to `ITEMS` in `src/content/items.ts`.
- **Discoveries / Badges / Mission Beats:** Add to `src/content/mission.ts`.
- **Dialogue:** Add state-driven functions to `src/content/dialogue.ts`.
- **Maps & Interactables:** Edit `MAPS` in `src/content/maps.ts`, then run `npm run test` to confirm `validateContentRegistry()` reports zero errors.
