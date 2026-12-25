import { describe, expect, it } from 'vitest';
import { shortcutFor } from '../app/modals/shortcuts.ts';
import { zoomedSettings } from '../app/settings/useSettingsController.ts';
import { WORLD_MAPS } from '../content/maps/index.ts';
import { MAX_FOLLOW_ZOOM, coverZoom, followZoom, steppedZoom } from '../game/camera/cameraModes.ts';
import { CAMERA_ZOOMS, GameSettingsSchema, createDefaultSettings } from '../persistence/settingsRepository.ts';
import { zoomLabel } from '../ui/cameraZoom.ts';

/** GUG-068: bounded camera zoom. */

const VIEWS = [
  [960, 600],
  [1280, 720],
  [1920, 1080],
  [2560, 1440],
  [390, 844],
] as const;

describe('GUG-068 camera zoom', () => {
  it('defaults to the designed zoom, and an unknown stored value falls back to it', () => {
    expect(createDefaultSettings().cameraZoom).toBe(1);
    expect(GameSettingsSchema.parse({ cameraZoom: 1.15 }).cameraZoom).toBe(1.15);
    expect(GameSettingsSchema.parse({ cameraZoom: 7 }).cameraZoom).toBe(1);
    expect(GameSettingsSchema.parse({}).cameraZoom).toBe(1);
  });

  it('never shows more than the designed framing: inside the map wherever the designed zoom is', () => {
    for (const map of Object.values(WORLD_MAPS)) {
      for (const [w, h] of VIEWS) {
        const designed = map.camera.explorationZoom;
        const { width, height } = map.bounds;
        const designedFits = w / designed <= width && h / designed <= height;
        for (const choice of CAMERA_ZOOMS) {
          const z = followZoom(designed, choice, w, h, width, height);
          // Never wider than designed, unless the designed view already overflows (then it stays put).
          expect(z).toBeGreaterThanOrEqual(Math.min(designed, coverZoom(w, h, width, height)) - 1e-9);
          if (designedFits) {
            expect(w / z).toBeLessThanOrEqual(width + 1e-9);
            expect(h / z).toBeLessThanOrEqual(height + 1e-9);
          }
          if (choice < 1) expect(z).toBeGreaterThanOrEqual(Math.min(designed, coverZoom(w, h, width, height)) - 1e-9);
        }
      }
    }
  });

  it('keeps a map smaller than the window at its authored zoom when zooming out', () => {
    // Observatory (960 × 768) in a 1280 × 720 window: designed 1×, unchanged; zoom in still works.
    expect(followZoom(1, 0.8, 1280, 720, 960, 768)).toBe(1);
    expect(followZoom(1, 1, 1280, 720, 960, 768)).toBe(1);
    expect(followZoom(1, 1.3, 1280, 720, 960, 768)).toBe(1.3);
  });

  it('applies the choice on top of the map’s own zoom, capped, unless covering the view needs more', () => {
    // Ranch: designed at 1.5×, room to spare in a 1280×720 window.
    expect(followZoom(1.5, 1, 1280, 720, 1280, 960)).toBe(1.5);
    expect(followZoom(1.5, 1.3, 1280, 720, 1280, 960)).toBeCloseTo(1.95);
    expect(followZoom(1.5, 1.5, 1280, 720, 1280, 960)).toBeCloseTo(2.25);
    expect(followZoom(2, 1.5, 1280, 720, 1280, 960)).toBe(MAX_FOLLOW_ZOOM);
    // Wider than the map allows: held at the zoom that just covers the window.
    expect(followZoom(1.5, 0.8, 1280, 720, 1280, 960)).toBeCloseTo(1.2);
    expect(followZoom(1, 0.8, 1280, 720, 1280, 960)).toBe(1);
    // Designed wider than the window allows: zooming in past the cap is never forced.
    expect(followZoom(1, 1.5, 3000, 1000, 1000, 1000)).toBe(1.5);
    expect(coverZoom(1280, 720, 960, 768)).toBeCloseTo(1.3333, 3);
  });

  it('gives the observatory a wall-steel backdrop beyond its edge (owner decision), not the dark cliff colour', () => {
    const observatory = WORLD_MAPS.observatory!;
    expect(observatory.camera.backdrop).toBe('#3B4342');
    expect(observatory.camera.backdrop).not.toBe(observatory.terrain.palette.cliff);
  });

  it('steps in and out, staying at the ends', () => {
    expect(steppedZoom(CAMERA_ZOOMS, 1, 1)).toBe(1.15);
    expect(steppedZoom(CAMERA_ZOOMS, 1, -1)).toBe(0.9);
    expect(steppedZoom(CAMERA_ZOOMS, 1.5, 1)).toBe(1.5);
    expect(steppedZoom(CAMERA_ZOOMS, 0.8, -1)).toBe(0.8);
  });

  it('zooming from Overview returns to Close-up first; otherwise it steps', () => {
    const base = createDefaultSettings();
    expect(zoomedSettings({ ...base, cameraView: 'overview' }, 1)).toMatchObject({ cameraView: 'closeup', cameraZoom: 1 });
    expect(zoomedSettings(base, 1).cameraZoom).toBe(1.15);
    expect(zoomedSettings(base, -1).cameraZoom).toBe(0.9);
  });

  it('- and + zoom from the world and contextual panels, never from a modal or a letter key', () => {
    expect(shortcutFor('=', null, 'ranch')).toEqual({ kind: 'zoom', direction: 1 });
    expect(shortcutFor('+', null, 'observatory')).toEqual({ kind: 'zoom', direction: 1 });
    expect(shortcutFor('-', null, 'canyon')).toEqual({ kind: 'zoom', direction: -1 });
    expect(shortcutFor('_', { type: 'journal' }, 'ranch')).toEqual({ kind: 'zoom', direction: -1 });
    expect(shortcutFor('=', { type: 'pause' }, 'ranch')).toBeNull();
  });

  it('labels each step in words, not only a number', () => {
    expect(CAMERA_ZOOMS.map(zoomLabel)).toEqual([
      'Wider (80%)',
      'Wider (90%)',
      'Designed (100%)',
      'Closer (115%)',
      'Closer (130%)',
      'Closer (150%)',
    ]);
  });
});
