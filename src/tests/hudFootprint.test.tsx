import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, type GameState } from '../domain/index.ts';
import {
  BESIDE_DISTANCE,
  CompanionStatusTracker,
  RECOVERY_SHOW_SECONDS,
  STATUS_HOLD_SECONDS,
  rawCompanionStatus,
} from '../game/companion/companionStatus.ts';
import { createDefaultSettings } from '../persistence/settingsRepository.ts';
import { GameHud } from '../ui/GameHud.tsx';
import { companionStatusLabel } from '../ui/companionLabel.ts';

afterEach(() => cleanup());

const FRAME = 1 / 60;

describe('GUG-057 companion status', () => {
  it('reads Scout as beside, following or catching up', () => {
    expect(rawCompanionStatus('idle', 10, false)).toBe('beside');
    expect(rawCompanionStatus('direct', BESIDE_DISTANCE, false)).toBe('beside');
    expect(rawCompanionStatus('direct', 40, true)).toBe('following');
    expect(rawCompanionStatus('trail', BESIDE_DISTANCE + 1, false)).toBe('following');
    expect(rawCompanionStatus('route', 400, true)).toBe('following');
    expect(rawCompanionStatus('stuck', 20, false)).toBe('catching-up');
  });

  it('reports a change only after it holds, so the HUD does not flicker', () => {
    const t = new CompanionStatusTracker();
    expect(t.status).toBe('beside');
    // A brief stretch apart is ignored.
    for (let s = 0; s < STATUS_HOLD_SECONDS / 2; s += FRAME) expect(t.update('direct', 200, true, false, FRAME)).toBeNull();
    for (let s = 0; s < 1; s += FRAME) expect(t.update('idle', 20, false, false, FRAME)).toBeNull();
    expect(t.status).toBe('beside');
    // A sustained one is reported once.
    const reports: string[] = [];
    for (let s = 0; s < 2; s += FRAME) {
      const r = t.update('trail', 200, true, false, FRAME);
      if (r) reports.push(r);
    }
    expect(reports).toEqual(['following']);
  });

  it('shows catching up at once on a relocation, for a moment, then settles', () => {
    const t = new CompanionStatusTracker();
    expect(t.update('idle', 20, false, true, FRAME)).toBe('catching-up');
    for (let s = FRAME; s < RECOVERY_SHOW_SECONDS - FRAME; s += FRAME) expect(t.update('idle', 20, false, false, FRAME)).toBeNull();
    const reports: string[] = [];
    for (let s = 0; s < 2; s += FRAME) {
      const r = t.update('idle', 20, false, false, FRAME);
      if (r) reports.push(r);
    }
    expect(reports).toEqual(['beside']);
  });

  it('labels the status in words, with the story status during Scout’s Lead', () => {
    expect(companionStatusLabel('beside', 'tune')).toBe('At your side');
    expect(companionStatusLabel('following', 'survey')).toBe('Following');
    expect(companionStatusLabel('catching-up', 'survey')).toBe('Catching up');
    expect(companionStatusLabel('beside', 'companion')).toBe('Has picked up a scent');
    expect(companionStatusLabel('catching-up', 'companion')).toBe('Catching up');
  });
});

describe('GUG-057 HUD', () => {
  const props = (state: GameState = createInitialState()) => ({
    state,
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

  it('keeps the objective, every tool and the companion’s name and status', () => {
    const state = { ...createInitialState(), dogName: 'Pip' };
    render(<GameHud {...props(state)} companionStatus="following" />);
    expect(screen.getByTestId('hud-objective').textContent).toMatch(/\w/);
    expect(screen.getByTestId('hud-companion').textContent).toBe('Pip · Following');
    for (const id of ['hud-landmarks-btn', 'hud-journal-btn', 'hud-map-btn', 'hud-inventory-btn', 'hud-pause-btn']) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
  });

  it('keeps the keyboard shortcut in each tool’s accessible name', () => {
    render(<GameHud {...props()} />);
    expect(screen.getByTestId('hud-journal-btn').textContent).toBe('Journal [J]');
    expect(screen.getByTestId('hud-pause-btn').textContent).toBe('Pause [Esc]');
  });
});
