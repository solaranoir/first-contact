# Browser Support (GUG-005)

## Supported and verified

| Engine | Represents | Playwright project | Verified in CI |
|---|---|---|---|
| Chromium | Chrome, Edge, Opera, Brave | `chromium` (`Desktop Chrome`) | Yes: the `verify` job |
| Gecko | Firefox | `firefox` (`Desktop Firefox`) | Yes: the `e2e (firefox)` job |
| WebKit | Safari | `webkit` (`Desktop Safari`) | Yes: the `e2e (webkit)` job |

Every engine runs the **whole** e2e suite at 1280×720, plus the 360×800 layout test:
- both full-story endings (Direct landmark access);
- both endings by physical traversal (GUG-004);
- click-to-move and guided travel (GUG-001);
- save restore and repair (GUG-002 and GUG-003);
- backup recovery, newer-schema protection, reduced motion, and the touch D-pad layout.

The three engines run as parallel CI jobs. A failing job uploads its Playwright report (with traces and screenshots) as a build artifact.

## Running locally

```sh
npx playwright install chromium firefox webkit   # once
npm run build
npm run test:e2e                                  # all three engines
npm run test:e2e -- --project=webkit              # one engine
```

`npm run test:e2e` serves the **built** bundle (`vite preview`), so rebuild after changing source. Afterwards, run `git restore docs/screenshots`: the Chromium project rewrites the documentation screenshots. Firefox and WebKit never write them.

## Browser-specific findings

- **WebKit frame timing (fixed).** WebKit's irregular frame lengths showed that a navigation route could finish up to 0.5 px short of its destination. The controller's comment promised a snap onto the final waypoint, but the code didn't do it. The controller now snaps, using the same collision-checked movement as walking, and a unit test drives routes with irregular frame lengths. No player-visible effect beyond the sub-pixel offset.
- **No other differences** in behaviour, layout or save handling were found across the three engines.

## Limitations

- **Engines, not branded browsers.** Playwright's WebKit is close to Safari but not identical: it runs on Linux in CI, without Safari's extensions, Intelligent Tracking Prevention, or macOS/iOS storage policies. In particular, Safari's eviction of script-written storage after 7 days without interaction is not exercised. Saves rely on `localStorage`, and players can export a JSON save from Pause.
- **Desktop only.** The 360×800 test checks the responsive layout and the touch D-pad's presence in each engine's desktop mode. It doesn't emulate real mobile browsers (iOS Safari, Chrome for Android), real touch gestures, on-screen keyboards or orientation changes.
- **Headless rendering.** The game uses Phaser's Canvas renderer (`Phaser.CANVAS`), so there is no WebGL dependency. Headless runs check behaviour and layout, not pixel-identical rendering, font hinting or frame-rate performance.
- **Audio.** Sound is synthesised through Web Audio. Autoplay policies differ between engines and are not asserted. Tests toggle the mute setting and fail on any page error, but never assert audio output.
- **Assistive technology.** Screen readers (VoiceOver, NVDA, JAWS) are not automated in any engine and need manual verification. See `docs/ACCESSIBILITY.md` for the accommodations to check.
- **Versions.** Each engine is the build pinned by the installed `@playwright/test` (1.66.0 at the time of writing). Older browser versions are not tested. The build targets ES2022 (`vite.config.ts`), so browsers without ES2022 support are unsupported.
