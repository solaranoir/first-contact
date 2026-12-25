import { useCallback, useEffect, useRef, useState } from 'react';
import { CORRESPONDENTS, receivedLetters } from '../../content/correspondence.ts';
import { CALL_FOR } from '../../audio/calls.ts';
import { soundAdapter } from '../../audio/soundAdapter.ts';
import type { LetterState } from '../../content/correspondence.ts';
import type { NoticeKind } from './useNotices.ts';

/**
 * GUG-092: letters arrive as the story reaches them. The letters themselves persist with the save,
 * because which have arrived follows the saved mission step and decision. A letter that arrives
 * while playing plays its writer's call tone and shows a notice; letters already there when a
 * journey loads arrive quietly. "New" marks letters that arrived this session and haven't been
 * read in the Journal yet.
 */
export function useCorrespondence(
  state: LetterState,
  playing: boolean,
  showNotice: (kind: NoticeKind, text: string) => void,
) {
  const known = useRef<Set<string> | null>(null);
  const [unread, setUnread] = useState<readonly string[]>([]);
  const ids = playing ? receivedLetters(state).map((l) => l.id) : [];
  const key = ids.join(',');

  useEffect(() => {
    if (!playing) {
      known.current = null;
      setUnread([]);
      return;
    }
    const letters = receivedLetters(state);
    if (known.current === null) {
      known.current = new Set(letters.map((l) => l.id));
      return;
    }
    const arrived = letters.filter((l) => !known.current!.has(l.id));
    if (arrived.length === 0) return;
    for (const l of arrived) known.current.add(l.id);
    setUnread((u) => [...u, ...arrived.map((l) => l.id)]);
    const last = arrived[arrived.length - 1]!;
    const from = CORRESPONDENTS[last.from];
    soundAdapter.play(CALL_FOR[last.from]);
    showNotice('info', `Incoming packet from ${from.name}, ${from.role.toLowerCase()}, ${from.territory}. Read it in the Journal under Letters.`);
    // `key` captures the arrived letters; `state` is read through it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, playing, showNotice]);

  const markRead = useCallback(() => setUnread([]), []);
  return { unread, markRead };
}
