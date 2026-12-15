# Content Authoring Guide

All game content lives under `src/content/` and is strictly validated at test and build time by `validateContentRegistry()` in [`src/content/index.ts`](../src/content/index.ts).

## Conventions
1. **Stable Kebab-Case IDs:** Every item, badge, discovery, survey post, territory, and map interactable uses a unique lowercase `kebab-case` ID (`^[a-z0-9-]+$`).
2. **Domain Alignment:**
   - Collectable `sourceId` values must match keys in `COLLECT_SOURCES` (`src/domain/worldRules.ts`).
   - Survey post IDs must match `SURVEY_POST_IDS` (`src/domain/worldRules.ts`).
   - Map bounds and the default spawn are read from `LOCATION_GEOMETRY` (`src/domain/worldRules.ts`); map files never restate them.
3. **Walkability Guarantee:** `validateContentRegistry()` runs the world validators (`src/world/validation.ts`): every spawn and every interaction approach anchor must be clear for the 22×20 player footprint, inside the map bounds, and anchors must be within their interaction's activation range, so no landmark or spawn point can be trapped inside an obstacle. See [World Content Authoring](world/WORLD_CONTENT_AUTHORING.md).
4. **Authored Narrative Only:** All dialogue in `src/content/dialogue.ts` is deterministic, state-driven authored copy—never runtime LLM output.

## Adding New Content
- **Items:** Add to `ITEMS` in `src/content/items.ts`.
- **Discoveries / Badges / Mission Beats:** Add to `src/content/mission.ts`.
- **Dialogue:** Add state-driven functions to `src/content/dialogue.ts`.
- **Maps & Interactables:** Edit the map files in `src/content/maps/` (world objects with separate visuals, colliders, depth and interactions), then run `npm run test` to confirm `validateContentRegistry()` reports zero errors. To replace artwork without changing gameplay, follow [Art Asset Integration](world/ART_ASSET_INTEGRATION.md).
