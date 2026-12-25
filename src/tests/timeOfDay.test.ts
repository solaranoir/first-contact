import { describe, expect, it } from 'vitest';
import { TIMES_OF_DAY, TIME_OF_DAY_LABELS, TIME_OF_DAY_SETTINGS } from '../content/timeOfDay.ts';
import {
  DAY_LENGTH_S,
  DAY_PHASES,
  TRANSITION_S,
  WASHES,
  WASH_DEPTH,
  boostFor,
  lightingAt,
  liftedDepth,
  skyLit,
} from '../game/rendering/lighting.ts';
import { GameSettingsSchema, createDefaultSettings } from '../persistence/settingsRepository.ts';
import { LAYER_BASE, PROMPT_DEPTH } from '../world/index.ts';

/** GUG-053: time-of-day lighting. */

describe('GUG-053 time of day', () => {
  it('defaults to day, the designed look, and an unknown stored value falls back to it', () => {
    expect(createDefaultSettings().timeOfDay).toBe('day');
    expect(GameSettingsSchema.parse({ timeOfDay: 'night' }).timeOfDay).toBe('night');
    expect(GameSettingsSchema.parse({ timeOfDay: 'teatime' }).timeOfDay).toBe('day');
    expect(WASHES.day.alpha).toBe(0);
    expect(lightingAt('day', 0, 'ranch').wash.alpha).toBe(0);
  });

  it('has dawn, day, sunset and night, each labelled, plus a passing day', () => {
    expect([...TIMES_OF_DAY].sort()).toEqual(['dawn', 'day', 'night', 'sunset']);
    for (const t of TIME_OF_DAY_SETTINGS) expect(TIME_OF_DAY_LABELS[t]).toBeTruthy();
    // Night is the strongest wash and the brightest lamps; dawn and sunset sit between.
    expect(WASHES.night.alpha).toBeGreaterThan(WASHES.sunset.alpha);
    expect(WASHES.night.glowBoost).toBeGreaterThan(WASHES.dawn.glowBoost);
    // Sunset is warm (red over blue), dawn cool (blue over red).
    const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255] as const;
    expect(rgb(WASHES.sunset.color)[0]).toBeGreaterThan(rgb(WASHES.sunset.color)[2]);
    expect(rgb(WASHES.dawn.color)[2]).toBeGreaterThan(rgb(WASHES.dawn.color)[0]);
  });

  it('lights only the sky-lit maps; the observatory is lamp-lit indoors', () => {
    expect(skyLit('ranch')).toBe(true);
    expect(skyLit('canyon')).toBe(true);
    expect(skyLit('observatory')).toBe(false);
    expect(lightingAt('night', 0, 'observatory')).toEqual({ time: 'day', wash: WASHES.day });
  });

  it('keeps interaction cues readable: markers lift above the wash, below lamps and prompts', () => {
    for (const base of [LAYER_BASE['world-object'], LAYER_BASE['world-object'] + 960.5, LAYER_BASE['ground-detail'] + 400]) {
      expect(liftedDepth(base)).toBeGreaterThan(WASH_DEPTH);
      expect(liftedDepth(base)).toBeLessThan(LAYER_BASE.atmosphere);
      expect(liftedDepth(base)).toBeLessThan(PROMPT_DEPTH);
    }
    // Markers keep their order among themselves.
    expect(liftedDepth(1200.5)).toBeLessThan(liftedDepth(1300.5));
    // The wash covers every world layer, foreground occluders included.
    expect(WASH_DEPTH).toBeGreaterThan(LAYER_BASE.foreground + 960);
  });

  it('boosts small lamps fully and large halos only a little', () => {
    expect(boostFor(4, 2)).toBe(2);
    expect(boostFor(15, 2)).toBe(1.25);
    expect(boostFor(15, 1)).toBe(1);
  });

  it('runs a passing day of 24 minutes, starting in the morning, easing between phases', () => {
    expect(DAY_LENGTH_S).toBe(24 * 60);
    expect(DAY_PHASES.map((p) => p.time)).toEqual(['dawn', 'day', 'sunset', 'night']);
    expect(lightingAt('passing', 0, 'ranch').time).toBe('day');
    expect(lightingAt('passing', 0, 'ranch').wash.alpha).toBe(0);
    // Play starts TRANSITION_S into day; day lasts 600 s, then sunset eases in, then holds.
    const dayLeft = 600 - TRANSITION_S;
    expect(lightingAt('passing', dayLeft - 1, 'ranch').time).toBe('day');
    const easing = lightingAt('passing', dayLeft + TRANSITION_S / 2, 'ranch').wash;
    expect(easing.alpha).toBeGreaterThan(0);
    expect(easing.alpha).toBeLessThan(WASHES.sunset.alpha);
    expect(lightingAt('passing', dayLeft + 60, 'ranch')).toEqual({ time: 'sunset', wash: WASHES.sunset });
    expect(lightingAt('passing', dayLeft + 120 + 60, 'ranch')).toEqual({ time: 'night', wash: WASHES.night });
    // Then dawn, then day again: it loops.
    expect(lightingAt('passing', dayLeft + 720 + 60, 'ranch').time).toBe('dawn');
    expect(lightingAt('passing', DAY_LENGTH_S, 'ranch')).toEqual(lightingAt('passing', 0, 'ranch'));
  });

  it('never jumps: a passing day changes by at most a little each frame', () => {
    let prev = lightingAt('passing', 0, 'ranch').wash.alpha;
    for (let s = 0; s <= DAY_LENGTH_S * 2; s += 1 / 30) {
      const a = lightingAt('passing', s, 'ranch').wash.alpha;
      expect(Math.abs(a - prev)).toBeLessThan(0.01);
      prev = a;
    }
  });
});
