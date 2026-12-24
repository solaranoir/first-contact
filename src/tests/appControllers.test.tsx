import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { MutableRefObject } from 'react';
import { createGameStore, createInitialState, withMissionStep } from '../domain/index.ts';
import { InteractableKindSchema, type InteractableKind } from '../world/schemas.ts';
import type { MapInteractable } from '../world/interactions.ts';
import type { GameBridge } from '../game/bridge.ts';
import { createSaveRepository, SAVE_PRIMARY_KEY, type StorageLike } from '../persistence/saveRepository.ts';
import { createDefaultSettings } from '../persistence/settingsRepository.ts';
import { routeInteraction } from '../app/modals/interactionRouter.ts';
import { isTextEntryTarget, shortcutFor } from '../app/modals/shortcuts.ts';
import { useModalController } from '../app/modals/useModalController.ts';
import { feedbackForEvent, shouldAutosave } from '../app/session/domainFeedback.ts';
import { isRepeatNotice, NOTICE_DURATION_MS, useNotices } from '../app/session/useNotices.ts';
import { createSavePersistence } from '../app/persistence/savePersistence.ts';
import { toggledCameraView } from '../app/settings/useSettingsController.ts';
import { JournalPanel } from '../ui/panels/JournalPanel.tsx';

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function interactable(kind: InteractableKind, extra: Partial<MapInteractable> = {}): MapInteractable {
  return {
    id: `test-${kind}`,
    objectId: `obj-${kind}`,
    kind,
    name: kind,
    actionLabel: 'Use',
    description: '',
    x: 0,
    y: 0,
    approachX: 0,
    approachY: 0,
    anchors: [],
    activationRange: 48,
    ...extra,
  };
}

function memoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

describe('GUG-007 interaction routing', () => {
  const base = createInitialState();

  it('routes every interactable kind to an outcome', () => {
    for (const kind of InteractableKindSchema.options) {
      expect(routeInteraction(interactable(kind), base).kind).toMatch(/modal|dispatch|notice/);
    }
  });

  it('opens the intro dialogue on arrival and the radio afterwards', () => {
    const arrival = routeInteraction(interactable('radio'), withMissionStep({ ...base }, 'arrival'));
    expect(arrival).toMatchObject({ kind: 'modal', modal: { type: 'dialogue' } });
    const later = routeInteraction(interactable('radio'), withMissionStep({ ...base }, 'prepare'));
    expect(later).toEqual({ kind: 'modal', modal: { type: 'radio' } });
  });

  it('keeps the observatory gate shut until the cable is found', () => {
    const gate = interactable('observatory-gate', { targetLocation: 'observatory' });
    expect(routeInteraction(gate, { ...base, cableFound: false })).toMatchObject({ kind: 'notice' });
    expect(routeInteraction(gate, { ...base, cableFound: true })).toEqual({
      kind: 'dispatch',
      command: { type: 'TRAVEL', destination: 'observatory' },
    });
  });

  it('collects from the salvage crate once, then reports it empty', () => {
    const crate = interactable('salvage-crate', { sourceId: 'observatory-salvage-crate' });
    expect(routeInteraction(crate, base)).toEqual({
      kind: 'dispatch',
      command: { type: 'COLLECT', sourceId: 'observatory-salvage-crate' },
    });
    expect(
      routeInteraction(crate, { ...base, collectedSources: ['observatory-salvage-crate'] }),
    ).toMatchObject({ kind: 'notice', text: expect.stringContaining('empty') });
  });

  it('passes the survey post through to the survey panel', () => {
    expect(routeInteraction(interactable('survey-post', { postId: 'post-b' }), base)).toEqual({
      kind: 'modal',
      modal: { type: 'survey', postId: 'post-b' },
    });
  });
});

describe('GUG-007 keyboard shortcuts', () => {
  it('opens Pause on Escape only when nothing is open', () => {
    expect(shortcutFor('Escape', null, 'ranch')).toEqual({ kind: 'open', modal: { type: 'pause' } });
    expect(shortcutFor('Escape', { type: 'radio' }, 'ranch')).toBeNull();
    // GUG-064: a contextual panel closes itself on Escape; Pause comes on the next press.
    expect(shortcutFor('Escape', { type: 'journal' }, 'ranch')).toBeNull();
  });

  it('maps J, M, I and L in either case, and ignores them while a modal is open', () => {
    expect(shortcutFor('j', null, 'ranch')).toEqual({ kind: 'open', modal: { type: 'journal' } });
    expect(shortcutFor('M', null, 'ranch')).toEqual({ kind: 'open', modal: { type: 'navigation' } });
    expect(shortcutFor('i', null, 'ranch')).toEqual({ kind: 'open', modal: { type: 'inventory' } });
    expect(shortcutFor('l', null, 'ranch')).toEqual({ kind: 'open', modal: { type: 'directory' } });
    expect(shortcutFor('j', { type: 'radio' }, 'ranch')).toBeNull();
    expect(shortcutFor('x', null, 'ranch')).toBeNull();
  });

  it('GUG-064: beside a contextual panel, its key closes it and another panel key swaps it', () => {
    expect(shortcutFor('j', { type: 'journal' }, 'ranch')).toEqual({ kind: 'close' });
    expect(shortcutFor('I', { type: 'journal' }, 'ranch')).toEqual({ kind: 'open', modal: { type: 'inventory' } });
    expect(shortcutFor('m', { type: 'locker' }, 'ranch')).toEqual({ kind: 'open', modal: { type: 'navigation' } });
    expect(shortcutFor('v', { type: 'inventory' }, 'ranch')).toEqual({ kind: 'toggle-camera' });
  });

  it('toggles the camera with V outdoors only', () => {
    expect(shortcutFor('v', null, 'ranch')).toEqual({ kind: 'toggle-camera' });
    expect(shortcutFor('v', null, 'canyon')).toEqual({ kind: 'toggle-camera' });
    expect(shortcutFor('v', null, 'observatory')).toBeNull();
  });

  it('never fires from form fields', () => {
    expect(isTextEntryTarget(document.createElement('input'))).toBe(true);
    expect(isTextEntryTarget(document.createElement('select'))).toBe(true);
    expect(isTextEntryTarget(document.createElement('button'))).toBe(false);
    expect(isTextEntryTarget(null)).toBe(false);
  });

  it('flips between close-up and overview', () => {
    const s = createDefaultSettings();
    expect(toggledCameraView({ ...s, cameraView: 'closeup' }).cameraView).toBe('overview');
    expect(toggledCameraView({ ...s, cameraView: 'overview' }).cameraView).toBe('closeup');
  });
});

describe('GUG-007 domain-event feedback', () => {
  const state = createInitialState({ dogName: 'Comet' });

  it('gives each event its sound and notice', () => {
    expect(feedbackForEvent({ type: 'CABLE_DISCOVERED' }, state)).toEqual({
      sound: 'dogCue',
      notice: 'Comet uncovered the observatory conduit route!',
    });
    expect(feedbackForEvent({ type: 'POST_SAMPLED', postId: 'p', totalSampled: 1 }, state)).toEqual({
      sound: 'samplePost',
    });
    expect(
      feedbackForEvent({ type: 'ITEM_COLLECTED', sourceId: 's', itemId: 'shielded-feeder-cable', quantity: 1 }, state)
        .notice,
    ).toBe('Collected shielded feeder cable into your utility pack.');
  });

  it('opens the ending when the upgrade is installed', () => {
    expect(feedbackForEvent({ type: 'UPGRADE_INSTALLED' } as never, state)).toMatchObject({ openEnding: true });
  });

  it('skips autosave only for position checkpoints that changed nothing', () => {
    const checkpoint = { type: 'CHECKPOINT_POSITION', position: { x: 1, y: 1 } } as never;
    expect(shouldAutosave(checkpoint, [])).toBe(false);
    expect(shouldAutosave(checkpoint, [{ type: 'SOURCE_LOCATED' }])).toBe(true);
    expect(shouldAutosave({ type: 'START_MISSION' }, [])).toBe(true);
  });
});

describe('GUG-007 notices', () => {
  it('suppresses a repeated navigation message inside the window', () => {
    expect(isRepeatNotice(null, 'Blocked', 0)).toBe(false);
    expect(isRepeatNotice({ text: 'Blocked', at: 0 }, 'Blocked', 3999)).toBe(true);
    expect(isRepeatNotice({ text: 'Blocked', at: 0 }, 'Blocked', 4000)).toBe(false);
    expect(isRepeatNotice({ text: 'Blocked', at: 0 }, 'Other', 10)).toBe(false);
  });

  it('shows one notice at a time and clears it after the duration', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useNotices());
    act(() => result.current.showNotice('info', 'first'));
    act(() => vi.advanceTimersByTime(NOTICE_DURATION_MS - 100));
    act(() => result.current.showNotice('warning', 'second'));
    act(() => vi.advanceTimersByTime(200));
    expect(result.current.notice).toEqual({ kind: 'warning', text: 'second' });
    act(() => vi.advanceTimersByTime(NOTICE_DURATION_MS));
    expect(result.current.notice).toBeNull();
  });
});

describe('GUG-007 persistence controller', () => {
  function setup() {
    const storage = memoryStorage();
    const repo = createSaveRepository(storage);
    const store = createGameStore();
    return { storage, repo, store, persistence: createSavePersistence(repo, store) };
  }

  it('does not start play from an empty slot', () => {
    const { persistence } = setup();
    expect(persistence.continueSaved()).toMatchObject({ started: false, status: { status: 'empty' } });
  });

  it('starts a new game, saves it and continues from it', () => {
    const { persistence, store } = setup();
    const outcome = persistence.startNewGame({
      playerName: 'Rae',
      dogName: 'Comet',
      appearance: createInitialState().appearance,
      overwriteConfirmed: false,
    });
    expect(outcome.warning).toBeUndefined();
    expect(outcome.status.status).toBe('ok');

    store.reset();
    const resumed = persistence.continueSaved();
    expect(resumed.started).toBe(true);
    expect(store.getSnapshot().playerName).toBe('Rae');
  });

  it('protects a newer-version save until the player confirms overwriting it', () => {
    const { persistence, storage, store } = setup();
    const newer = JSON.stringify({ version: 99, savedAt: new Date().toISOString(), state: {} });
    storage.setItem(SAVE_PRIMARY_KEY, newer);

    expect(persistence.autosave(store.getSnapshot())).toBeTruthy();
    expect(storage.getItem(SAVE_PRIMARY_KEY)).toBe(newer);

    persistence.startNewGame({
      playerName: 'Rae',
      dogName: 'Comet',
      appearance: createInitialState().appearance,
      overwriteConfirmed: true,
    });
    expect(storage.getItem(SAVE_PRIMARY_KEY)).not.toBe(newer);
  });

  it('reports manual saves and import results as panel messages', () => {
    const { persistence } = setup();
    expect(persistence.manualSave()).toMatchObject({ ok: true, text: expect.stringMatching(/^Saved progress at/) });
    const exported = persistence.exportSave();
    expect(persistence.importSave('not json')).toMatchObject({ ok: false });
    expect(persistence.importSave(exported)).toMatchObject({ ok: true, text: expect.stringContaining('validated') });
  });
});

describe('GUG-007 modal controller', () => {
  function bridgeStub() {
    const setPaused = vi.fn();
    const ref = { current: { setPaused } as unknown as GameBridge } as MutableRefObject<GameBridge | null>;
    return { ref, setPaused };
  }

  it('pauses the world while a modal panel is open', () => {
    const { ref, setPaused } = bridgeStub();
    const { result } = renderHook(() =>
      useModalController({ playing: true, bridgeRef: ref, onToggleCamera: vi.fn(), getLocation: () => 'ranch' }),
    );
    act(() => result.current.openModal({ type: 'radio' }));
    expect(setPaused).toHaveBeenLastCalledWith(true);
    act(() => result.current.closeModal());
    expect(setPaused).toHaveBeenLastCalledWith(false);
  });

  it('GUG-064: leaves the world running beside a contextual panel', () => {
    const { ref, setPaused } = bridgeStub();
    const { result } = renderHook(() =>
      useModalController({ playing: true, bridgeRef: ref, onToggleCamera: vi.fn(), getLocation: () => 'ranch' }),
    );
    act(() => result.current.openModal({ type: 'journal' }));
    expect(setPaused).not.toHaveBeenCalledWith(true);
    // Swapping to a modal pauses; back to a contextual panel resumes.
    act(() => result.current.openModal({ type: 'pause' }));
    expect(setPaused).toHaveBeenLastCalledWith(true);
    act(() => result.current.openModal({ type: 'inventory' }));
    expect(setPaused).toHaveBeenLastCalledWith(false);
  });

  it('GUG-064: closes a contextual panel opened at an object when the player walks away', () => {
    const { ref } = bridgeStub();
    const { result, rerender } = renderHook(
      ({ nearbyId }: { nearbyId: string | null }) =>
        useModalController({ playing: true, bridgeRef: ref, onToggleCamera: vi.fn(), getLocation: () => 'ranch', nearbyId }),
      { initialProps: { nearbyId: null as string | null } },
    );
    // Opened before the scene reports the object nearby (click-to-move arrival): stays open.
    act(() => result.current.openModal({ type: 'locker' }, 'ranch-locker'));
    rerender({ nearbyId: 'ranch-locker' });
    expect(result.current.modal).toEqual({ type: 'locker' });
    rerender({ nearbyId: null });
    expect(result.current.modal).toBeNull();
  });

  it('GUG-064: walking keeps unanchored panels and modals open', () => {
    const { ref } = bridgeStub();
    const { result, rerender } = renderHook(
      ({ nearbyId }: { nearbyId: string | null }) =>
        useModalController({ playing: true, bridgeRef: ref, onToggleCamera: vi.fn(), getLocation: () => 'ranch', nearbyId }),
      { initialProps: { nearbyId: 'ranch-locker' as string | null } },
    );
    act(() => result.current.openModal({ type: 'journal' }));
    rerender({ nearbyId: null });
    expect(result.current.modal).toEqual({ type: 'journal' });
    // A modal opened at an object (paused world) is never closed by a nearby change.
    act(() => result.current.openModal({ type: 'radio' }, 'ranch-radio'));
    rerender({ nearbyId: 'ranch-greenhouse' });
    expect(result.current.modal).toEqual({ type: 'radio' });
  });

  it('GUG-064: a contextual panel key toggles it from the window', () => {
    const { ref } = bridgeStub();
    const { result } = renderHook(() =>
      useModalController({ playing: true, bridgeRef: ref, onToggleCamera: vi.fn(), getLocation: () => 'ranch' }),
    );
    act(() => void fireEvent.keyDown(window, { key: 'i' }));
    expect(result.current.modal).toEqual({ type: 'inventory' });
    act(() => void fireEvent.keyDown(window, { key: 'j' }));
    expect(result.current.modal).toEqual({ type: 'journal' });
    act(() => void fireEvent.keyDown(window, { key: 'J' }));
    expect(result.current.modal).toBeNull();
  });

  it('keeps open and close stable across renders', () => {
    const { ref } = bridgeStub();
    const { result, rerender } = renderHook(() =>
      useModalController({ playing: true, bridgeRef: ref, onToggleCamera: vi.fn(), getLocation: () => 'ranch' }),
    );
    const { openModal, closeModal } = result.current;
    act(() => openModal({ type: 'inventory' }));
    rerender();
    expect(result.current.openModal).toBe(openModal);
    expect(result.current.closeModal).toBe(closeModal);
  });

  it('handles shortcuts only while playing and not from form fields', () => {
    const { ref } = bridgeStub();
    const onToggleCamera = vi.fn();
    const { result, rerender } = renderHook(
      ({ playing }) => useModalController({ playing, bridgeRef: ref, onToggleCamera, getLocation: () => 'ranch' }),
      { initialProps: { playing: false } },
    );
    act(() => void fireEvent.keyDown(window, { key: 'j' }));
    expect(result.current.modal).toBeNull();

    rerender({ playing: true });
    const input = document.createElement('input');
    document.body.appendChild(input);
    act(() => void fireEvent.keyDown(input, { key: 'j' }));
    expect(result.current.modal).toBeNull();
    input.remove();

    act(() => void fireEvent.keyDown(window, { key: 'v' }));
    expect(onToggleCamera).toHaveBeenCalledTimes(1);
    act(() => void fireEvent.keyDown(window, { key: 'Escape' }));
    expect(result.current.modal).toEqual({ type: 'pause' });
  });
});

describe('GUG-007 focus is preserved while a panel re-renders', () => {
  it('keeps focus where the player put it when game state changes under an open panel', () => {
    const onClose = vi.fn();
    const state = createInitialState();
    const { rerender } = render(<JournalPanel state={state} onClose={onClose} />);
    const tabs = screen.getAllByRole('tab');
    const target = tabs[tabs.length - 1]!;
    target.focus();
    expect(document.activeElement).toBe(target);

    rerender(<JournalPanel state={{ ...state, badges: [...state.badges] }} onClose={onClose} />);
    expect(document.activeElement).toBe(target);
  });
});
