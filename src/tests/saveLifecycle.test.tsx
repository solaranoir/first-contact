import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MutableRefObject } from 'react';
import { createGameStore, createInitialState, type GameState } from '../domain/index.ts';
import type { GameBridge } from '../game/bridge.ts';
import {
  createSaveRepository,
  SAVE_BACKUP_KEY,
  SAVE_CONFLICT_WARNING,
  SAVE_PRIMARY_KEY,
  type StorageLike,
} from '../persistence/saveRepository.ts';
import { createSavePersistence } from '../app/persistence/savePersistence.ts';
import { useSaveLifecycle } from '../app/persistence/useSaveLifecycle.ts';
import { SaveConflictPanel } from '../ui/panels/SaveConflictPanel.tsx';
import { PauseSettingsPanel } from '../ui/panels/PauseSettingsPanel.tsx';
import { createDefaultSettings } from '../persistence/settingsRepository.ts';

afterEach(cleanup);

function memoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

/** One browser tab: its own store and persistence controller over the shared storage. */
function tab(storage: StorageLike) {
  const repo = createSaveRepository(storage);
  const store = createGameStore();
  return { repo, store, persistence: createSavePersistence(repo, store) };
}

const named = (playerName: string): GameState => ({ ...createInitialState(), playerName });
const savedName = (storage: StorageLike) =>
  (JSON.parse(storage.getItem(SAVE_PRIMARY_KEY) ?? '{}') as { state?: GameState }).state?.playerName;

/** Both tabs continue the same save, as when a second tab is opened on a game in progress. */
function twoTabs() {
  const storage = memoryStorage();
  createSaveRepository(storage).save(named('Original'));
  const a = tab(storage);
  const b = tab(storage);
  expect(a.persistence.continueSaved().started).toBe(true);
  expect(b.persistence.continueSaved().started).toBe(true);
  return { storage, a, b };
}

describe('GUG-012 repository optimistic concurrency', () => {
  it('writes when the slot still holds the expected text, and returns what it wrote', () => {
    const storage = memoryStorage();
    const repo = createSaveRepository(storage);
    const first = repo.save(named('A'), { expectedPrimary: null });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(storage.getItem(SAVE_PRIMARY_KEY)).toBe(first.raw);
    expect(repo.save(named('B'), { expectedPrimary: first.raw }).ok).toBe(true);
  });

  it('refuses with conflict when the slot changed, leaving primary and backup untouched', () => {
    const storage = memoryStorage();
    const repo = createSaveRepository(storage);
    repo.save(named('Mine'));
    const stale = storage.getItem(SAVE_PRIMARY_KEY);
    repo.save(named('Theirs'));
    const before = new Map(storage.map);

    const res = repo.save(named('Mine again'), { expectedPrimary: stale });
    expect(res).toEqual({ ok: false, conflict: true, warning: SAVE_CONFLICT_WARNING });
    expect(storage.map).toEqual(before);
    expect(savedName(storage)).toBe('Theirs');
  });

  it('treats a slot emptied by another tab as a conflict too', () => {
    const storage = memoryStorage();
    const repo = createSaveRepository(storage);
    const res = repo.save(named('A'));
    storage.removeItem(SAVE_PRIMARY_KEY);
    expect(repo.save(named('B'), { expectedPrimary: res.ok ? res.raw : '' })).toMatchObject({ conflict: true });
  });

  it('writes unconditionally when no expectation is given (unchanged behaviour)', () => {
    const storage = memoryStorage();
    const repo = createSaveRepository(storage);
    repo.save(named('A'));
    expect(repo.save(named('B')).ok).toBe(true);
    expect(savedName(storage)).toBe('B');
    expect(storage.getItem(SAVE_BACKUP_KEY)).toContain('"A"');
  });
});

describe('GUG-012 two tabs never silently overwrite each other', () => {
  it('the stale tab’s autosave is refused and the newer save survives', () => {
    const { storage, a, b } = twoTabs();
    expect(a.persistence.autosave(named('A progress'))).toBeUndefined();

    const warning = b.persistence.autosave(named('B progress'));
    expect(warning).toBe(SAVE_CONFLICT_WARNING);
    expect(b.persistence.getConflict().conflict).toBe(true);
    expect(savedName(storage)).toBe('A progress');
  });

  it('autosave stays paused, silently, until the player chooses', () => {
    const { storage, a, b } = twoTabs();
    a.persistence.autosave(named('A progress'));
    b.persistence.autosave(named('B 1'));
    expect(b.persistence.autosave(named('B 2'))).toBeUndefined();
    expect(savedName(storage)).toBe('A progress');
  });

  it('manual save is guarded as well', () => {
    const { storage, a, b } = twoTabs();
    a.persistence.autosave(named('A progress'));
    const res = b.persistence.manualSave();
    expect(res).toEqual({ ok: false, text: SAVE_CONFLICT_WARNING });
    expect(savedName(storage)).toBe('A progress');
  });

  it('a storage event marks the conflict before this tab tries to write', () => {
    const { storage, a, b } = twoTabs();
    const changes = vi.fn();
    b.persistence.subscribeConflict(changes);
    a.persistence.autosave(named('A progress'));

    expect(b.persistence.checkForExternalSave(storage.getItem(SAVE_PRIMARY_KEY))).toBe(true);
    expect(changes).toHaveBeenCalledTimes(1);
    expect(b.persistence.getConflict()).toEqual({ conflict: true });
  });

  it('checking an unchanged slot is not a conflict', () => {
    const { a } = twoTabs();
    expect(a.persistence.checkForExternalSave()).toBe(false);
    a.persistence.autosave(named('A progress'));
    expect(a.persistence.checkForExternalSave()).toBe(false);
  });

  it('nothing is checked before a game is loaded (title screen)', () => {
    const storage = memoryStorage();
    const t = tab(storage);
    createSaveRepository(storage).save(named('Elsewhere'));
    expect(t.persistence.checkForExternalSave()).toBe(false);
  });

  it('Load Newer Save adopts the other tab’s progress and resumes autosave', () => {
    const { storage, a, b } = twoTabs();
    a.persistence.autosave(named('A progress'));
    b.persistence.autosave(named('B progress'));

    const outcome = b.persistence.loadLatestSave();
    expect(outcome.started).toBe(true);
    expect(b.store.getSnapshot().playerName).toBe('A progress');
    expect(b.persistence.getConflict().conflict).toBe(false);
    expect(b.persistence.autosave(named('B continues'))).toBeUndefined();
    expect(savedName(storage)).toBe('B continues');
  });

  it('Keep This Tab’s Progress overwrites, resumes autosave, and the other tab then conflicts', () => {
    const { storage, a, b } = twoTabs();
    a.persistence.autosave(named('A progress'));
    b.store.hydrate(named('B progress'));
    b.persistence.autosave(b.store.getSnapshot());

    expect(b.persistence.keepThisTabsProgress().ok).toBe(true);
    expect(savedName(storage)).toBe('B progress');
    expect(b.persistence.getConflict().conflict).toBe(false);
    expect(b.persistence.autosave(named('B more'))).toBeUndefined();

    expect(a.persistence.autosave(named('A more'))).toBe(SAVE_CONFLICT_WARNING);
    expect(savedName(storage)).toBe('B more');
  });

  it('New Game and Import are explicit choices that replace the slot and clear the conflict', () => {
    const { storage, a, b } = twoTabs();
    a.persistence.autosave(named('A progress'));
    b.persistence.autosave(named('B progress'));
    b.persistence.startNewGame({
      playerName: 'Fresh',
      dogName: 'Scout',
      appearance: createInitialState().appearance,
      overwriteConfirmed: false,
    });
    expect(savedName(storage)).toBe('Fresh');
    expect(b.persistence.getConflict().conflict).toBe(false);

    const exported = b.persistence.exportSave();
    a.persistence.autosave(named('A again'));
    expect(a.persistence.getConflict().conflict).toBe(true);
    expect(a.persistence.importSave(exported).ok).toBe(true);
    expect(a.persistence.getConflict().conflict).toBe(false);
    expect(savedName(storage)).toBe('Fresh');
  });

  it('a single tab still autosaves normally across many writes', () => {
    const { storage, a } = twoTabs();
    for (let i = 0; i < 5; i++) expect(a.persistence.autosave(named(`A ${i}`))).toBeUndefined();
    expect(savedName(storage)).toBe('A 4');
    expect(a.persistence.getConflict().conflict).toBe(false);
  });
});

describe('GUG-012 save lifecycle hook', () => {
  function setup(playing = true) {
    const { storage, a, b } = twoTabs();
    const commitCheckpoint = vi.fn(() => {
      a.persistence.autosave(named('A checkpoint'));
    });
    const ref = { current: { commitCheckpoint } as unknown as GameBridge } as MutableRefObject<GameBridge | null>;
    const hook = renderHook(({ p }) => useSaveLifecycle(a.persistence, ref, p), { initialProps: { p: playing } });
    return { storage, a, b, commitCheckpoint, hook };
  }

  const setVisibility = (state: DocumentVisibilityState) =>
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });

  afterEach(() => setVisibility('visible'));

  it('saves the position when the page is hidden or closing', () => {
    const { storage, commitCheckpoint } = setup();
    setVisibility('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(commitCheckpoint).toHaveBeenCalledTimes(1);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(commitCheckpoint).toHaveBeenCalledTimes(2);
    expect(savedName(storage)).toBe('A checkpoint');
  });

  it('does not checkpoint over a save another tab wrote', () => {
    const { storage, b, commitCheckpoint, a } = setup();
    b.persistence.autosave(named('B newer'));
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(commitCheckpoint).not.toHaveBeenCalled();
    expect(a.persistence.getConflict().conflict).toBe(true);
    expect(savedName(storage)).toBe('B newer');
  });

  it('a storage event for the save slot marks the conflict; other keys are ignored', () => {
    const { storage, a, b } = setup();
    b.persistence.autosave(named('B newer'));
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'gug.settings', newValue: '{}' })));
    expect(a.persistence.getConflict().conflict).toBe(false);
    act(
      () =>
        void window.dispatchEvent(
          new StorageEvent('storage', { key: SAVE_PRIMARY_KEY, newValue: storage.getItem(SAVE_PRIMARY_KEY) }),
        ),
    );
    expect(a.persistence.getConflict().conflict).toBe(true);
  });

  it('returning to the tab checks the slot', () => {
    const { a, b } = setup();
    b.persistence.autosave(named('B newer'));
    setVisibility('visible');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(a.persistence.getConflict().conflict).toBe(true);
  });

  it('listens only while playing, and removes its listeners', () => {
    const { commitCheckpoint, hook } = setup(false);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(commitCheckpoint).not.toHaveBeenCalled();
    hook.rerender({ p: true });
    hook.unmount();
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(commitCheckpoint).not.toHaveBeenCalled();
  });
});

describe('GUG-012 conflict UI', () => {
  it('offers both choices and a decide-later close', () => {
    const load = vi.fn();
    const keep = vi.fn();
    const close = vi.fn();
    render(<SaveConflictPanel onLoadLatest={load} onKeepThisTab={keep} onClose={close} />);
    expect(screen.getByRole('dialog', { name: 'Saved in another tab' })).toBeTruthy();
    fireEvent.click(screen.getByTestId('save-conflict-load'));
    fireEvent.click(screen.getByTestId('save-conflict-keep'));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect([load.mock.calls.length, keep.mock.calls.length, close.mock.calls.length]).toEqual([1, 1, 1]);
  });

  it('Pause shows that autosave is paused and reopens the choice', () => {
    const resolve = vi.fn();
    render(
      <PauseSettingsPanel
        inGame
        state={createInitialState()}
        settings={createDefaultSettings()}
        onUpdateSettings={() => {}}
        autosavePaused
        onResolveSaveConflict={resolve}
        onClose={() => {}}
      />,
    );
    expect(screen.getByTestId('autosave-paused-note').textContent).toContain('Autosave paused');
    fireEvent.click(screen.getByRole('button', { name: 'Choose Which Progress to Keep' }));
    expect(resolve).toHaveBeenCalledOnce();
  });
});
