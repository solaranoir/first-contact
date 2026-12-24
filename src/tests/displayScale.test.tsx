import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyDisplayScale } from '../app/settings/useDisplayScale.ts';
import { createInitialState } from '../domain/index.ts';
import {
  createDefaultSettings,
  createSettingsRepository,
  GameSettingsSchema,
  HUD_SCALES,
  SETTINGS_KEY,
  TEXT_SCALES,
} from '../persistence/settingsRepository.ts';
import type { StorageLike } from '../persistence/saveRepository.ts';
import { PauseSettingsPanel } from '../ui/panels/PauseSettingsPanel.tsx';

afterEach(() => cleanup());

function memoryStorage(initial: Record<string, string> = {}): StorageLike {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  } as StorageLike;
}

describe('GUG-065 text and HUD size settings', () => {
  it('default to standard size, so existing saved settings need no migration', () => {
    expect(createDefaultSettings()).toMatchObject({ textScale: 1, hudScale: 1 });
    const old = GameSettingsSchema.parse({ muted: true, cameraView: 'overview' });
    expect(old).toMatchObject({ muted: true, cameraView: 'overview', textScale: 1, hudScale: 1 });
  });

  it('offer a fixed set of sizes, from standard to half again as large', () => {
    expect(TEXT_SCALES).toEqual([1, 1.15, 1.3, 1.5]);
    expect(HUD_SCALES).toEqual([0.85, 1, 1.15, 1.3]);
    for (const textScale of TEXT_SCALES) expect(GameSettingsSchema.parse({ textScale }).textScale).toBe(textScale);
    for (const hudScale of HUD_SCALES) expect(GameSettingsSchema.parse({ hudScale }).hudScale).toBe(hudScale);
  });

  it('fall back to standard for an unknown stored size without losing the other settings', () => {
    const repo = createSettingsRepository(
      memoryStorage({ [SETTINGS_KEY]: JSON.stringify({ muted: true, textScale: 9, hudScale: 'huge' }) }),
    );
    expect(repo.load()).toMatchObject({ muted: true, textScale: 1, hudScale: 1 });
  });

  it('are saved and loaded with the other settings', () => {
    const storage = memoryStorage();
    const repo = createSettingsRepository(storage);
    repo.save({ ...createDefaultSettings(), textScale: 1.3, hudScale: 0.85 });
    expect(createSettingsRepository(storage).load()).toMatchObject({ textScale: 1.3, hudScale: 0.85 });
  });
});

describe('GUG-065 applying the sizes', () => {
  it("scales the root font size as a percentage of the browser's own, and sets the HUD size", () => {
    const root = document.createElement('html');
    applyDisplayScale(root, { textScale: 1.3, hudScale: 1.15 });
    expect(root.style.fontSize).toBe('130%');
    expect(root.style.getPropertyValue('--hud-scale')).toBe('1.15');
    expect(root.dataset.uiEnlarged).toBe('true');

    applyDisplayScale(root, { textScale: 1, hudScale: 1 });
    expect(root.style.fontSize).toBe('');
    expect(root.dataset.uiEnlarged).toBe('false');

    applyDisplayScale(root, { textScale: 1, hudScale: 0.85 });
    expect(root.dataset.uiEnlarged).toBe('false');
  });
});

describe('GUG-065 Settings controls', () => {
  it('lists every size with standard marked, and reports the choice', () => {
    const onUpdate = vi.fn();
    const settings = createDefaultSettings();
    render(
      <PauseSettingsPanel inGame state={createInitialState()} settings={settings} onUpdateSettings={onUpdate} onClose={() => {}} />,
    );
    const text = screen.getByLabelText('Text Size') as HTMLSelectElement;
    const hud = screen.getByLabelText('HUD Size') as HTMLSelectElement;
    expect([...text.options].map((o) => o.textContent)).toEqual(['100% (Standard)', '115%', '130%', '150%']);
    expect([...hud.options].map((o) => o.textContent)).toEqual(['85% (Compact)', '100% (Standard)', '115%', '130%']);

    fireEvent.change(text, { target: { value: '1.5' } });
    expect(onUpdate).toHaveBeenLastCalledWith({ ...settings, textScale: 1.5 });
    fireEvent.change(hud, { target: { value: '0.85' } });
    expect(onUpdate).toHaveBeenLastCalledWith({ ...settings, hudScale: 0.85 });
  });
});
