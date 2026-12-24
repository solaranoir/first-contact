import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ANSWER,
  ANSWER_OPEN,
  ARRANGEMENTS,
  BAR_EIGHTHS,
  CROSSFADE_S,
  EIGHTH_S,
  MOTIF,
  MUSIC_KEYS,
  MusicEngine,
  NOTE,
  SCALE_HZ,
  musicFor,
} from '../audio/music.ts';

/** GUG-075: location-aware music from the "Standing Wave" theme. */

class Param {
  value = 1;
  events: string[] = [];
  setValueAtTime(v: number) { this.value = v; }
  linearRampToValueAtTime(v: number) { this.value = v; this.events.push(`ramp:${v}`); }
  exponentialRampToValueAtTime(v: number) { this.value = v; }
  setTargetAtTime(v: number) { this.value = v; }
  cancelScheduledValues() {}
}
class Node {
  targets: unknown[] = [];
  connect(t: unknown) { this.targets.push(t); }
  disconnect() { this.targets = []; }
}
class Osc extends Node {
  frequency = new Param();
  type = 'sine';
  startAt = 0;
  start(t: number) { this.startAt = t; }
  stop() {}
}
class Ctx {
  state = 'running';
  currentTime = 0;
  oscillators: Osc[] = [];
  createGain() { return Object.assign(new Node(), { gain: new Param() }); }
  createBiquadFilter() { return Object.assign(new Node(), { type: 'lowpass', frequency: new Param(), Q: new Param() }); }
  createOscillator() { const o = new Osc(); this.oscillators.push(o); return o; }
}

function engine(canSchedule = () => true) {
  const ctx = new Ctx();
  const bus = new Node();
  const music = new MusicEngine(ctx as unknown as BaseAudioContext, bus as unknown as AudioNode, { canSchedule, track: () => {} });
  return { ctx, music };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('GUG-075 theme', () => {
  const span = (notes: readonly (readonly [number, number, number])[]) => Math.max(...notes.map(([t, , l]) => t + l));

  it('the motif and its answers are 4 bars each, in D major pentatonic plus the C natural', () => {
    expect(span(MOTIF)).toBe(4 * BAR_EIGHTHS);
    expect(span(ANSWER) - 24).toBe(4 * BAR_EIGHTHS);
    expect(span(ANSWER_OPEN) - 24).toBe(4 * BAR_EIGHTHS);
    for (const [, f] of [...MOTIF, ...ANSWER]) expect(SCALE_HZ).toContain(f);
    expect(MOTIF.map(([, f]) => f)).toEqual([NOTE.D4, NOTE.A4, NOTE.B4, NOTE.A4, NOTE.Fs4, NOTE.E4, NOTE.Fs4, NOTE.A4]);
  });

  it('Reconnect resolves to D; Isolate rests on the C natural, at equal length', () => {
    expect(ANSWER.at(-2)?.[1]).toBe(NOTE.C4);
    expect(ANSWER.at(-1)?.[1]).toBe(NOTE.D4);
    expect(ANSWER_OPEN.at(-1)?.[1]).toBe(NOTE.C4);
    expect(ARRANGEMENTS['ending-reconnect'].length).toBe(ARRANGEMENTS['ending-isolate'].length);
    expect(ARRANGEMENTS['ending-reconnect'].melody.length).toBe(ARRANGEMENTS['ending-isolate'].melody.length + 2);
  });

  it('every arrangement loops in whole bars and its notes fit inside the loop', () => {
    for (const key of MUSIC_KEYS) {
      const a = ARRANGEMENTS[key];
      expect(a.length % BAR_EIGHTHS).toBe(0);
      for (const [t, , l] of a.melody) expect(t + l).toBeLessThanOrEqual(a.length);
    }
    expect(ARRANGEMENTS['observatory-dark'].melody).toHaveLength(0);
    expect(ARRANGEMENTS.title.length).toBe(16 * BAR_EIGHTHS);
  });

  it('chooses the title theme off the playfield, the ending once decided, otherwise the place', () => {
    expect(musicFor(null, null)).toBe('title');
    expect(musicFor('ranch', null)).toBe('ranch');
    expect(musicFor('observatory-powered', null)).toBe('observatory-powered');
    expect(musicFor('observatory-powered', 'reconnect')).toBe('ending-reconnect');
    expect(musicFor('ranch', 'isolate')).toBe('ending-isolate');
    expect(musicFor(null, 'isolate')).toBe('title');
  });
});

describe('GUG-075 MusicEngine', () => {
  it('schedules the arrangement ahead of time, in tempo', () => {
    const { ctx, music } = engine();
    music.set('title');
    music.start();
    expect(ctx.oscillators.length).toBeGreaterThan(0);
    // First downbeat: the chord's three voices and the motif's D.
    const first = ctx.oscillators.filter((o) => o.startAt === ctx.oscillators[0]!.startAt);
    expect(first.map((o) => o.frequency.value)).toContain(NOTE.D4);
    ctx.currentTime = 4 * EIGHTH_S;
    vi.advanceTimersByTime(150);
    expect(ctx.oscillators.some((o) => o.frequency.value === NOTE.A4)).toBe(true);
    music.dispose();
  });

  it('crossfades a change and releases the old arrangement on a timer', () => {
    const { music } = engine();
    music.set('ranch');
    music.start();
    music.set('canyon');
    expect(music.key).toBe('canyon');
    expect(music.tracks).toBe(2);
    music.set('canyon');
    expect(music.tracks).toBe(2);
    vi.advanceTimersByTime((CROSSFADE_S + 0.5) * 1000);
    expect(music.tracks).toBe(1);
    music.dispose();
  });

  it('queues nothing while the context cannot play', () => {
    let can = false;
    const { ctx, music } = engine(() => can);
    music.set('ranch');
    music.start();
    vi.advanceTimersByTime(2000);
    expect(ctx.oscillators).toHaveLength(0);
    can = true;
    vi.advanceTimersByTime(150);
    expect(ctx.oscillators.length).toBeGreaterThan(0);
    music.dispose();
  });

  it('pausing ducks and muffles; the receiver silences; neither stops the scheduler', () => {
    const { music } = engine();
    music.set('ranch');
    music.start();
    music.setPaused(true);
    expect(music.ducked).toBe(true);
    expect(music.scheduling).toBe(true);
    music.setSilenced(true);
    expect(music.muted).toBe(true);
    music.setSilenced(false);
    music.setPaused(false);
    expect(music.ducked).toBe(false);
    music.dispose();
    expect(music.scheduling).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
