# ADR-003: Original Assets, Local Typography, and Synthesized Audio

- **Status:** Accepted
- **Date:** 2026-12-15
- **Context:** The brief mandates original or appropriately licensed assets, Cosmic Frontier Modernism art direction, no remote font dependencies, no unexpected external requests (A15), and no audio autoplay before user interaction.

## Decision
1. **Local Bundled Typography:** Bundle SIL OFL-licensed fonts via `@fontsource/arvo` (slab display serif), `@fontsource/ibm-plex-sans` (readable sans-serif), and `@fontsource/ibm-plex-mono` (analog telemetry readouts), paired with system font stacks. Zero external CDNs or Google Fonts links are referenced.
2. **Original Vector & Procedural Pixel Art:** All sprites (cowgirl player with star-badged cowboy hat, red bandana, utility backpack; brown-and-white Brittany spaniel Scout with red bandana; ranch buildings, antenna with rust/sage/gold pennant, greenhouse, locker, workshop, Wayfarer landing pad; Redshift Badlands canyon rocks, Joshua trees, survey posts, buried cable, salvage crate; Observatory console, power junction, relay rack, transmitter dish), icons, mission patch badges, and poster illustrations are original assets created for this project under MIT/CC0-compatible project license and recorded in `public/assets/manifest.json`.
3. **Web Audio Synthesizer:** `src/audio/soundAdapter.ts` generates subtle original Cosmic Americana ambient synth chords and analog mechanical/radio sound effects (relay clicks, tuning static, warm tone lock, salvage chime, gentle desert drone) using the Web Audio API only after explicit user interaction. Independent `musicVolume`, `sfxVolume`, and `muted` settings are honored immediately.

## Consequences
- Zero external network requests during gameplay (verified by Playwright network monitor in A15).
- Compact static bundle well under the 5 MB compressed budget.
- Clean visual coherence across both Phaser canvas sprites and HTML analog panels.
