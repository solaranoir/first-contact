# Accessibility Notes & WCAG 2.2 AA Verification

*Giddy Up Galaxy: First Contact* targets **WCAG 2.2 AA** compliance across the entire HTML interface and provides full keyboard and screen-reader parity alongside the Phaser 2D canvas.

## Implemented Accessibility Features
1. **Full Keyboard-Only Playthrough (A13):**
   - Movement: `WASD` or Arrow keys (remappable in Settings).
   - Interactions: `E` (remappable) or press `L` to open the **Area Landmarks** directory and interact with any scene object directly via keyboard.
   - Menus: `J` Journal, `M` Wayfarer Map, `I` Field Pack, `Esc` Pause/Close.
   - The GUG-012 "Saved in another tab" panel is a standard modal. Its three choices are labelled buttons, and "Autosave paused" in Pause is announced with `role="alert"`.
   - All modals use `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, focus trapping (`Tab` / `Shift+Tab`), `Escape` to dismiss, and automatic focus restoration to the triggering control on close.
   - **Contextual panels (GUG-064).** Reading a note (Greenhouse, Mast, buried cable, star chart, the radio's arrival log), the ranch locker, a survey post, the Journal (`J`) and the Satchel (`I`) open as a panel docked beside the world (a bottom sheet under 760 px) instead of a modal. The world keeps running and stays visible; nothing is dimmed. Each is a non-modal `role="dialog"` with `aria-labelledby`: focus moves into it when it opens, but `Tab` may leave it. `Escape` or its Close button closes it, and pressing its own key again closes it too; `Escape` opens Pause only once no panel is open. Movement keys still walk from inside the panel unless the focused control uses the key itself (the Satchel's arrows), and the Interact key there does nothing. A panel opened at a world object closes when the player walks away from that object. Focus goes back to where it came from only if it was still in the panel. Consoles and decisions stay modal and pause the world: the radio, power junction, relay rack, observatory console, workshop, travel chart, landmark directory, Pause, the save conflict and the ending.
2. **Color & Contrast Verification:**
   - Stardust (`#F4EAD6`) on Midnight (`#192A32`): **> 11:1 (AAA)**
   - Midnight (`#192A32`) on Solar (`#D6A050`): **> 7.5:1 (AAA)**
   - Warm cream (`#FFF8EE`) on Redshift Strong (`#933E26`): **> 5.8:1 (AA+)**
   - Visible high-contrast focus outlines (`3px solid #E6B86E`, `2px` offset) on every focusable element.
   - **No color-only status cues:** Every lock indicator, circuit node, relay channel, and mission beat includes explicit text labels and distinct iconography (`✓`, `✕`, `●`, `○`).
3. **No Audio-Only Clues & Safe Audio Controls:**
   - Synthesized Web Audio never auto-plays before user interaction.
   - Independent Mute toggle, Ambient Music volume, and Analog SFX volume controls persist across sessions.
   - Radio receiver displays numeric frequency, numeric strength (`0–100%`), noise floor, lock badge and a textual signal description. After 2 failed attempts it *offers* hints without giving any away.
   - **Receiver console (GUG-059).** The radio is a physical faceplate. The frequency is the largest reading (IBM Plex Mono, about 32 px, tabular figures). Strength is a number beside an analog meter whose sage band marks the lock zone; the meter is decorative (`aria-hidden`) because the number says the same. The lock lamp always has the words *LOCK READY* or *SEARCHING* beside it. **Fine Tuning** and **RF Gain** are rotary knobs that are real sliders (`role="slider"`, with value text). Arrows step them, PageUp/PageDown take big steps, Home/End jump to the ends, and mouse or touch drags turn them. Every knob action can also be done with 44 px buttons, the band dial (a native range input) or direct entry.
   - **Satchel (GUG-061).** Each carried item sits in a pocket with its icon, full name and quantity. The pockets are a listbox (*Satchel pockets*) and take one Tab stop. The arrows move between pockets, Up and Down by a whole row, and Home/End jump to the ends. The chosen pocket is focused and linked to its description (`aria-describedby`). Each pocket is named "*Item*, quantity *n*"; its icon is decorative there because the name is right beside it. The journal card below shows the icon at 128 px with descriptive alt text, the item's kind, its quantity, and whether it is reusable or used up when fitted. Those last two use words and a symbol (♻ / ⚙), not colour. An empty satchel says so and has no listbox.
   - **Galactic chart (GUG-062).** The navigation console opens on a zoomable star chart. Zoom with the + and − buttons, the + / − / 0 keys, the mouse wheel or a pinch; pan with a drag or the arrow keys. The zoom level is announced. Each territory is a button named with its status in words (*You are here*, *Ready to launch*, *Locked*, *Uncharted*), and each status also has its own shape: a chevron disc, a diamond, a padlock and a dashed ring. Markers and labels stay the same size on screen at every zoom, with 44 px hit areas. Tabbing to a territory outside the window brings it into view. Selecting one highlights its card; travel stays on the card's button, so the list alone still covers everything. Phones open zoomed to 150% on the player, and Fit Chart shows the whole chart.
   - **Radio spectrum and waterfall (GUG-019).** Both views are labelled images whose text says what the dial hears: noise, a steady carrier, a warbling carrier or one pulsing in threes, with gain and strength. They never name a frequency. Each decoy and each gain problem has its own readout and refusal text. **RF Gain** is a native slider with `aria-valuetext` plus − / + buttons. The default gain always works, so a player never has to touch it. Under reduced motion the views hold a still frame.
4. **Reduced Motion (A15):**
   - Respects `prefers-reduced-motion: reduce` by default and includes an explicit toggle in Settings.
   - Disables character walk bob, pulsing beacon rings, radio waterfall animation, and CSS transitions.
   - Scout's relocation when he is stuck or separated (GUG-011) is instant instead of a cross-fade.
5. **Responsive & Touch Friendly (A14):**
   - Verified at `1280×720` (desktop) and `360×800` (mobile) with zero horizontal overflow.
   - Full-width bottom-sheet modals on narrow screens and an adaptive touch D-pad + Interact button without overlap.
   - Zero time-critical puzzle inputs.
   - **Compact HUD (GUG-057).** HUD boxes cover about 9% of a 1280×720 viewport and 25% of a 360×800 one (31% before), checked in `e2e/hud.spec.ts`. On small screens the mission card shows only location, beat, objective and Scout's status, and the tools sit in one row of 44 px touch targets. The keyboard shortcut is hidden visually but kept in each button's accessible name.
   - **Companion status in text.** The mission card ends with Scout's name and status: *At your side*, *Following*, *Catching up* (after a relocation), or *Has picked up a scent* during Scout's Lead. It is not a live region, so it doesn't chatter while he moves.
6. **Escalating, player-requested hints (GUG-018):**
   - The radio, power junction, relay rack, telemetry console and journal each have a hint ladder (`ui/HintLadder.tsx`, content in `content/hints.ts` and the journal's field hints).
   - Nothing is shown until the player asks. Each request reveals one more tier, from a nudge, to the method, to the answer. The last radio, power, relay and decoding request is labelled **Show the Answer**.
   - **Accessible fallback:** a player can always reach the answer. The radio's answer tier adds **Tune the Dial to the Beacon** for anyone who cannot use the dial or read the spectrum. The player still presses *Identify Signal*.
   - Tiers are announced to screen readers (`role="status"`, `aria-live="polite"`). Every control is a native button, so keyboard-only play works. Hints can be hidden and shown again without losing what was revealed.
   - No exact answer appears unasked anywhere: the radio's direction feedback, the locker, the journal's beat list and the travel chart don't name the frequency before it is found. A unit test checks this.

## Documented Canvas Limitations
HTML `<canvas>` rendered by Phaser 3 does not natively expose individual sprites to the accessibility tree. To bridge this gap:
- The HUD continuously announces the active location and current mission objective in an `aria-live="polite"` status region.
- Pressing `L` (or activating the **Landmarks [L]** HUD button) opens the **Area Landmarks** modal with a full textual scene description, companion status, and direct accessible action buttons for every interactive object in the current scene.
- **Landmark travel (GUG-001).** Each landmark row has a primary action and an alternative action.
  - **Direct** (the default) places the player at the landmark without a walking sequence. This is the v1.0 accommodation, and players keep it unless they change the setting.
  - **Guided walk** walks the player there on a planned route around obstacles. The HUD shows "Walking to …" in text with a keyboard-reachable **Stop** button, and any movement key also cancels.
  - The default lives in Settings → *Landmark Directory Travel* and persists across sessions.
- **Navigation feedback.** Unreachable or blocked destinations produce a short, polite, non-blocking notice, such as "No clear route to that location.". An identical notice isn't repeated within 4 s. In-world markers use shape as well as colour (a compass star for accepted, a "×" for rejected), and with Reduced Motion they don't animate. See [world/NAVIGATION.md](world/NAVIGATION.md).
