# ADR-005: Accessibility, Keyboard Navigation, and Canvas Parity

- **Status:** Accepted
- **Date:** 2026-12-15
- **Context:** Section 7 and acceptance criteria A13–A15 require WCAG 2.2 AA for the HTML interface, complete keyboard-only playthrough, touch usability at 360×800, reduced motion, and text alternatives for all canvas/radio/puzzle clues.

## Decision
1. **Focus Management:** All modals (`role="dialog"`, `aria-modal="true"`) trap focus on open, support `Escape` to close, and restore focus to the triggering control or game region on close.
2. **Canvas Accessibility Parity:** Because the Phaser `<canvas>` cannot expose semantic DOM children directly, the HUD provides:
   - Live textual location, nearby landmarks, and current objective summary (`aria-live="polite"`).
   - A keyboard-accessible **Nearby / Area Interactions** drawer/strip listing reachable interactive landmarks in the current scene with walk-to / interact actions so players using keyboard-only navigation or screen readers can inspect or interact reliably alongside direct WASD/Arrow + `E` exploration.
3. **No Audio-Only or Color-Only Clues:**
   - The Ether radio panel shows numeric frequency, numeric signal strength (`0–100`), textual signal description, noise floor, and lock status badge alongside the waterfall canvas.
   - Engineering power, relay, and recording panels display explicit text statuses (`BLOWN`, `OPEN CIRCUIT`, `HEALTHY`, `NOISY`) and icon glyphs in addition to color cues.
4. **Responsive & Touch Design:**
   - Desktop (1280×720+): HUD sits cleanly at top/bottom edges around the scaled Phaser viewport; modals center with analog panel framing.
   - Mobile/Small (360×800): Panels become full-width overlays; an optional/auto touch D-pad + Interact button appears in bottom corners without overlapping top objective or action bar.
5. **Remappable Controls & Reduced Motion:**
   - Settings allow remapping movement and interact keys, toggling reduced motion (honors `prefers-reduced-motion` by default), and muting/adjusting music and SFX independently.

## Consequences
- Entire mission can be completed keyboard-only (verified by Playwright in A13) and on 360×800 mobile viewport (A14).
