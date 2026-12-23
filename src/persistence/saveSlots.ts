import {
  SAVE_BACKUP_KEY,
  SAVE_PRIMARY_KEY,
  createSaveRepository,
  type SaveLoadResult,
  type SaveWriteResult,
  type StorageLike,
} from './saveRepository.ts';

/**
 * GUG-014: independent expedition slots.
 *
 * Each slot is a complete save of its own: a primary key, a rolling backup, and the same
 * validation, migration, repair, newer-version protection and concurrent-tab checks as the
 * single save before it. Slot 1 keeps the original keys (`gug.save.v1`, `gug.save.backup`), so
 * an existing save simply appears as slot 1 with no data moved. See ADR-015.
 */
export const SAVE_SLOT_IDS = ['slot-1', 'slot-2', 'slot-3'] as const;
export type SaveSlotId = (typeof SAVE_SLOT_IDS)[number];
export const DEFAULT_SAVE_SLOT: SaveSlotId = 'slot-1';

/** Which slot Continue and autosave use; written whenever the player picks a slot. */
export const ACTIVE_SLOT_KEY = 'gug.save.active';

/** Longest expedition name, in characters. */
export const EXPEDITION_NAME_MAX = 40;

export interface SlotKeys {
  readonly primary: string;
  readonly backup: string;
}

export function slotKeys(slot: SaveSlotId): SlotKeys {
  if (slot === DEFAULT_SAVE_SLOT) return { primary: SAVE_PRIMARY_KEY, backup: SAVE_BACKUP_KEY };
  return { primary: `gug.save.${slot}`, backup: `gug.save.${slot}.backup` };
}

export function isSaveSlotId(value: unknown): value is SaveSlotId {
  return typeof value === 'string' && (SAVE_SLOT_IDS as readonly string[]).includes(value);
}

/** Slot number for display: "slot-2" → 2. */
export function slotNumber(slot: SaveSlotId): number {
  return SAVE_SLOT_IDS.indexOf(slot) + 1;
}

/** Trims, collapses whitespace and limits a name the player typed; empty means "use the default". */
export function cleanExpeditionName(raw: string): string | undefined {
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, EXPEDITION_NAME_MAX).trim();
  return name || undefined;
}

/** The name shown for a save: its expedition name, or the player and companion. */
export function expeditionDisplayName(envelope: { name?: string | undefined; state: { playerName: string; dogName: string } }): string {
  return envelope.name ?? `${envelope.state.playerName} & ${envelope.state.dogName}`;
}

/** True when a slot holds anything a new game would replace (readable, damaged or newer). */
export function slotHoldsSave(status: SaveLoadResult): boolean {
  return status.status === 'ok' || status.status === 'recovered' || status.status === 'newer_version' || status.status === 'corrupt';
}

export interface SlotSummary {
  readonly slot: SaveSlotId;
  readonly status: SaveLoadResult;
  /** The display name, when the slot holds a readable save. */
  readonly name?: string;
}

export type SaveRepository = ReturnType<typeof createSaveRepository>;

export function createSaveSlots(storageOverride?: StorageLike | null) {
  const repos = new Map<SaveSlotId, SaveRepository>();
  const getStorage = (): StorageLike | null => {
    if (storageOverride !== undefined) return storageOverride;
    try {
      return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
    } catch {
      return null;
    }
  };

  function repo(slot: SaveSlotId): SaveRepository {
    let r = repos.get(slot);
    if (!r) {
      r = createSaveRepository(storageOverride, slotKeys(slot));
      repos.set(slot, r);
    }
    return r;
  }

  function summary(slot: SaveSlotId): SlotSummary {
    const status = repo(slot).inspect();
    return status.status === 'ok' || status.status === 'recovered'
      ? { slot, status, name: expeditionDisplayName(status.envelope) }
      : { slot, status };
  }

  return {
    repo,
    summary,
    list: (): SlotSummary[] => SAVE_SLOT_IDS.map(summary),

    /** The slot Continue uses: the last one picked, or slot 1. */
    getActive(): SaveSlotId {
      try {
        const stored = getStorage()?.getItem(ACTIVE_SLOT_KEY);
        return isSaveSlotId(stored) ? stored : DEFAULT_SAVE_SLOT;
      } catch {
        return DEFAULT_SAVE_SLOT;
      }
    },

    setActive(slot: SaveSlotId): void {
      try {
        getStorage()?.setItem(ACTIVE_SLOT_KEY, slot);
      } catch {
        // Storage refused: the choice still holds for this session.
      }
    },

    /** The first slot with nothing in it, if any. */
    firstEmpty(): SaveSlotId | undefined {
      return SAVE_SLOT_IDS.find((slot) => repo(slot).inspect().status === 'empty');
    },

    /** Renames a readable save in place (a normal write: the old save becomes the backup). */
    rename(slot: SaveSlotId, rawName: string): SaveWriteResult {
      const status = repo(slot).inspect();
      if (status.status !== 'ok' && status.status !== 'recovered') {
        return { ok: false, warning: 'Only a readable expedition can be renamed.' };
      }
      return repo(slot).save(status.envelope.state, { name: cleanExpeditionName(rawName) ?? null });
    },

    /** Deletes a slot's save and its backup. */
    remove(slot: SaveSlotId): { ok: true } | { ok: false; warning: string } {
      return repo(slot).clearSaves();
    },
  };
}

export type SaveSlots = ReturnType<typeof createSaveSlots>;

export const saveSlots = createSaveSlots();
