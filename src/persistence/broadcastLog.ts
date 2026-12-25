import type { StorageLike } from './saveRepository.ts';

/**
 * GUG-077: which broadcasts the player has heard, per expedition slot. Kept beside the save, not
 * in it, so the save format is unchanged. Starting a new game in a slot or deleting the slot
 * clears its log. Unknown or damaged data reads as "nothing heard".
 */
export const BROADCAST_LOG_PREFIX = 'gug.broadcasts.';

export function createBroadcastLog(storageOverride?: StorageLike | null) {
  const storage = (): StorageLike | null => {
    if (storageOverride !== undefined) return storageOverride;
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  };
  const key = (slot: string) => `${BROADCAST_LOG_PREFIX}${slot}`;

  function load(slot: string): string[] {
    try {
      const raw = storage()?.getItem(key(slot));
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  }

  return {
    load,
    /** Records a broadcast as heard; returns the slot's log. */
    add(slot: string, id: string): string[] {
      const heard = load(slot);
      if (heard.includes(id)) return heard;
      const next = [...heard, id];
      try {
        storage()?.setItem(key(slot), JSON.stringify(next));
      } catch {
        // Storage full or blocked: the broadcast still counts as heard for this session.
      }
      return next;
    },
    clear(slot: string): void {
      try {
        storage()?.removeItem(key(slot));
      } catch {
        // Nothing to clear.
      }
    },
  };
}

export const broadcastLog = createBroadcastLog();
