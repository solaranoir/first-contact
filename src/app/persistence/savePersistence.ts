import type { Appearance, GameState, GameStore } from '../../domain/index.ts';
import {
  restoreNoticeMessages,
  type createSaveRepository,
  type SaveLoadResult,
  type SaveWriteResult,
} from '../../persistence/saveRepository.ts';

type SaveRepository = Pick<
  ReturnType<typeof createSaveRepository>,
  'inspect' | 'save' | 'exportJson' | 'importJson' | 'readPrimaryRaw'
>;

export interface NewGameOptions {
  playerName: string;
  dogName: string;
  appearance: Appearance;
  overwriteConfirmed: boolean;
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
export function createSavePersistence(repo: SaveRepository, store: Pick<GameStore, 'getSnapshot' | 'hydrate' | 'reset'>) {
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
  const forcedWrite = (state: GameState, overwriteNewer = allowOverwriteNewer): SaveWriteResult => {
    const res = repo.save(state, { allowOverwriteNewer: overwriteNewer });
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

  function continueSaved(): ContinueOutcome {
    const status = repo.inspect();
    if (status.status !== 'ok' && status.status !== 'recovered') return { status, started: false };
    const corrections = load(status);
    const notices = [...(status.status === 'recovered' ? [status.warning] : []), ...corrections];
    return { status, started: true, warning: notices.length ? notices.join(' ') : undefined };
  }

  return {
    inspect: () => repo.inspect(),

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
      allowOverwriteNewer = options.overwriteConfirmed;
      const fresh = store.reset({
        playerName: options.playerName,
        dogName: options.dogName,
        appearance: options.appearance,
      });
      // Starting a new game is an explicit choice to replace whatever the slot holds.
      const res = forcedWrite(fresh);
      if (!res.ok) base = repo.readPrimaryRaw();
      return { status: repo.inspect(), warning: res.ok ? undefined : res.warning };
    },

    manualSave(): PanelMessage {
      const res = guardedWrite(store.getSnapshot());
      return res.ok
        ? { ok: true, text: `Saved progress at ${new Date(res.savedAt).toLocaleTimeString()}.` }
        : { ok: false, text: res.warning };
    },

    exportSave: (): string => repo.exportJson(store.getSnapshot()),

    importSave(raw: string): PanelMessage {
      const res = repo.importJson(raw);
      if (!res.ok) return { ok: false, text: res.reason };
      store.hydrate(res.envelope.state);
      forcedWrite(res.envelope.state, true);
      return { ok: true, text: ['Save JSON validated and loaded.', ...restoreNoticeMessages(res)].join(' ') };
    },
  };
}

export type SavePersistence = ReturnType<typeof createSavePersistence>;
