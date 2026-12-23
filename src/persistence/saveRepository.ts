import { z } from 'zod';
import {
  GameStateSchema,
  GameStateV1Schema,
  migrateV1State,
  clampPositionToLocation,
  locationGeometry,
  missionStep,
  reconcileState,
  type GameState,
  type InvariantIssue,
} from '../domain/index.ts';
import { MISSION_STEP_MAP } from '../content/mission.ts';
import { worldMapFor } from '../content/maps/index.ts';
import { validateRestoredPosition, type RestoreIssue } from '../world/index.ts';

// The storage keys predate save versioning and stay fixed, so every build finds the same slot.
// Since GUG-014 they are slot 1's keys; other slots have their own (see saveSlots.ts).
export const SAVE_PRIMARY_KEY = 'gug.save.v1';
export const SAVE_BACKUP_KEY = 'gug.save.backup';
/** 2 since GUG-008 (quest log). Version 1 saves are upgraded on load. */
export const CURRENT_SAVE_VERSION = 2;

export const SaveEnvelopeSchema = z.object({
  version: z.literal(CURRENT_SAVE_VERSION),
  savedAt: z.string().min(1),
  /**
   * GUG-014: the expedition's name, as the player gave it. Optional and additive, so no version
   * change: saves without one show the player and companion names instead, and builds from
   * before GUG-014 read a named save normally (and drop the name if they write it).
   */
  name: z.string().min(1).max(40).optional(),
  state: GameStateSchema,
});

/** v1.0 to GUG-007 saves: one mission `step`, no quest log. */
const SaveEnvelopeV1Schema = z.object({
  version: z.literal(1),
  savedAt: z.string().min(1),
  state: GameStateV1Schema,
});

/** Reads a current or older envelope into the current shape. */
function readEnvelope(json: unknown): { envelope: SaveEnvelope; migratedFrom?: number } | null {
  const current = SaveEnvelopeSchema.safeParse(json);
  if (current.success) return { envelope: current.data };
  const v1 = SaveEnvelopeV1Schema.safeParse(json);
  if (v1.success) {
    return {
      envelope: { version: CURRENT_SAVE_VERSION, savedAt: v1.data.savedAt, state: migrateV1State(v1.data.state) },
      migratedFrom: 1,
    };
  }
  return null;
}

export type SaveEnvelope = z.infer<typeof SaveEnvelopeSchema>;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** GUG-002: set when a restored position was unsafe and the player was moved to a spawn. */
export interface PositionRecovery {
  readonly location: GameState['location'];
  readonly issue: RestoreIssue;
  readonly blockedBy: readonly string[];
  readonly spawnId: string;
  readonly original: GameState['position'];
  readonly restored: GameState['position'];
  /** Player-facing explanation, suitable for a banner. */
  readonly message: string;
}

export function positionRecoveryMessage(location: GameState['location']): string {
  const mapName = worldMapFor(location).name;
  return `Your saved position at ${mapName} wasn't safe to stand on, so you're back at the ${mapName} arrival point. Your progress is unchanged.`;
}

/** Replaces an unsafe restored position with a safe spawn (GUG-002). */
export function restorePosition(state: GameState): { state: GameState; positionRecovery?: PositionRecovery } {
  const result = validateRestoredPosition(worldMapFor(state.location), state, state.position);
  if (result.status === 'valid') {
    return { state: { ...state, position: result.position } };
  }
  return {
    state: { ...state, position: result.position },
    positionRecovery: {
      location: state.location,
      issue: result.issue,
      blockedBy: result.blockedBy,
      spawnId: result.spawnId,
      original: result.original,
      restored: result.position,
      message: positionRecoveryMessage(state.location),
    },
  };
}

/** GUG-003: set when a restored save's fields contradicted each other and were reconciled. */
export interface StateRepair {
  readonly issues: readonly InvariantIssue[];
  /** Player-facing explanation, suitable for a banner. */
  readonly message: string;
}

export function stateRepairMessage(state: GameState): string {
  const step = missionStep(state);
  const title = MISSION_STEP_MAP[step]?.title ?? step;
  return `Some of your saved progress didn't fit together, so it was repaired. Your mission continues from: ${title}.`;
}

/** Reconciles cross-field invariants (GUG-003), then validates the position (GUG-002). */
export function restoreState(state: GameState): {
  state: GameState;
  stateRepair?: StateRepair;
  positionRecovery?: PositionRecovery;
} {
  const reconciled = reconcileState(state);
  const repaired = reconciled.locationChanged
    ? { ...reconciled.state, position: { ...locationGeometry(reconciled.state.location).spawn } }
    : reconciled.state;
  const restored = restorePosition(repaired);
  return {
    state: restored.state,
    ...(reconciled.issues.length
      ? { stateRepair: { issues: reconciled.issues, message: stateRepairMessage(restored.state) } }
      : {}),
    ...(restored.positionRecovery ? { positionRecovery: restored.positionRecovery } : {}),
  };
}

export type SaveWriteResult =
  | { ok: true; savedAt: string; /** The exact text written to the primary slot. */ raw: string }
  | { ok: false; warning: string; /** GUG-012: the slot changed since this session last read or wrote it. */ conflict?: true };

export interface SaveWriteOptions {
  allowOverwriteNewer?: boolean;
  /** GUG-014: the expedition name to write. Omitted, the slot's current name is kept; null clears it. */
  name?: string | null;
  /**
   * GUG-012 optimistic concurrency: the primary slot's exact text when this session last read or
   * wrote it (null = it was empty). If the slot holds anything else, another tab or window has
   * saved since, and the write is refused with `conflict`. Omit to write unconditionally.
   */
  expectedPrimary?: string | null;
}

export const SAVE_CONFLICT_WARNING =
  'This expedition was saved in another tab or window, so autosave is paused here to protect that progress.';

/** Corrections made while reading a save. Absent fields mean nothing was changed. */
export interface RestoreNotices {
  stateRepair?: StateRepair;
  positionRecovery?: PositionRecovery;
  /** Set when the save was written by an older version and upgraded in memory. Silent to the player. */
  migratedFrom?: number;
}

/** Player-facing notices for a restore, in display order. */
export function restoreNoticeMessages(notices: RestoreNotices): string[] {
  return [notices.stateRepair?.message, notices.positionRecovery?.message].filter((m): m is string => !!m);
}

export type SaveLoadResult =
  | { status: 'empty' }
  | ({ status: 'ok'; envelope: SaveEnvelope; source: 'primary'; primaryRaw: string } & RestoreNotices)
  | ({ status: 'recovered'; envelope: SaveEnvelope; source: 'backup'; warning: string; primaryRaw: string | null } & RestoreNotices)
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
  | { kind: 'ok'; envelope: SaveEnvelope; notices: RestoreNotices }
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

  const read = readEnvelope(json);
  if (!read) {
    return { kind: 'invalid' };
  }

  const { state, ...notices } = restoreState(read.envelope.state);
  return {
    kind: 'ok',
    envelope: { ...read.envelope, state },
    notices: read.migratedFrom ? { ...notices, migratedFrom: read.migratedFrom } : notices,
  };
}

/** The name stored in a save's text, if it has a valid one. */
function storedName(raw: string): string | undefined {
  try {
    const name = (JSON.parse(raw) as { name?: unknown } | null)?.name;
    return typeof name === 'string' && name.length > 0 && name.length <= 40 ? name : undefined;
  } catch {
    return undefined;
  }
}

/** One save slot: `keys` defaults to the original single save's keys (slot 1, GUG-014). */
export function createSaveRepository(
  storageOverride?: StorageLike | null,
  keys: { readonly primary: string; readonly backup: string } = { primary: SAVE_PRIMARY_KEY, backup: SAVE_BACKUP_KEY },
) {
  const primaryKey = keys.primary;
  const backupKey = keys.backup;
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
      rawPrimary = storage.getItem(primaryKey);
      rawBackup = storage.getItem(backupKey);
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
        return { status: 'ok', source: 'primary', primaryRaw: rawPrimary, envelope: primaryParsed.envelope, ...primaryParsed.notices };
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
          source: 'backup',
          primaryRaw: rawPrimary,
          warning:
            'Primary save data was damaged, so Standing Wave Ranch recovered your last verified backup save.',
          envelope: backupParsed.envelope,
          ...backupParsed.notices,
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

  function save(state: GameState, options: SaveWriteOptions = {}): SaveWriteResult {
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
      const existingPrimary = storage.getItem(primaryKey);
      if (options.expectedPrimary !== undefined && existingPrimary !== options.expectedPrimary) {
        return { ok: false, conflict: true, warning: SAVE_CONFLICT_WARNING };
      }
      if (existingPrimary !== null) {
        const parsedExisting = parseEnvelope(existingPrimary);
        if (parsedExisting.kind === 'newer_version' && !options.allowOverwriteNewer) {
          return {
            ok: false,
            warning: `Protected newer save (schema v${parsedExisting.version}) from automatic overwrite.`,
          };
        }
        if (parsedExisting.kind === 'ok') {
          storage.setItem(backupKey, existingPrimary);
        }
      }

      const savedAt = new Date().toISOString();
      const name = options.name === undefined ? (existingPrimary !== null ? storedName(existingPrimary) : undefined) : (options.name ?? undefined);
      const envelope: SaveEnvelope = {
        version: CURRENT_SAVE_VERSION,
        savedAt,
        ...(name ? { name } : {}),
        state: clampedState,
      };
      const raw = JSON.stringify(envelope);
      storage.setItem(primaryKey, raw);
      return { ok: true, savedAt, raw };
    } catch {
      return {
        ok: false,
        warning:
          'Could not save to local storage (quota exceeded or restricted mode). You can export your save JSON from Pause.',
      };
    }
  }

  function clearSaves(): { ok: true } | { ok: false; warning: string } {
    const storage = getStorage();
    if (!storage) {
      return { ok: false, warning: 'Local storage unavailable.' };
    }
    try {
      storage.removeItem(primaryKey);
      storage.removeItem(backupKey);
      return { ok: true };
    } catch {
      return { ok: false, warning: 'Could not clear browser storage.' };
    }
  }

  function exportJson(state: GameState, name?: string): string {
    const envelope: SaveEnvelope = {
      version: CURRENT_SAVE_VERSION,
      savedAt: new Date().toISOString(),
      ...(name ? { name } : {}),
      state: GameStateSchema.parse(state),
    };
    return JSON.stringify(envelope, null, 2);
  }

  function importJson(
    raw: string,
  ):
    | ({ ok: true; envelope: SaveEnvelope } & RestoreNotices)
    | { ok: false; reason: string } {
    const parsed = parseEnvelope(raw);
    if (parsed.kind === 'ok') {
      return { ok: true, envelope: parsed.envelope, ...parsed.notices };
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

  /** The primary slot's exact text (null when empty), or undefined when storage can't be read. */
  function readPrimaryRaw(): string | null | undefined {
    const storage = getStorage();
    if (!storage) return undefined;
    try {
      return storage.getItem(primaryKey);
    } catch {
      return undefined;
    }
  }

  function hasExistingSave(): boolean {
    const res = inspect();
    return res.status !== 'empty' && res.status !== 'storage_error';
  }

  return {
    keys,
    inspect,
    save,
    clearSaves,
    exportJson,
    importJson,
    readPrimaryRaw,
    hasExistingSave,
  };
}

export const saveRepository = createSaveRepository();
