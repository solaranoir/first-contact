import type { Appearance, GameState, GameStore } from '../../domain/index.ts';
import {
  restoreNoticeMessages,
  type createSaveRepository,
  type SaveLoadResult,
  type SaveWriteResult,
} from '../../persistence/saveRepository.ts';

type SaveRepository = Pick<ReturnType<typeof createSaveRepository>, 'inspect' | 'save' | 'exportJson' | 'importJson'>;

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

/**
 * Persistence controller, free of React. It owns the one session-wide save policy:
 * whether this session may overwrite a save written by a newer version. That is
 * allowed only after the player confirmed it when starting a new game, or after
 * importing a save.
 */
export function createSavePersistence(repo: SaveRepository, store: Pick<GameStore, 'getSnapshot' | 'hydrate' | 'reset'>) {
  let allowOverwriteNewer = false;

  const write = (state: GameState): SaveWriteResult => repo.save(state, { allowOverwriteNewer });

  return {
    inspect: () => repo.inspect(),

    /** Autosave after a committed command. Returns a warning if the write failed. */
    autosave(state: GameState): string | undefined {
      const res = write(state);
      return res.ok ? undefined : res.warning;
    },

    continueSaved(): ContinueOutcome {
      const status = repo.inspect();
      if (status.status !== 'ok' && status.status !== 'recovered') return { status, started: false };
      store.hydrate(status.envelope.state);
      const corrections = restoreNoticeMessages(status);
      const notices = [...(status.status === 'recovered' ? [status.warning] : []), ...corrections];
      if (corrections.length || status.migratedFrom) {
        // Persist the corrected or upgraded save so the next Continue does not repeat the work.
        write(store.getSnapshot());
      }
      return { status, started: true, warning: notices.length ? notices.join(' ') : undefined };
    },

    startNewGame(options: NewGameOptions): { status: SaveLoadResult; warning?: string } {
      allowOverwriteNewer = options.overwriteConfirmed;
      const fresh = store.reset({
        playerName: options.playerName,
        dogName: options.dogName,
        appearance: options.appearance,
      });
      const res = write(fresh);
      return { status: repo.inspect(), warning: res.ok ? undefined : res.warning };
    },

    manualSave(): PanelMessage {
      const res = write(store.getSnapshot());
      return res.ok
        ? { ok: true, text: `Saved progress at ${new Date(res.savedAt).toLocaleTimeString()}.` }
        : { ok: false, text: res.warning };
    },

    exportSave: (): string => repo.exportJson(store.getSnapshot()),

    importSave(raw: string): PanelMessage {
      const res = repo.importJson(raw);
      if (!res.ok) return { ok: false, text: res.reason };
      store.hydrate(res.envelope.state);
      repo.save(res.envelope.state, { allowOverwriteNewer: true });
      return { ok: true, text: ['Save JSON validated and loaded.', ...restoreNoticeMessages(res)].join(' ') };
    },
  };
}

export type SavePersistence = ReturnType<typeof createSavePersistence>;
