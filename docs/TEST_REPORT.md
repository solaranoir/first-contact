# Test, Coverage, Performance & Release Evidence Report

**Release:** `giddy-up-galaxy@1.0.0` (First Contact)  
**Environment:** Ubuntu 24.04 Linux VM, Node.js `v22.23.5`, npm `12.2.2`, Chromium (`/usr/bin/google-chrome`)  
**Browser Availability Note:** Chromium was executed for full E2E acceptance tests. Firefox and WebKit browser binaries were not preinstalled in this offline-restricted VM environment and are explicitly noted as unverified here. *Update (GUG-005):* CI now runs the full suite on Chromium, Firefox and WebKit on every push and PR; see [`docs/BROWSER_SUPPORT.md`](./BROWSER_SUPPORT.md).

---

## Automated Verification Summary

| Suite | Command | Result |
|---|---|---|
| Static Analysis | `npm run lint` | Passed (0 errors, 0 warnings; includes `src/domain` purity boundary check) |
| Type Checking | `npm run typecheck` | Passed (strict TypeScript, 0 errors) |
| Unit & Integration | `npm run test:coverage` | **26 / 26 passed** across 4 test files |
| Production Build | `npm run build` | Passed (`dist/` static bundle with relative `./` base) |
| Browser E2E | `npm run test:e2e` | **4 / 4 passed** (Chromium 1280×720 & 360×800) |

### Measured Coverage (`npm run test:coverage`)
| Module | Statements | Branches | Functions | Target |
|---|---|---|---|---|
| `src/domain/` | **97.22%** | **91.13%** | **100.00%** | ≥85% branch |
| `src/domain/puzzles/` | **100.00%** | **100.00%** | **100.00%** | ≥85% branch |
| `src/persistence/` | **93.18%** | **89.70%** | **93.33%** | ≥85% branch |
| `src/persistence/saveRepository.ts` | **92.89%** | **95.91%** | **90.00%** | ≥85% branch |
| Combined (`domain` + `persistence` + `content`) | **96.19%** | **87.53%** | **98.21%** | ≥85% branch |

### Measured Static Bundle Footprint
- **Total `dist/` uncompressed (including all bundled OFL fonts & SVGs):** `2.8 MB`
- **Total `dist/` gzipped:** `1.17 MB` (`1,231,267` bytes) — well under the `≤ 5 MB` compressed target.
- **Initial JS + CSS gzipped:** `471.01 KB` (`index.js` 122.01 KB + `phaser.js` 339.84 KB + `react.js` 4.34 KB + `index.css` 4.82 KB).
- **External Network Requests During Full Playthrough:** `0` (verified by Playwright request listener in A15).

---

## Acceptance Matrix (A01–A17)

| ID | Verification | Status | Evidence |
|---|---|---|---|
| **A01** | Fresh install & production build succeed with documented commands | PASS | `npm install`, `npm run typecheck`, `npm run lint`, `npm run build` |
| **A02** | New game starts at ranch; movement & collision work; accurate interaction prompt | PASS | `contentAndPhysics.test.ts` (bounds/collision/48px tie-break) + `e2e/game.spec.ts` |
| **A03** | Incorrect frequency rejected; correct frequency unlocks prepare; keyboard numeric input works | PASS | `domain.test.ts` (boundary values ±200/±250/±300 Hz) + `integration.test.tsx` + `e2e/game.spec.ts` |
| **A04** | Duplicate collect does not duplicate items; travel prerequisites enforced | PASS | `domain.test.ts` + `e2e/game.spec.ts` |
| **A05** | Three unique survey posts unlock source; repeated sample does not advance | PASS | `domain.test.ts` + `e2e/game.spec.ts` |
| **A06** | Dog clue reveals route; dog never blocks movement or becomes unreachable | PASS | `contentAndPhysics.test.ts` + `e2e/game.spec.ts` |
| **A07** | Power cannot restore without both parts & switch; failed attempts preserve items | PASS | `domain.test.ts` + `integration.test.tsx` + `e2e/game.spec.ts` |
| **A08** | Wrong relay & fragment order rejected; correct choices advance once | PASS | `domain.test.ts` + `e2e/game.spec.ts` |
| **A09** | Both decisions independently reach completion; branch persists after reload | PASS | `domain.test.ts` + `e2e/game.spec.ts` (Reconnect + Isolate tests) |
| **A10** | Return & upgrade work; badges unique; postgame exploration available | PASS | `domain.test.ts` + `e2e/game.spec.ts` |
| **A11** | Reload restores progress; corrupt primary recovers from backup | PASS | `persistence.test.ts` + `e2e/game.spec.ts` |
| **A12** | Storage failure warns without crashing; newer schema protected; new game confirmation works | PASS | `persistence.test.ts` + `e2e/game.spec.ts` |
| **A13** | Entire mission completable keyboard-only; focus returns after modal; no audio/color-only clue | PASS | `ModalFrame.tsx` focus trap/restore + `e2e/game.spec.ts` |
| **A14** | 360×800 and 1280×720 layouts usable; touch controls & puzzle panels accessible | PASS | `e2e/game.spec.ts` + screenshots `01`–`07` |
| **A15** | Reduced motion & mute honored; no unlicensed assets or unexpected external requests | PASS | `public/assets/manifest.json` + `e2e/game.spec.ts` (0 external requests) |
| **A16** | Repeated scene transitions do not accumulate listeners; no uncaught errors | PASS | `e2e/game.spec.ts` (20 transitions verified: `activeSubscriptions === 1`, `uncaughtErrors === []`) |
| **A17** | Early return to ranch & revisiting scenes cannot reset or soft-lock mission | PASS | `domain.test.ts` + `e2e/game.spec.ts` |

---

## Physical Traversal (GUG-004, added after v1.0)
The v1.0 playthroughs in `e2e/game.spec.ts` jump between interactions with the Area Landmarks directory and change maps from the HUD map. They stay as they are, because Direct landmark access is a supported accessibility path. `e2e/traversal.spec.ts` adds the complementary evidence: both endings are played with normal movement only.

- **Movement:**
  - keyboard walking: holding A, then W, from the yard to the radio;
  - click-to-move onto open ground followed by the E key: Wayfarer, power junction, salvage crate, relay rack and workshop;
  - clicking objects so the player walks to them and interacts on arrival: locker, survey posts, buried cable, observatory gate, console and observatory exit.
- **Map changes** go only through the in-world Wayfarer, the canyon's observatory gate and the observatory exit. The landmark directory and the HUD map are never opened.
- **Teleport monitor:** a recorder samples the player's position on every animation frame. Outside the frames around a map change, no sample may move more than 24 px. One frame of walking is at most 9.5 px (190 px/s with the 50 ms frame cap), so 24 px allows two frames plus slack. A click listener fails the test if a HUD shortcut is pressed.
- **Control test:** a deliberate Direct landmark jump to the locker is reported as exactly one jump, (608,544) → (704,336), plus one shortcut click. This shows the monitor detects what it forbids.
- **Distance walked** in a typical run: about 990 px on the ranch (across two visits), 2,125 px in the canyon and 1,770 px in the observatory. The test requires more than 800, 2,000 and 1,200 px respectively.
- **Runtime:** about 35 s per ending in Chromium.

## Captured Screenshots
All verified screenshots from the final build are stored in `docs/screenshots/`:
- `01-title-screen.png` — Title screen with original Cosmic Frontier travel poster
- `02-ranch-exploration.png` — Standing Wave Ranch top-down exploration with cowgirl & Scout
- `03-radio-console.png` — The Ether receiver tuned to 7.1130 MHz (90% lock)
- `04-canyon-survey.png` — Redshift Badlands survey triangulation complete
- `05-observatory-power.png` — Observatory power circuit schematic energized
- `06-ending-reconnect.png` — Completion summary screen with earned mission patches
- `07-mobile-360x800.png` — Responsive 360×800 mobile viewport with touch D-pad

## Known Limitations
1. **Cross-browser verification:** Resolved by GUG-005. CI now runs the full e2e suite on Chromium, Firefox and WebKit. See [`docs/BROWSER_SUPPORT.md`](./BROWSER_SUPPORT.md) for coverage and the remaining limitations.
2. **Canvas Accessibility:** As documented in [`docs/ACCESSIBILITY.md`](./ACCESSIBILITY.md), Phaser `<canvas>` sprites are complemented by the keyboard-accessible **Area Landmarks (`L`)** directory and live HUD status regions.
3. **Working Title:** *Giddy Up Galaxy* is a working title per Section 1 of the development brief and has not undergone trademark clearance.
