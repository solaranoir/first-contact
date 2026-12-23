import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { worldMapFor } from '../content/index.ts';
import { createInitialState, withMissionStep } from '../domain/index.ts';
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

describe('V2/V3 Ranch environmental composition, characters & settings', () => {
  it('defines a hierarchical non-radial route network and V3 terrain/district dressing on Standing Wave Ranch', () => {
    const ranch = worldMapFor('ranch');
    const organic = ranch.terrain.organicPaths ?? [];
    expect(organic.length).toBeGreaterThanOrEqual(7);
    const courtyards = organic.filter((e) => e.kind === 'courtyard');
    const splines = organic.filter((e) => e.kind === 'spline');
    expect(courtyards.length).toBeGreaterThanOrEqual(3);
    expect(splines.length).toBeGreaterThanOrEqual(4);
    // Primary spine ~58, secondary equipment route ~44, garden ~34, radio service ~28
    for (const s of splines) {
      expect(s.width).toBeGreaterThanOrEqual(24);
      expect(s.width).toBeLessThanOrEqual(80);
    }
    const widths = splines.map((s) => s.width);
    expect(Math.max(...widths)).toBeGreaterThan(Math.min(...widths) + 15);
    // Scout's water bowl resides at the cabin homestead domestic yard, not central spawn
    const scoutBowl = ranch.objects.find((o) => o.id === 'ranch-scout-bowl');
    expect(scoutBowl).toBeDefined();
    expect(scoutBowl!.position.y).toBeLessThan(360);
    // Workshop worn maintenance apron & V3 terrain decals present
    expect(ranch.objects.some((o) => o.id === 'ranch-workshop-apron')).toBe(true);
    expect(ranch.objects.some((o) => o.id === 'ranch-sand-nw')).toBe(true);
    expect(ranch.objects.some((o) => o.id === 'ranch-gravel-nw')).toBe(true);
    expect(ranch.objects.some((o) => o.id === 'ranch-prints-gate')).toBe(true);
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
    expect([...objectiveInteractableIds(withMissionStep({ ...base }, 'prepare'))]).toEqual(['ranch-locker']);
    expect([...objectiveInteractableIds(withMissionStep({ ...base }, 'depart'))]).toEqual(['ranch-wayfarer']);
    expect([...objectiveInteractableIds(withMissionStep({ ...base, location: 'ranch' }, 'return'))]).toEqual(['ranch-workshop']);
    expect([...objectiveInteractableIds(withMissionStep({ ...base }, 'complete'))]).toEqual([]);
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
    expect(screen.getByTestId('hud-mission-title').textContent).toBe('Arrival at Standing Wave');
    expect(screen.queryByTestId('hud-step')).toBeNull();
    expect(screen.getByLabelText('Current mission log').textContent).not.toMatch(/Beat \d|\d+\s*\/\s*\d+/);
    expect(screen.getByTestId('hud-controls-guide').textContent).toContain('WASD / Arrows Move');

    fireEvent.click(screen.getByTestId('hud-camera-view-btn'));
    expect(onToggleView).toHaveBeenCalledTimes(1);

    // Beat 2+: Field Guide auto-collapses to keep the ranch uncluttered
    rerender(<GameHud {...baseProps} state={withMissionStep({ ...createInitialState() }, 'tune')} />);
    expect(screen.getByTestId('hud-controls-guide').textContent).not.toContain('WASD / Arrows Move');
  });

  it('upgrades Redshift Badlands to V3 native-resolution escarpments, calm ground, readable trails, and foreground framing', () => {
    const canyon = worldMapFor('canyon');
    expect(canyon.terrain.groundTexture?.assetId).toBe('art.canyon-v3-ground');
    expect(canyon.terrain.pathTexture?.assetId).toBe('art.canyon-v3-trail');
    expect((canyon.terrain.organicPaths ?? []).length).toBeGreaterThanOrEqual(6);

    // Every visual on canyon should use production art.* assets (no remaining placeholder.* visuals)
    const placeholderVisuals = canyon.objects.flatMap((o) =>
      o.visuals.filter((v) => v.assetId.startsWith('placeholder.')).map((v) => `${o.id}:${v.assetId}`),
    );
    expect(placeholderVisuals).toEqual([]);

    // Wayfarer uses non-circular soft-edged clearing + leg impressions + expedition scale (no Ranch concrete pad)
    const wayfarer = canyon.objects.find((o) => o.id === 'canyon-wayfarer');
    expect(wayfarer?.visuals.map((v) => v.assetId)).toEqual([
      'art.canyon-v3-clearing',
      'art.canyon-v2-leg-marks',
      'art.canyon-wayfarer-ship',
    ]);

    // Distracting non-interactive camps and upscaled modular B8 cliff strips are removed (Review §2, §5, §9)
    const allAssets = canyon.objects.flatMap((o) => o.visuals.map((v) => v.assetId));
    expect(allAssets).not.toContain('art.landing-pad');
    expect(allAssets).not.toContain('art.canyon-radio-camp');
    expect(allAssets).not.toContain('art.canyon-stargaze-camp');
    expect(allAssets).not.toContain('art.canyon-sat-relay');
    expect(allAssets).not.toContain('art.canyon-wind-vane');
    expect(allAssets.some((a) => a.startsWith('art.canyon-v2-cliff-'))).toBe(false);
    expect(allAssets).toContain('art.canyon-v3-escarpment-north');
    expect(allAssets).toContain('art.canyon-v3-escarpment-ridge');
    expect(allAssets).toContain('art.canyon-v4-cliff-junction-b');
    expect(allAssets).toContain('art.canyon-v4-pass-left');
    expect(allAssets).toContain('art.canyon-v4-pass-right');

    // Bespoke B9.07 southern & SE foreground framing occluders fade smoothly when Juno passes behind
    const occluders = canyon.objects.flatMap((o) => o.occlusion);
    expect(occluders.length).toBeGreaterThanOrEqual(3);
    expect(occluders.every((occ) => occ.behavior === 'fade-when-actor-behind')).toBe(true);
    expect(occluders.map((occ) => occ.visual?.assetId)).toContain('art.canyon-v4-fg-left');
    expect(occluders.map((occ) => occ.visual?.assetId)).toContain('art.canyon-v4-fg-right');

    // Bespoke B9.08 high-contrast survey antenna rigs + paired state visuals for flags, conduit, and Observatory Pass
    const north = canyon.objects.find((o) => o.id === 'survey-post-north');
    const ridge = canyon.objects.find((o) => o.id === 'survey-post-ridge');
    const basin = canyon.objects.find((o) => o.id === 'survey-post-basin');
    const conduit = canyon.objects.find((o) => o.id === 'canyon-buried-cable');
    const gate = canyon.objects.find((o) => o.id === 'canyon-observatory-gate');
    expect(north?.visuals.map((v) => v.assetId)).toContain('art.canyon-v4-rig-yagi');
    expect(ridge?.visuals.map((v) => v.assetId)).toContain('art.canyon-v4-rig-loop');
    expect(basin?.visuals.map((v) => v.assetId)).toContain('art.canyon-v4-rig-solar');
    expect(north?.visuals.map((v) => v.assetId)).toContain('art.canyon-flag-sampled');
    expect(conduit?.visuals.map((v) => v.assetId)).toEqual(['art.canyon-conduit-hidden', 'art.canyon-conduit-exposed']);
    expect(gate?.visuals.map((v) => v.assetId)).toEqual(['art.canyon-pass-locked', 'art.canyon-pass-active']);
  });
});
