import { useEffect } from 'react';
import { soundAdapter } from '../../audio/soundAdapter.ts';
import { gameStore } from '../../domain/index.ts';
import type { SavePersistence } from '../persistence/savePersistence.ts';
import { feedbackForEvent, shouldAutosave } from './domainFeedback.ts';
import type { NoticeKind } from './useNotices.ts';

/**
 * One subscription to committed domain events: autosave first, then sound and
 * notices for each event. The ending panel opens when the upgrade is installed.
 */
export function useDomainFeedback(
  persistence: SavePersistence,
  showNotice: (kind: NoticeKind, text: string) => void,
  openEnding: () => void,
) {
  useEffect(
    () =>
      gameStore.subscribeEvents((events, committedState, command) => {
        if (shouldAutosave(command, events)) {
          const warning = persistence.autosave(committedState);
          if (warning) showNotice('warning', warning);
        }
        for (const evt of events) {
          const feedback = feedbackForEvent(evt, committedState);
          if (feedback.sound) soundAdapter.play(feedback.sound);
          if (feedback.notice) showNotice('info', feedback.notice);
          if (feedback.openEnding) openEnding();
        }
      }),
    [persistence, showNotice, openEnding],
  );
}
