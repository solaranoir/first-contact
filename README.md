# Giddy Up Galaxy — First Contact

> *Ride far. Stay curious. Keep the signal alive.*

A single-player, exploration-first space-western browser adventure combining narrative discovery, simulated shortwave radio mysteries, frontier engineering puzzles, and cozy homesteading.

---

## Quick Start

Requires **Node.js 22 LTS** (recorded in [`.nvmrc`](./.nvmrc)).

```bash
npm ci
npm run dev
```

### Scripts
| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite local development server (`http://localhost:5173`) |
| `npm run build` | Type-check and create static production bundle (`dist/`, relative `./` asset base) |
| `npm run preview` | Preview built static bundle locally (`http://localhost:4173`) |
| `npm run lint` | Run ESLint including strict `src/domain/` layer-isolation rules |
| `npm run typecheck` | Run strict TypeScript checks (`tsc --noEmit`) |
| `npm run test` | Run Vitest unit & integration test suite |
| `npm run test:coverage` | Run Vitest suite with V8 coverage report |
| `npm run test:e2e` | Run Playwright browser acceptance tests against the built static bundle |

---

## Implemented in *First Contact* (v1.0) vs. Future Plans

### Implemented Now
- **Three bounded 2D top-down maps (32px logical tiles):** *Standing Wave Ranch* (`40×30`), *Redshift Badlands* (`48×32`), and *Redshift Observatory* (`30×24`).
- **Companion AI:** Brown-and-white Brittany spaniel (default **Scout**, renameable) that follows the player's own footsteps around obstacles, falls back to a planned route, recovers beside her (never inside scenery or across a wall) when stuck or separated, and never blocks the player.
- **Canonical Mission (`last-broadcast`):** Complete 11-beat story arc with authored dialogue, **The Ether** simulated 7.100–7.125 MHz receiver, 3-post canyon survey triangulation, buried-conduit companion clue, Observatory power circuit repair, 3-channel relay diagnostics, 3-fragment recording decoder, and two valid persistent ending branches (**Reconnect Station** vs. **Isolate Station**).
- **Homestead & Progression:** Wideband receiver upgrade changing the ranch antenna sprite, optional antenna pennant color (`rust` / `sage` / `gold`), *Signal Wrangler* and *Frontier Engineer* SVG mission patches, tabbed Field Journal with optional hints, and postgame free exploration.
- **Resilient Local Persistence:** Versioned `localStorage` envelopes (`gug.save.v1` + `gug.save.backup`), Zod runtime validation, automatic backup recovery, newer-schema protection, multi-tab overwrite protection and save-on-exit (GUG-012), nonblocking storage error warnings, and JSON save export/import.
- **Cosmic Frontier Modernism & Accessibility:** Original SVG art & procedural pixel sprites, locally bundled SIL OFL fonts (`@fontsource/arvo`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`), zero external network calls, original Web Audio synth & analog SFX (no autoplay), WCAG 2.2 AA HTML UI, keyboard-accessible Area Landmarks directory (`L`), remappable keys, reduced motion, and responsive desktop (`1280×720`) + mobile (`360×800`) touch layouts.

### Future Universe Plans (Out of Scope for First Contact)
- Playable territories *Copper Meridian*, *Verdant Reach*, *The Drift*, and *The Silent Expanse* (present on the Wayfarer chart as teasers only).
- Expanded professions/skill trees, additional missions (*Ghost Frequencies*, *Homestead*, *Departure Lounge*, *Beyond the Meridian*), richer RF propagation simulation, and any standalone Godot port.

---

## Controls
- **Move:** `WASD` or Arrow keys (remappable in Settings), click-to-move on canvas, or on-screen touch D-pad.
- **Interact:** `E` (remappable) or click the HUD Interact button.
- **Accessible Landmark List:** `L` (opens textual scene description and direct landmark actions).
- **Menus:** `J` Journal · `M` Wayfarer Navigation Map · `I` Field Pack · `Esc` Pause / Back.

---

## Architecture & Documentation
- **Pure Domain Layer (`src/domain/`):** Normative Zod schemas, deterministic reducer, puzzle evaluators, and canonical store (`useSyncExternalStore`). Zero imports of React, Phaser, or browser APIs (enforced by ESLint).
- **Gameplay Layer (`src/game/`):** Phaser 3 `FrontierScene`, AABB sliding collision, 48px nearest-target interaction selector with stable ID tie-break, Scout companion follow logic, and procedural Cosmic Frontier sprites.
- **Content Registry (`src/content/`):** Authored maps, items, mission beats, dialogue, and `validateContentRegistry()`.
- **Persistence (`src/persistence/`):** Primary/backup save repository and settings storage.
- **Audio (`src/audio/`):** Original Web Audio API cosmic Americana ambient pad & analog SFX.

### Project Docs
- [Game Design Summary & Walkthrough for Both Endings](./docs/GAME_DESIGN.md)
- [Architecture Decision Records (ADRs 001–006)](./docs/ADRs/ADR-001-architecture-and-state-boundary.md)
- [Content Authoring Guide](./docs/CONTENT_AUTHORING.md)
- [World Content Authoring](./docs/world/WORLD_CONTENT_AUTHORING.md) · [Art Asset Integration](./docs/world/ART_ASSET_INTEGRATION.md) · [GUG-001 Geometry Contract](./docs/world/GUG-001-INTEGRATION.md) · [Navigation (GUG-001)](./docs/world/NAVIGATION.md) · [Browser Support](./docs/BROWSER_SUPPORT.md)
- [Save Schema & Migration Guide](./docs/SAVE_SCHEMA_AND_MIGRATIONS.md)
- [Accessibility Notes](./docs/ACCESSIBILITY.md)
- [Visual Design Bible (GUG-035)](./docs/design-bible/README.md)
- [Lore Bible & Canon Register (GUG-091)](./docs/narrative/README.md)
- [Asset & License Manifest](./public/assets/manifest.json)
- [Test & Acceptance Report](./docs/TEST_REPORT.md)
