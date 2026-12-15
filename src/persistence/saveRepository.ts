import { z } from 'zod';
import {
  GameStateSchema,
  clampPositionToLocation,
  type GameState,
} from '../domain/index.ts';

export const SAVE_PRIMARY_KEY = 'gug.save.v1';
export const SAVE_BACKUP_KEY = 'gug.save.backup';
export const CURRENT_SAVE_VERSION = 1;

export const SaveEnvelopeSchema = z.object({
  version: z.literal(CURRENT_SAVE_VERSION),
  savedAt: z.string().min(1),
  state: GameStateSchema,
});

export type SaveEnvelope = z.infer<typeof SaveEnvelopeSchema>;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SaveWriteResult =
  | { ok: true; savedAt: string }
  | { ok: false; warning: string };

export type SaveLoadResult =
  | { status: 'empty' }
  | { status: 'ok'; envelope: SaveEnvelope; source: 'primary' }
  | { status: 'recovered'; envelope: SaveEnvelope; source: 'backup'; warning: string }
  | { status: 'newer_version'; detectedVersion: number; rawPrimary: string; warning: string }
  | { status: 'corrupt'; rawPrimary: string | null; warning: string }
  | { status: 'storage_error'; warning: string };

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    return null;
  } catch {
    return null;
  }
}

function parseEnvelope(raw: string):
  | { kind: 'ok'; envelope: SaveEnvelope }
  | { kind: 'newer_version'; version: number }
  | { kind: 'invalid' } {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { kind: 'invalid' };
  }

  if (
    typeof json === 'object' &&
    json !== null &&
    'version' in json &&
    typeof (json as { version: unknown }).version === 'number' &&
    (json as { version: number }).version > CURRENT_SAVE_VERSION
  ) {
    return { kind: 'newer_version', version: (json as { version: number }).version };
  }

  const parsed = SaveEnvelopeSchema.safeParse(json);
  if (!parsed.success) {
    return { kind: 'invalid' };
  }

  const clampedState: GameState = {
    ...parsed.data.state,
    position: clampPositionToLocation(parsed.data.state.location, parsed.data.state.position),
  };

  return {
    kind: 'ok',
    envelope: {
      ...parsed.data,
      state: clampedState,
    },
  };
}

export function createSaveRepository(storageOverride?: StorageLike | null) {
  const getStorage = (): StorageLike | null =>
    storageOverride !== undefined ? storageOverride : getDefaultStorage();

  function inspect(): SaveLoadResult {
    const storage = getStorage();
    if (!storage) {
      return {
        status: 'storage_error',
        warning: 'Browser local storage is unavailable. Progress will stay in memory for this session.',
      };
    }

    let rawPrimary: string | null = null;
    let rawBackup: string | null = null;
    try {
      rawPrimary = storage.getItem(SAVE_PRIMARY_KEY);
      rawBackup = storage.getItem(SAVE_BACKUP_KEY);
    } catch {
      return {
        status: 'storage_error',
        warning: 'Could not read browser local storage due to privacy or permission settings.',
      };
    }

    if (rawPrimary === null && rawBackup === null) {
      return { status: 'empty' };
    }

    if (rawPrimary !== null) {
      const primaryParsed = parseEnvelope(rawPrimary);
      if (primaryParsed.kind === 'ok') {
        return { status: 'ok', envelope: primaryParsed.envelope, source: 'primary' };
      }
      if (primaryParsed.kind === 'newer_version') {
        return {
          status: 'newer_version',
          detectedVersion: primaryParsed.version,
          rawPrimary,
          warning: `Found a save file from a newer version (schema v${primaryParsed.version}). It has not been modified.`,
        };
      }
    }

    if (rawBackup !== null) {
      const backupParsed = parseEnvelope(rawBackup);
      if (backupParsed.kind === 'ok') {
        return {
          status: 'recovered',
          envelope: backupParsed.envelope,
          source: 'backup',
          warning:
            'Primary save data was damaged, so Standing Wave Ranch recovered your last verified backup save.',
        };
      }
    }

    return {
      status: 'corrupt',
      rawPrimary,
      warning:
        'Saved frontier log could not be parsed. Your raw data has been left untouched until you choose recovery or New Game.',
    };
  }

  function save(state: GameState, options: { allowOverwriteNewer?: boolean } = {}): SaveWriteResult {
    const storage = getStorage();
    if (!storage) {
      return {
        ok: false,
        warning: 'Local storage unavailable — unable to save progress to this browser.',
      };
    }

    const validatedState = GameStateSchema.safeParse(state);
    if (!validatedState.success) {
      return {
        ok: false,
        warning: 'Refused to write invalid game state to storage.',
      };
    }

    const clampedState: GameState = {
      ...validatedState.data,
      position: clampPositionToLocation(validatedState.data.location, validatedState.data.position),
    };

    try {
      const existingPrimary = storage.getItem(SAVE_PRIMARY_KEY);
      if (existingPrimary !== null) {
        const parsedExisting = parseEnvelope(existingPrimary);
        if (parsedExisting.kind === 'newer_version' && !options.allowOverwriteNewer) {
          return {
            ok: false,
            warning: `Protected newer save (schema v${parsedExisting.version}) from automatic overwrite.`,
          };
        }
        if (parsedExisting.kind === 'ok') {
          storage.setItem(SAVE_BACKUP_KEY, existingPrimary);
        }
      }

      const savedAt = new Date().toISOString();
      const envelope: SaveEnvelope = {
        version: CURRENT_SAVE_VERSION,
        savedAt,
        state: clampedState,
      };
      storage.setItem(SAVE_PRIMARY_KEY, JSON.stringify(envelope));
      return { ok: true, savedAt };
    } catch {
      return {
        ok: false,
        warning:
          'Could not save to local storage (quota exceeded or restricted mode). You can export your save JSON from Pause.',
      };
    }
  }

  function clearSaves(): SaveWriteResult {
    const storage = getStorage();
    if (!storage) {
      return { ok: false, warning: 'Local storage unavailable.' };
    }
    try {
      storage.removeItem(SAVE_PRIMARY_KEY);
      storage.removeItem(SAVE_BACKUP_KEY);
      return { ok: true, savedAt: new Date().toISOString() };
    } catch {
      return { ok: false, warning: 'Could not clear browser storage.' };
    }
  }

  function exportJson(state: GameState): string {
    const envelope: SaveEnvelope = {
      version: CURRENT_SAVE_VERSION,
      savedAt: new Date().toISOString(),
      state: GameStateSchema.parse(state),
    };
    return JSON.stringify(envelope, null, 2);
  }

  function importJson(raw: string): { ok: true; envelope: SaveEnvelope } | { ok: false; reason: string } {
    const parsed = parseEnvelope(raw);
    if (parsed.kind === 'ok') {
      return { ok: true, envelope: parsed.envelope };
    }
    if (parsed.kind === 'newer_version') {
      return {
        ok: false,
        reason: `Imported file uses newer schema version v${parsed.version}, which this build cannot load.`,
      };
    }
    return {
      ok: false,
      reason: 'Imported JSON is not a valid Giddy Up Galaxy v1 save file.',
    };
  }

  function hasExistingSave(): boolean {
    const res = inspect();
    return res.status !== 'empty' && res.status !== 'storage_error';
  }

  return {
    inspect,
    save,
    clearSaves,
    exportJson,
    importJson,
    hasExistingSave,
  };
}

export const saveRepository = createSaveRepository();
