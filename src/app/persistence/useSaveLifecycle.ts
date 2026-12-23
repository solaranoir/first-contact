import { useEffect, type MutableRefObject } from 'react';
import type { GameBridge } from '../../game/bridge.ts';
import type { SavePersistence } from './savePersistence.ts';

/**
 * GUG-012 save lifecycle, live while a game is on screen:
 *
 * - **Session exit:** when the tab is hidden or the page is closing, the player's position is
 *   checkpointed and autosaved at once, instead of waiting for the next periodic checkpoint.
 *   `visibilitychange` covers mobile browsers, which may never fire `pagehide`.
 * - **Other tabs:** a `storage` event for the save slot (another tab or window wrote it), or
 *   returning to this tab, checks whether the slot still holds this session's save. If not,
 *   persistence marks a conflict and autosave pauses until the player chooses. Since GUG-014
 *   only the active expedition slot counts: another tab playing a different slot is no conflict.
 */
export function useSaveLifecycle(
  persistence: SavePersistence,
  bridgeRef: MutableRefObject<GameBridge | null>,
  playing: boolean,
) {
  useEffect(() => {
    if (!playing) return;

    // Check first, so a tab that was already overwritten never writes over the newer save.
    const flush = () => {
      if (!persistence.checkForExternalSave()) bridgeRef.current?.commitCheckpoint();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
      else persistence.checkForExternalSave();
    };
    const onStorage = (event: StorageEvent) => {
      // key null: the other tab cleared all storage.
      if (event.key === null) persistence.checkForExternalSave();
      else if (event.key === persistence.activeSlotKey()) persistence.checkForExternalSave(event.newValue);
    };

    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
    };
  }, [persistence, bridgeRef, playing]);
}
