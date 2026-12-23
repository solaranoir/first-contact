import type { Appearance, GameState, GameStore } from '../../domain/index.ts';
import {
  restoreNoticeMessages,
  type createSaveRepository,
  type SaveLoadResult,
  type SaveWriteResult,
} from '../../persistence/saveRepository.ts';
import {
  DEFAULT_SAVE_SLOT,
  cleanExpeditionName,
  expeditionDisplayName,
  type SaveSlotId,
  type SaveSlots,
  type SlotSummary,
} from '../../persistence/saveSlots.ts';

type SaveRepository = Pick<
  ReturnType<typeof createSaveRepository>,
  'inspect' | 'save' | 'exportJson' | 'importJson' | 'readPrimaryRaw'
> &
  Partial<Pick<ReturnType<typeof createSaveRepository>, 'keys'>>;

/** The slot operations persistence needs; a lone repository is treated as slot 1 only. */
type SlotSource = Pick<SaveSlots, 'repo' | 'list' | 'summary' | 'getActive' | 'setActive' | 'firstEmpty' | 'rename' | 'remove'>;

function singleSlot(repo: SaveRepository): SlotSource {
  const summary = (): SlotSummary => {
    const status = repo.inspect();
    return status.status === 'ok' || status.status === 'recovered'
      ? { slot: DEFAULT_SAVE_SLOT, status, name: expeditionDisplayName(status.envelope) }
      : { slot: DEFAULT_SAVE_SLOT, status };
  };
  return {
    repo: () => repo as ReturnType<SaveSlots['repo']>,
    list: () => [summary()],
    summary,
    getActive: () => DEFAULT_SAVE_SLOT,
    setActive: () => {},
    firstEmpty: () => (repo.inspect().status === 'empty' ? DEFAULT_SAVE_SLOT : undefined),
    rename: () => ({ ok: false, warning: 'Renaming needs expedition slots.' }),
    remove: () => ({ ok: false, warning: 'Deleting needs expedition slots.' }),
  };
}

export interface NewGameOptions {
  playerName: string;
  dogName: string;
  appearance: Appearance;
  overwriteConfirmed: boolean;
  /** GUG-014: the slot to start in; omitted, the active slot. */
  slot?: SaveSlotId;
  /** GUG-014: the expedition's name as typed; blank uses the player and companion names. */
  expeditionName?: string;
}

export interface PanelMessage {
  ok: boolean;
  text: string;
}

/** Outcome of Continue: whether play starts, and any warning to show. */
export interface ContinueOutcome {
  status: SaveLoadResult;
  started: boolean;
  warning?: string;
}

/** GUG-012: whether another tab or window has saved over this session's last known save. */
export interface SaveConflictState {
  readonly conflict: boolean;
}

/** The primary slot's text as this session last read or wrote it; undefined = not known. */
type Base = string | null | undefined;

/**
 * Persistence controller, free of React. It owns the session-wide save policies:
 *
 * - **Newer versions:** this session may overwrite a save written by a newer version only after
 *   the player confirmed it when starting a new game, or after importing a save.
 * - **Other tabs (GUG-012):** the session remembers the exact save it last loaded or wrote (its
 *   base). Automatic and manual saves only write if the slot still holds that base. If another tab
 *   or window saved in between, the write is refused, autosave pauses, and the player chooses:
 *   load the newer save, or keep this tab's progress and overwrite it. Nothing newer is ever
 *   overwritten silently.
 */
export function createSavePersistence(source: SaveSlots | SaveRepository, store: Pick<GameStore, 'getSnapshot' | 'hydrate' | 'reset'>) {
  const slots: SlotSource = 'list' in source ? source : singleSlot(source);
  let activeSlot: SaveSlotId = slots.getActive();
  let repo: SaveRepository = slots.repo(activeSlot);
  let allowOverwriteNewer = false;
  let base: Base;
  let conflict = false;
  const listeners = new Set<() => void>();
  let snapshot: SaveConflictState = { conflict };

  const setConflict = (next: boolean) => {
    if (next === conflict) return;
    conflict = next;
    snapshot = { conflict };
    for (const l of listeners) l();
  };

  /** Writes only over the base (when known); a refusal marks the conflict. */
  const guardedWrite = (state: GameState): SaveWriteResult => {
    const res = repo.save(state, { allowOverwriteNewer, ...(base !== undefined ? { expectedPrimary: base } : {}) });
    if (res.ok) base = res.raw;
    else if (res.conflict) setConflict(true);
    return res;
  };

  /** An explicit choice by the player: writes whatever the slot holds, then adopts the result as base. */
  const forcedWrite = (state: GameState, overwriteNewer = allowOverwriteNewer, name?: string | null): SaveWriteResult => {
    const res = repo.save(state, { allowOverwriteNewer: overwriteNewer, ...(name !== undefined ? { name } : {}) });
    if (res.ok) {
      base = res.raw;
      setConflict(false);
    }
    return res;
  };

  /** Loads the save into the store and adopts it as base. */
  const load = (status: Extract<SaveLoadResult, { status: 'ok' | 'recovered' }>): string[] => {
    store.hydrate(status.envelope.state);
    base = status.primaryRaw;
    setConflict(false);
    const corrections = restoreNoticeMessages(status);
    if (corrections.length || status.migratedFrom) {
      // Persist the corrected or upgraded save so the next Continue does not repeat the work.
      guardedWrite(store.getSnapshot());
    }
    return corrections;
  };

  /**
   * GUG-014: makes `slot` the one this session reads and writes. A different slot is a different
   * save, so the concurrency base and any conflict belong to the old one and are dropped, as is
   * permission to overwrite a newer-version save.
   */
  function selectSlot(slot: SaveSlotId): void {
    slots.setActive(slot);
    if (slot === activeSlot) return;
    activeSlot = slot;
    repo = slots.repo(slot);
    base = undefined;
    allowOverwriteNewer = false;
    setConflict(false);
  }

  function continueSaved(slot?: SaveSlotId): ContinueOutcome {
    if (slot) selectSlot(slot);
    const status = repo.inspect();
    if (status.status !== 'ok' && status.status !== 'recovered') return { status, started: false };
    const corrections = load(status);
    const notices = [...(status.status === 'recovered' ? [status.warning] : []), ...corrections];
    return { status, started: true, warning: notices.length ? notices.join(' ') : undefined };
  }

  return {
    inspect: () => repo.inspect(),

    /** GUG-014: the slot Continue, autosave and manual saves use. */
    activeSlot: (): SaveSlotId => activeSlot,
    /** The active slot's primary storage key, for `storage` events from other tabs. */
    activeSlotKey: (): string | undefined => repo.keys?.primary,
    listSlots: (): SlotSummary[] => slots.list(),
    /** The slot a plain New Game uses: the first empty one, else the active one (after confirmation). */
    newGameSlot: (): SaveSlotId => slots.firstEmpty() ?? activeSlot,
    selectSlot,
    renameSlot(slot: SaveSlotId, name: string): PanelMessage {
      const res = slots.rename(slot, name);
      if (res.ok && slot === activeSlot && base !== undefined) base = res.raw;
      return res.ok ? { ok: true, text: 'Expedition renamed.' } : { ok: false, text: res.warning };
    },
    deleteSlot(slot: SaveSlotId): PanelMessage {
      const res = slots.remove(slot);
      if (res.ok && slot === activeSlot) base = undefined;
      return res.ok ? { ok: true, text: 'Expedition deleted.' } : { ok: false, text: res.warning };
    },

    /** Subscribe to conflict changes (useSyncExternalStore). */
    subscribeConflict(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getConflict: (): SaveConflictState => snapshot,

    /** Autosave after a committed command. Paused while in conflict. Returns a warning if the write failed. */
    autosave(state: GameState): string | undefined {
      if (conflict) return undefined;
      const res = guardedWrite(state);
      return res.ok ? undefined : res.warning;
    },

    /**
     * Another tab changed the slot (a `storage` event), or this tab came back from the background.
     * `raw` is the slot's new text; omitted, the slot is read now. Marks a conflict when it no
     * longer matches the base. Only meaningful while a game is loaded.
     */
    checkForExternalSave(raw?: string | null): boolean {
      if (base === undefined) return false;
      const current = raw !== undefined ? raw : repo.readPrimaryRaw();
      if (current === undefined) return false;
      if (current !== base) setConflict(true);
      return conflict;
    },

    continueSaved,

    /** Conflict choice: load the newer save from the other tab. The caller remounts the world. */
    loadLatestSave: continueSaved,

    /** Conflict choice: keep this tab's progress and overwrite the other tab's save. */
    keepThisTabsProgress(): PanelMessage {
      const res = forcedWrite(store.getSnapshot());
      return res.ok
        ? { ok: true, text: 'Saved this tab’s progress. Autosave is back on.' }
        : { ok: false, text: res.warning };
    },

    startNewGame(options: NewGameOptions): { status: SaveLoadResult; warning?: string } {
      selectSlot(options.slot ?? activeSlot);
      allowOverwriteNewer = options.overwriteConfirmed;
      const fresh = store.reset({
        playerName: options.playerName,
        dogName: options.dogName,
        appearance: options.appearance,
      });
      // Starting a new game is an explicit choice to replace whatever the slot holds.
      const res = forcedWrite(fresh, allowOverwriteNewer, cleanExpeditionName(options.expeditionName ?? '') ?? null);
      if (!res.ok) base = repo.readPrimaryRaw();
      return { status: repo.inspect(), warning: res.ok ? undefined : res.warning };
    },

    manualSave(): PanelMessage {
      const res = guardedWrite(store.getSnapshot());
      return res.ok
        ? { ok: true, text: `Saved progress at ${new Date(res.savedAt).toLocaleTimeString()}.` }
        : { ok: false, text: res.warning };
    },

    exportSave: (): string => {
      const current = repo.inspect();
      const name = current.status === 'ok' || current.status === 'recovered' ? current.envelope.name : undefined;
      return repo.exportJson(store.getSnapshot(), name);
    },

    importSave(raw: string): PanelMessage {
      const res = repo.importJson(raw);
      if (!res.ok) return { ok: false, text: res.reason };
      store.hydrate(res.envelope.state);
      forcedWrite(res.envelope.state, true, res.envelope.name ?? null);
      return { ok: true, text: ['Save JSON validated and loaded.', ...restoreNoticeMessages(res)].join(' ') };
    },
  };
}

export type SavePersistence = ReturnType<typeof createSavePersistence>;
