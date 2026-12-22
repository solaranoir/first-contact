import { describe, expect, it } from 'vitest';
import { createInitialState, reduceGameState, missionStep } from '../domain/index.ts';
import {
  CURRENT_SAVE_VERSION,
  SAVE_BACKUP_KEY,
  SAVE_PRIMARY_KEY,
  createSaveRepository,
  type StorageLike,
} from '../persistence/saveRepository.ts';
import { createSettingsRepository } from '../persistence/settingsRepository.ts';

function createMemoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('Save repository resilience & recovery (A11, A12)', () => {
  it('saves, creates backup on subsequent save, and restores valid state', () => {
    const storage = createMemoryStorage();
    const repo = createSaveRepository(storage);

    expect(repo.inspect().status).toBe('empty');

    const s1 = createInitialState({ playerName: 'Ada', dogName: 'Scout' });
    const w1 = repo.save(s1);
    expect(w1.ok).toBe(true);
    expect(storage.map.has(SAVE_PRIMARY_KEY)).toBe(true);
    expect(storage.map.has(SAVE_BACKUP_KEY)).toBe(false);

    const started = reduceGameState(s1, { type: 'START_MISSION' });
    expect(started.ok).toBe(true);
    if (!started.ok) return;

    const w2 = repo.save(started.state);
    expect(w2.ok).toBe(true);
    expect(storage.map.has(SAVE_BACKUP_KEY)).toBe(true);

    const loaded = repo.inspect();
    expect(loaded.status).toBe('ok');
    if (loaded.status === 'ok') {
      expect(missionStep(loaded.envelope.state)).toBe('tune');
      expect(loaded.envelope.state.playerName).toBe('Ada');
    }
  });

  it('recovers from backup when primary save is corrupt (A11)', () => {
    const storage = createMemoryStorage();
    const repo = createSaveRepository(storage);

    const s1 = createInitialState();
    const started = reduceGameState(s1, { type: 'START_MISSION' });
    if (!started.ok) throw new Error('expected start');
    repo.save(started.state);
    repo.save(started.state); // populates backup

    // Corrupt primary save
    storage.setItem(SAVE_PRIMARY_KEY, '{corrupt json!!!');

    const loaded = repo.inspect();
    expect(loaded.status).toBe('recovered');
    if (loaded.status === 'recovered') {
      expect(loaded.source).toBe('backup');
      expect(missionStep(loaded.envelope.state)).toBe('tune');
    }
  });

  it('reports corrupt without silently wiping storage when both primary and backup are invalid', () => {
    const storage = createMemoryStorage();
    storage.setItem(SAVE_PRIMARY_KEY, '{"broken":true}');
    storage.setItem(SAVE_BACKUP_KEY, 'not-json');
    const repo = createSaveRepository(storage);

    const loaded = repo.inspect();
    expect(loaded.status).toBe('corrupt');
    expect(storage.getItem(SAVE_PRIMARY_KEY)).toBe('{"broken":true}');
  });

  it('protects newer schema versions from automatic overwrite unless explicitly confirmed (A12)', () => {
    const storage = createMemoryStorage();
    storage.setItem(
      SAVE_PRIMARY_KEY,
      JSON.stringify({ version: CURRENT_SAVE_VERSION + 1, savedAt: '2027-01-01T00:00:00Z', state: {} }),
    );
    const repo = createSaveRepository(storage);

    const inspected = repo.inspect();
    expect(inspected.status).toBe('newer_version');

    const blocked = repo.save(createInitialState());
    expect(blocked.ok).toBe(false);

    const confirmed = repo.save(createInitialState(), { allowOverwriteNewer: true });
    expect(confirmed.ok).toBe(true);
    expect(repo.inspect().status).toBe('ok');
  });

  it('handles storage quota/security errors gracefully without crashing (A12)', () => {
    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    const repo = createSaveRepository(throwingStorage);
    expect(repo.inspect().status).toBe('storage_error');
    const writeRes = repo.save(createInitialState());
    expect(writeRes.ok).toBe(false);
    expect(repo.clearSaves().ok).toBe(false);
  });

  it('recovers out-of-bounds coordinates on load and validates JSON export/import', () => {
    const storage = createMemoryStorage();
    const repo = createSaveRepository(storage);
    const state = {
      ...createInitialState(),
      position: { x: -500, y: 99999 },
    };
    const exported = repo.exportJson(state);
    const imported = repo.importJson(exported);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      // GUG-002: out-of-bounds positions return to the safe default spawn instead of being clamped.
      expect(imported.envelope.state.position).toEqual({ x: 608, y: 544 });
      expect(imported.positionRecovery?.issue).toBe('outside-bounds');
    }

    expect(repo.importJson('invalid').ok).toBe(false);
    expect(repo.importJson(JSON.stringify({ version: 99, savedAt: 'now', state: {} })).ok).toBe(false);
  });

  it('persists and recovers settings safely', () => {
    const storage = createMemoryStorage();
    const repo = createSettingsRepository(storage);
    const defaults = repo.load();
    expect(defaults.muted).toBe(false);

    const saved = repo.save({ ...defaults, muted: true, reducedMotion: true, musicVolume: 0.2 });
    expect(saved).toBe(true);
    const reloaded = repo.load();
    expect(reloaded.muted).toBe(true);
    expect(reloaded.reducedMotion).toBe(true);
    expect(reloaded.musicVolume).toBe(0.2);

    // Corrupt settings JSON falls back to defaults safely
    storage.setItem('gug.settings.v1', '{bad-json');
    expect(repo.load().muted).toBe(false);

    // Null storage & throwing storage handled safely
    const nullSettings = createSettingsRepository(null);
    expect(nullSettings.load().muted).toBe(false);
    expect(nullSettings.save(defaults)).toBe(false);

    const throwingSettings = createSettingsRepository({
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {},
    });
    expect(throwingSettings.load().muted).toBe(false);
    expect(throwingSettings.save(defaults)).toBe(false);
  });

  it('handles null storage, clearSaves, and hasExistingSave cleanly', () => {
    const nullRepo = createSaveRepository(null);
    expect(nullRepo.inspect().status).toBe('storage_error');
    expect(nullRepo.save(createInitialState()).ok).toBe(false);
    expect(nullRepo.clearSaves().ok).toBe(false);
    expect(nullRepo.hasExistingSave()).toBe(false);

    const mem = createMemoryStorage();
    const repo = createSaveRepository(mem);
    expect(repo.hasExistingSave()).toBe(false);
    repo.save(createInitialState());
    expect(repo.hasExistingSave()).toBe(true);
    expect(repo.clearSaves().ok).toBe(true);
    expect(repo.hasExistingSave()).toBe(false);
  });
});
