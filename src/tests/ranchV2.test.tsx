import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WORLD_MAPS } from '../content/index.ts';
import { createInitialState } from '../domain/index.ts';
import { objectiveInteractableIds } from '../world/index.ts';
import {
  SETTINGS_KEY,
  createDefaultSettings,
  createSettingsRepository,
} from '../persistence/settingsRepository.ts';
import type { StorageLike } from '../persistence/saveRepository.ts';
import { GameHud } from '../ui/GameHud.tsx';

afterEach(() => cleanup());

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

describe('V2 Ranch environmental composition & settings', () => {
  it('defines organic curved footpaths and cozy courtyard on Standing Wave Ranch', () => {
    const ranch = WORLD_MAPS.ranch;
    const organic = ranch.terrain.organicPaths ?? [];
    expect(organic.length).toBeGreaterThanOrEqual(6);
    const courtyards = organic.filter((e) => e.kind === 'courtyard');
    const splines = organic.filter((e) => e.kind === 'spline');
    expect(courtyards.length).toBeGreaterThanOrEqual(1);
    expect(splines.length).toBeGreaterThanOrEqual(5);
    // Primary paths ~62-68, secondary ~40-44 (never oversized 160+ highways)
    for (const s of splines) {
      expect(s.width).toBeGreaterThanOrEqual(32);
      expect(s.width).toBeLessThanOrEqual(80);
    }
  });

  it('defaults cameraView to closeup (1.5x) and persistentLabels to false, preserving pre-V2 settings', () => {
    const storage = memoryStorage();
    storage.setItem(SETTINGS_KEY, JSON.stringify({ muted: true }));
    const repo = createSettingsRepository(storage);
    const loaded = repo.load();
    expect(loaded.muted).toBe(true);
    expect(loaded.cameraView).toBe('closeup');
    expect(loaded.persistentLabels).toBe(false);

    repo.save({ ...loaded, cameraView: 'overview', persistentLabels: true });
    const reloaded = createSettingsRepository(storage).load();
    expect(reloaded.cameraView).toBe('overview');
    expect(reloaded.persistentLabels).toBe(true);
  });

  it('highlights the active mission objective interactable across mission steps', () => {
    const base = createInitialState();
    expect([...objectiveInteractableIds(base)]).toEqual(['ranch-radio']);
    expect([...objectiveInteractableIds({ ...base, step: 'prepare' })]).toEqual(['ranch-locker']);
    expect([...objectiveInteractableIds({ ...base, step: 'depart' })]).toEqual(['ranch-wayfarer']);
    expect([...objectiveInteractableIds({ ...base, step: 'return', location: 'ranch' })]).toEqual(['ranch-workshop']);
    expect([...objectiveInteractableIds({ ...base, step: 'complete' })]).toEqual([]);
  });

  it('renders Frontier Field Instrument HUD with Overview toggle and collapsible Field Guide', () => {
    const onToggleView = vi.fn();
    const baseProps = {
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
      onToggleCameraView: onToggleView,
      onVirtualInput: vi.fn(),
    };

    // Beat 1: Field Guide starts expanded
    const { rerender } = render(<GameHud {...baseProps} state={createInitialState()} />);
    expect(screen.getByTestId('hud-location').textContent).toBe('Standing Wave Ranch');
    expect(screen.getByTestId('hud-step').textContent).toContain('Beat 1/12');
    expect(screen.getByTestId('hud-controls-guide').textContent).toContain('WASD / Arrows Move');

    fireEvent.click(screen.getByTestId('hud-camera-view-btn'));
    expect(onToggleView).toHaveBeenCalledTimes(1);

    // Beat 2+: Field Guide auto-collapses to keep the ranch uncluttered
    rerender(<GameHud {...baseProps} state={{ ...createInitialState(), step: 'tune' }} />);
    expect(screen.getByTestId('hud-controls-guide').textContent).not.toContain('WASD / Arrows Move');
  });
});
