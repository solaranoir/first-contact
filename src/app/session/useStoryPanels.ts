import { useCallback, useEffect, useRef, useState } from 'react';
import { reachedStoryPanels, type StoryState } from '../../content/storyPanels.ts';

/**
 * GUG-054: a story moment that gets reached while playing waits for its turn (nothing else open),
 * then shows once as its own panel. Moments already reached when a journey loads are known quietly,
 * so reloading never replays them; the Journal's Story tab keeps every reached moment to revisit.
 * Which moments are reached follows the saved mission step, decision and flags, so nothing is stored.
 */
export function useStoryPanels(state: StoryState, playing: boolean) {
  const known = useRef<Set<string> | null>(null);
  const [queue, setQueue] = useState<readonly string[]>([]);
  const own = playing ? reachedStoryPanels(state).filter((p) => p.shownIn === 'own').map((p) => p.id) : [];
  const key = own.join(',');

  useEffect(() => {
    if (!playing) {
      known.current = null;
      setQueue([]);
      return;
    }
    if (known.current === null) {
      known.current = new Set(own);
      return;
    }
    const arrived = own.filter((id) => !known.current!.has(id));
    if (arrived.length === 0) return;
    for (const id of arrived) known.current.add(id);
    setQueue((q) => [...q, ...arrived]);
    // `key` captures the reached moments; `own` is derived from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, playing]);

  /** Takes the next waiting moment off the queue (call once it has been opened). */
  const consume = useCallback(() => setQueue((q) => q.slice(1)), []);

  return { next: queue[0] ?? null, waiting: queue.length, consume };
}
