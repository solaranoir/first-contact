# ADR-001: Architecture and State Boundary

- **Status:** Accepted
- **Date:** 2026-12-15
- **Context:** Giddy Up Galaxy: First Contact is a browser-first top-down 2D exploration, radio mystery, and frontier engineering game built with React, TypeScript, Vite, and Phaser 3.

## Decision
1. **Single Canonical Store:** `src/domain/store.ts` exposes a single external store (`getSnapshot`, `subscribe`, `dispatch`, `hydrate`, `reset`) consumed by React via `useSyncExternalStore` and by the Phaser scene adapter via `subscribe`.
2. **Strict Layer Purity:** `src/domain/` contains only pure TypeScript and Zod schemas. It must never import `react`, `phaser`, or browser globals (`window`, `localStorage`, `document`). ESLint enforces this boundary via `no-restricted-imports`.
3. **Transient vs. Canonical State:**
   - **Domain** owns mission step, inventory, puzzle completion, discoveries, badges, decision branch, location, and checkpointed player position.
   - **Phaser** owns frame-by-frame player/dog coordinates, collision resolution, camera clamping, proximity target selection, and tile/sprite rendering. It dispatches `CHECKPOINT_POSITION` on travel, interaction, pause, and throttled safe intervals.
   - **React** owns HUD, modal panels, puzzles, dialogue, accessibility list, focus restoration, and settings.
4. **Effect Ordering:** Persistence autosave, audio feedback, and Phaser scene transitions execute only after a command succeeds and commits a new immutable state snapshot.
5. **Pause Semantics:** Opening a modal or pause menu freezes Phaser movement input while keeping HTML UI fully interactive and keyboard-navigable.

## Consequences
- Every game rule and mission invariant is unit-testable in Node/Vitest without spinning up Phaser or DOM.
- Scene teardown deterministically removes store subscriptions and keyboard listeners, preventing listener leaks across repeated scene transitions (A16).
