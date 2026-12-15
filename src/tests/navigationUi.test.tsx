import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../domain/index.ts';
import { NAVIGATION_MESSAGES, failureMessage } from '../game/navigation/navigationMessages.ts';
import { SETTINGS_KEY, createDefaultSettings, createSettingsRepository } from '../persistence/settingsRepository.ts';
import type { StorageLike } from '../persistence/saveRepository.ts';
import { GameHud } from '../ui/GameHud.tsx';
import { AreaDirectoryPanel } from '../ui/panels/AreaDirectoryPanel.tsx';
import { PauseSettingsPanel } from '../ui/panels/PauseSettingsPanel.tsx';

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => cleanup());

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

describe('GUG-001 navigation preference', () => {
  it('defaults to direct-access travel, including for settings saved before GUG-001', () => {
    const storage = memoryStorage();
    // A v1.0 settings payload has no landmarkTravel field.
    storage.setItem(SETTINGS_KEY, JSON.stringify({ muted: true, reducedMotion: false }));
    const repo = createSettingsRepository(storage);
    expect(repo.load().landmarkTravel).toBe('direct');
    expect(repo.load().muted).toBe(true);
    expect(createDefaultSettings().landmarkTravel).toBe('direct');
  });

  it('persists the guided preference across sessions', () => {
    const storage = memoryStorage();
    const repo = createSettingsRepository(storage);
    expect(repo.save({ ...repo.load(), landmarkTravel: 'guided' })).toBe(true);
    expect(createSettingsRepository(storage).load().landmarkTravel).toBe('guided');
  });

  it('is a keyboard-operable select in Settings', () => {
    const onUpdate = vi.fn();
    const settings = createDefaultSettings();
    render(
      <PauseSettingsPanel inGame={false} state={createInitialState()} settings={settings} onUpdateSettings={onUpdate} onClose={vi.fn()} />,
    );
    const select = screen.getByLabelText('Landmark Directory Travel');
    expect((select as HTMLSelectElement).value).toBe('direct');
    fireEvent.change(select, { target: { value: 'guided' } });
    expect(onUpdate).toHaveBeenCalledWith({ ...settings, landmarkTravel: 'guided' });
  });
});

describe('GUG-001 landmark directory', () => {
  it('uses the saved mode for the primary action and keeps the other mode one button away', () => {
    const onSelect = vi.fn();
    render(<AreaDirectoryPanel state={createInitialState()} travelMode="direct" onSelectLandmark={onSelect} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId('landmark-go-ranch-radio'));
    expect(onSelect).toHaveBeenLastCalledWith('ranch-radio', 'direct');
    fireEvent.click(screen.getByTestId('landmark-guided-ranch-radio'));
    expect(onSelect).toHaveBeenLastCalledWith('ranch-radio', 'guided');
    expect(screen.getByRole('button', { name: 'Walk to Ranch Radio Console' })).toBeTruthy();
  });

  it('offers direct access from every row when guided is the default', () => {
    const onSelect = vi.fn();
    render(<AreaDirectoryPanel state={createInitialState()} travelMode="guided" onSelectLandmark={onSelect} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId('landmark-go-ranch-locker'));
    expect(onSelect).toHaveBeenLastCalledWith('ranch-locker', 'guided');
    fireEvent.click(screen.getByTestId('landmark-direct-ranch-locker'));
    expect(onSelect).toHaveBeenLastCalledWith('ranch-locker', 'direct');
    expect(screen.getByTestId('landmark-travel-mode').textContent).toContain('Guided walk');
  });
});

describe('GUG-001 guided travel HUD', () => {
  const hudProps = () => ({
    state: createInitialState(),
    settings: createDefaultSettings(),
    nearby: null,
    banner: null,
    onDismissBanner: vi.fn(),
    onInteract: vi.fn(),
    onOpenJournal: vi.fn(),
    onOpenMap: vi.fn(),
    onOpenInventory: vi.fn(),
    onOpenDirectory: vi.fn(),
    onOpenPause: vi.fn(),
    onVirtualInput: vi.fn(),
  });

  it('shows the destination in text with an explicit Stop control', () => {
    const onCancel = vi.fn();
    render(<GameHud {...hudProps()} guidedTravel={{ targetName: 'Ranch Radio' }} onCancelTravel={onCancel} />);
    expect(screen.getByTestId('hud-guided-travel').textContent).toContain('Walking to Ranch Radio');
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('shows nothing when no guided travel is active', () => {
    render(<GameHud {...hudProps()} />);
    expect(screen.queryByTestId('hud-guided-travel')).toBeNull();
  });
});

describe('GUG-001 navigation messages', () => {
  it('maps every failure to concise player-facing text', () => {
    const ground = { kind: 'ground', guided: false } as const;
    expect(failureMessage('unreachable', ground)).toBe(NAVIGATION_MESSAGES.noRoute);
    expect(failureMessage('outside-map', ground)).toBe(NAVIGATION_MESSAGES.noRoute);
    expect(failureMessage('blocked-destination', ground)).toBe(NAVIGATION_MESSAGES.approach);
    expect(failureMessage('stalled', ground)).toBe(NAVIGATION_MESSAGES.blocked);
    expect(failureMessage('unreachable', { kind: 'interaction', interactionId: 'x', guided: true })).toBe(NAVIGATION_MESSAGES.landmark);
  });
});
