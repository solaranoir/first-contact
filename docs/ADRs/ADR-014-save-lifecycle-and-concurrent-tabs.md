# ADR-014: Save Lifecycle and Concurrent Tabs

- **Status:** Accepted (implemented for GUG-012; awaiting owner review in its PR)
- **Date:** 2026-12-22
- **Amends:** ADR-004 (adds a write guard and session-exit saving; the storage format is unchanged)
- **Context:** Every committed command autosaved the whole game into one `localStorage` slot, unconditionally. Two tabs on the same save each kept their own copy in memory, and whichever wrote last replaced the other's progress without a word. On exit, the player's position was saved only by the 5-second checkpoint or by opening a panel, so closing the tab could lose the last few seconds of walking.

## Decision
1. **Optimistic concurrency on the slot.** `saveRepository.save()` takes an optional `expectedPrimary`: the slot's exact text when this session last read or wrote it (`null` = empty). If the slot now holds anything else, the write is refused with `conflict: true`, and primary and backup are left as they are. A successful write returns the text it wrote. Calls without the option behave as before.
2. **The session remembers its base.** `createSavePersistence` keeps the text it loaded on Continue or last wrote, and passes it on every autosave and manual save. Comparing the whole text needs no new field in the envelope, so older builds and exported files are unaffected.
3. **Conflicts pause autosave and ask.** On the first refused write, or as soon as a `storage` event or a return to the tab shows the slot has changed, the session enters a conflict state. Autosave stops, without repeating warnings, and a "Saved in another tab" panel offers **Load Newer Save** (tear down the world, then Continue from the slot), **Keep This Tab's Progress** (an explicit overwrite) or **Decide later** (keep playing; Pause shows that autosave is paused and reopens the choice). Manual save stays guarded.
4. **Explicit choices write unconditionally.** New Game, Import and Keep This Tab's Progress replace whatever the slot holds and clear the conflict. They are deliberate actions, as newer-version overwrites already were (ADR-004).
5. **Session exit saves at once.** While a game is on screen, `pagehide` and `visibilitychange` (hidden) checkpoint the player's position immediately through the normal command path. Visibility covers mobile browsers, which may not fire `pagehide`. The slot is checked first, so an already-stale tab saves nothing.

## Consequences
- Two tabs can still be open on one save; the second to write is stopped and asked, and neither tab's progress is lost without the player choosing.
- Loading the newer save unmounts the world before the store is replaced, so the old scene's exit checkpoint cannot be written over the loaded position.
- The check and the write happen in one synchronous call, so the gap between them is tiny but not zero. If another tab writes inside that gap, its write is replaced. That tab is not silent about it, though: its next write sees a slot it did not write, and it asks the player. `localStorage` offers no cross-tab lock, and the Web Locks API would add complexity for no visible gain.
- Settings (`gug.settings.v1`) are not guarded: the last tab to change a setting wins, which is harmless.
