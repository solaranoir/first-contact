import { useCallback, useEffect, useRef, useState } from 'react';
import { LISTEN_MS, nextUnheard, type BroadcastState } from '../../content/broadcasts.ts';
import { STATIONS, stationFor, type StationId } from '../../content/stations.ts';
import type { Location } from '../../domain/index.ts';
import { broadcastLog } from '../../persistence/broadcastLog.ts';
import type { NoticeKind } from './useNotices.ts';

const TICK_MS = 500;

/**
 * GUG-077: a broadcast is heard when its station has played at the ranch for LISTEN_MS of game
 * time (the world not paused) while it is on air. The station only has to be chosen; its volume
 * doesn't matter, so hearing the audio is never needed. Heard broadcasts are kept per slot.
 */
export function useBroadcasts(options: {
  state: BroadcastState & { location: Location };
  station: StationId;
  slot: string;
  /** The world is on screen and not paused by a modal. */
  listening: boolean;
  showNotice: (kind: NoticeKind, text: string) => void;
}) {
  const { state, station, slot, listening, showNotice } = options;
  const [heard, setHeard] = useState<readonly string[]>(() => broadcastLog.load(slot));
  const [unread, setUnread] = useState<readonly string[]>([]);
  const elapsed = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    setHeard(broadcastLog.load(slot));
    setUnread([]);
  }, [slot]);

  const onAir = stationFor(station, state.location);
  useEffect(() => {
    elapsed.current = 0;
    if (!listening || !onAir) return;
    const timer = window.setInterval(() => {
      const next = nextUnheard(stateRef.current, onAir, new Set(broadcastLog.load(slot)));
      if (!next) {
        elapsed.current = 0;
        return;
      }
      elapsed.current += TICK_MS;
      if (elapsed.current < LISTEN_MS) return;
      elapsed.current = 0;
      setHeard(broadcastLog.add(slot, next.id));
      setUnread((u) => [...u, next.id]);
      showNotice('info', `Heard on ${STATIONS[onAir].name}: ${next.title}. Transcript in the Journal under Broadcasts.`);
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [listening, onAir, slot, showNotice]);

  const markRead = useCallback(() => setUnread([]), []);
  /** Re-reads the slot's log (after a new game or a deleted slot cleared it). */
  const reload = useCallback(() => {
    setHeard(broadcastLog.load(slot));
    setUnread([]);
  }, [slot]);
  return { heard, unread, markRead, reload };
}
