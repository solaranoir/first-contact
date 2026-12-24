import { describe, expect, it, vi } from 'vitest';
import { FOLEY, FOOTSTEP_VARIANT_COUNT, PANEL_FOLEY, STRIDE, StrideCounter, footstep, nextVariant, surfaceFor } from '../audio/foley.ts';
import { feedbackForEvent } from '../app/session/domainFeedback.ts';
import { createInitialState } from '../domain/index.ts';

/** GUG-071: footsteps and equipment cues. */

class Param { setValueAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} }
class Src {
  frequency = new Param();
  buffer: unknown = null;
  type = 'sine';
  connect() {}
  disconnect() {}
  start() {}
  stop() {}
  addEventListener() {}
}
const filters: { frequency: number }[] = [];
const ctx = {
  sampleRate: 1000,
  createBuffer: (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
  createBufferSource: () => new Src(),
  createOscillator: () => new Src(),
  createGain: () => ({ gain: new Param(), connect() {}, disconnect() {} }),
  createBiquadFilter: () => {
    const f = { frequency: 0, type: 'lowpass', Q: new Param(), connect() {}, disconnect() {} };
    const param = { setValueAtTime: (v: number) => { f.frequency = v; } };
    filters.push(f);
    return { ...f, frequency: param, get value() { return f.frequency; } };
  },
} as unknown as BaseAudioContext;
const out = { connect() {} } as unknown as AudioNode;

describe('GUG-071 footsteps', () => {
  it('uses each territory’s ground', () => {
    expect(surfaceFor('ranch')).toBe('dirt');
    expect(surfaceFor('canyon')).toBe('gravel');
    expect(surfaceFor('observatory')).toBe('grating');
  });

  it('lands a foot once per stride, Scout more often, and ignores jumps', () => {
    const player = new StrideCounter(STRIDE.player);
    let steps = 0;
    for (let i = 0; i < 30; i += 1) if (player.add(3)) steps += 1; // 90 units
    expect(steps).toBe(3);
    expect(player.add(500)).toBe(false);
    const scout = new StrideCounter(STRIDE.scout);
    let paws = 0;
    for (let i = 0; i < 30; i += 1) if (scout.add(3)) paws += 1;
    expect(paws).toBeGreaterThan(steps);
    expect(player.add(0)).toBe(false);
  });

  it('never repeats the same variant twice running, and uses them all', () => {
    let previous = -1;
    const seen = new Set<number>();
    for (let i = 0; i < 400; i += 1) {
      const v = nextVariant(previous, FOOTSTEP_VARIANT_COUNT);
      expect(v).not.toBe(previous);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(FOOTSTEP_VARIANT_COUNT);
      seen.add(v);
      previous = v;
    }
    expect(seen.size).toBe(FOOTSTEP_VARIANT_COUNT);
  });

  it('varies pitch on every step, and Scout’s paws are higher and lighter', () => {
    const random = vi.fn().mockReturnValueOnce(0).mockReturnValueOnce(0.5).mockReturnValueOnce(1).mockReturnValueOnce(0.5);
    filters.length = 0;
    footstep(ctx, out, 0, 'dirt', 'player', 0, random);
    footstep(ctx, out, 0, 'dirt', 'player', 0, random);
    const [a, b] = filters.map((f) => f.frequency);
    expect(a).not.toBe(b);
    expect(Math.abs(a! / b! - 1)).toBeLessThanOrEqual(0.07);
    filters.length = 0;
    footstep(ctx, out, 0, 'dirt', 'scout', 0, () => 0.5);
    footstep(ctx, out, 0, 'dirt', 'player', 0, () => 0.5);
    expect(filters[0]!.frequency).toBeGreaterThan(filters[1]!.frequency);
  });

  it('makes sound sources for every surface, walker and variant', () => {
    for (const surface of ['dirt', 'gravel', 'grating'] as const) {
      for (const walker of ['player', 'scout'] as const) {
        for (let v = 0; v < FOOTSTEP_VARIANT_COUNT; v += 1) expect(footstep(ctx, out, 0, surface, walker, v).length).toBeGreaterThan(0);
      }
    }
  });
});

describe('GUG-071 equipment cues', () => {
  it('has a cue for each piece of equipment', () => {
    for (const cue of Object.values(FOLEY)) expect(cue(ctx, out, 0).length).toBeGreaterThan(0);
    expect(PANEL_FOLEY).toEqual({ locker: 'latch', inventory: 'fabric', workshop: 'toolbox' });
  });

  it('fitting the fuse, the cable and throwing the switch each sound different', () => {
    const state = createInitialState();
    expect(feedbackForEvent({ type: 'POWER_PART_INSTALLED', part: 'fuse' }, state).sound).toBe('fuseSeat');
    expect(feedbackForEvent({ type: 'POWER_PART_INSTALLED', part: 'cable' }, state).sound).toBe('cableUncoil');
    expect(feedbackForEvent({ type: 'POWER_SWITCH_CHANGED', closed: true, powered: false }, state).sound).toBe('machinery');
    expect(feedbackForEvent({ type: 'POWER_SWITCH_CHANGED', closed: true, powered: true }, state).sound).toBeUndefined();
  });
});
