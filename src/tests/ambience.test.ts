import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AMBIENCE, AMBIENCE_KEYS, AmbienceEngine, CROSSFADE_S, NOISE_SECONDS, ambienceFor, makeNoise } from '../audio/ambience.ts';
import { SoundAdapter } from '../audio/soundAdapter.ts';

/** GUG-070: territory soundscapes. */

class Param {
  value = 1;
  setValueAtTime(v: number) { this.value = v; }
  linearRampToValueAtTime(v: number) { this.value = v; }
  exponentialRampToValueAtTime(v: number) { this.value = v; }
  setTargetAtTime(v: number) { this.value = v; }
  cancelScheduledValues() {}
}
class Node {
  connect() {}
  disconnect() {}
}
class Source extends Node {
  static all: Source[] = [];
  frequency = new Param();
  buffer: unknown = null;
  loop = false;
  type = 'sine';
  started = false;
  stopped = false;
  onended: (() => void) | null = null;
  private listeners: (() => void)[] = [];
  constructor() { super(); Source.all.push(this); }
  start() { this.started = true; }
  stop() { this.stopped = true; }
  addEventListener(_: string, fn: () => void) { this.listeners.push(fn); }
  end() { this.onended?.(); this.listeners.forEach((fn) => fn()); }
}
class Ctx {
  state: AudioContextState = 'running';
  currentTime = 0;
  sampleRate = 800;
  destination = new Node();
  createGain() { return Object.assign(new Node(), { gain: new Param() }); }
  createBiquadFilter() { return Object.assign(new Node(), { type: 'lowpass', frequency: new Param(), Q: new Param() }); }
  createOscillator() { return new Source(); }
  createBufferSource() { return new Source(); }
  createBuffer(_: number, length: number, rate: number) {
    const data = new Float32Array(length);
    return { duration: length / rate, getChannelData: () => data };
  }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}

beforeEach(() => {
  Source.all = [];
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function engine(audible = () => true) {
  const ctx = new Ctx();
  const tracked: Source[] = [];
  const e = new AmbienceEngine(ctx as unknown as BaseAudioContext, new Node() as unknown as AudioNode, {
    audible,
    track: (s) => tracked.push(s as unknown as Source),
  });
  return { e, ctx, tracked };
}

describe('GUG-070 soundscapes', () => {
  it('chooses the territory, and the observatory by its power', () => {
    expect(ambienceFor('ranch', true)).toBe('ranch');
    expect(ambienceFor('canyon', false)).toBe('canyon');
    expect(ambienceFor('observatory', false)).toBe('observatory-dark');
    expect(ambienceFor('observatory', true)).toBe('observatory-powered');
  });

  it('gives every territory its own bed and spot sounds', () => {
    const signatures = AMBIENCE_KEYS.map((k) => JSON.stringify({ n: AMBIENCE[k].noise, h: AMBIENCE[k].hum, s: AMBIENCE[k].spots.map((s) => s.name) }));
    expect(new Set(signatures).size).toBe(AMBIENCE_KEYS.length);
    for (const k of AMBIENCE_KEYS) {
      expect(AMBIENCE[k].noise.length).toBeGreaterThan(0);
      for (const spot of AMBIENCE[k].spots) expect(spot.minGapS).toBeGreaterThanOrEqual(6);
    }
    // Only the powered observatory hums.
    expect(AMBIENCE['observatory-powered'].hum.length).toBeGreaterThan(0);
    expect(AMBIENCE['observatory-dark'].hum).toEqual([]);
  });

  it('plays one looping bed with its own spot timers, and ignores a repeat of the same territory', () => {
    const { e, tracked } = engine();
    e.set('ranch');
    expect(e.beds).toBe(1);
    expect(e.timers).toBe(AMBIENCE.ranch.spots.length);
    const loops = tracked.filter((s) => s.loop);
    expect(loops).toHaveLength(AMBIENCE.ranch.noise.length);
    const count = Source.all.length;
    e.set('ranch');
    expect(Source.all.length).toBe(count);
  });

  it('crossfades to the next territory as an independent loop, then releases the old one', () => {
    const { e } = engine();
    e.set('canyon');
    const canyonSources = [...Source.all];
    e.set('observatory-dark');
    expect(e.key).toBe('observatory-dark');
    expect(e.beds).toBe(2);
    expect(e.timers).toBe(AMBIENCE['observatory-dark'].spots.length);
    expect(canyonSources.every((s) => s.stopped)).toBe(true);
    canyonSources.forEach((s) => s.end());
    expect(e.beds).toBe(1);
    expect(CROSSFADE_S).toBe(2);
  });

  it('releases the old bed after the fade even if its sources never report ending', () => {
    const { e } = engine();
    e.set('ranch');
    e.set('canyon');
    expect(e.beds).toBe(2);
    vi.advanceTimersByTime(CROSSFADE_S * 1000 + 200);
    expect(e.beds).toBe(1);
    e.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('plays spot sounds only while audible, and keeps scheduling', () => {
    let audible = false;
    const { e } = engine(() => audible);
    e.set('observatory-powered');
    const beds = Source.all.length;
    vi.advanceTimersByTime(60_000);
    expect(Source.all.length).toBe(beds);
    audible = true;
    vi.advanceTimersByTime(60_000);
    expect(Source.all.length).toBeGreaterThan(beds);
    expect(e.timers).toBe(AMBIENCE['observatory-powered'].spots.length);
  });

  it('stops everything on null and on dispose', () => {
    const { e } = engine();
    e.set('ranch');
    e.set(null);
    expect(e.timers).toBe(0);
    Source.all.forEach((s) => s.end());
    expect(e.beds).toBe(0);
    e.set('canyon');
    e.dispose();
    expect(e.beds).toBe(0);
    expect(e.timers).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('makes seamless noise loops within full scale', () => {
    const ctx = new Ctx();
    for (const colour of ['pink', 'brown'] as const) {
      const buffer = makeNoise(ctx as unknown as BaseAudioContext, colour);
      const data = buffer.getChannelData(0);
      expect(data.length).toBe(ctx.sampleRate * NOISE_SECONDS);
      expect(Math.max(...Array.from(data, Math.abs))).toBeLessThan(1);
      // The loop point is no bigger a step than the signal's ordinary sample-to-sample steps.
      let largest = 0;
      for (let i = 1; i < data.length; i += 1) largest = Math.max(largest, Math.abs(data[i]! - data[i - 1]!));
      expect(Math.abs(data[0]! - data[data.length - 1]!)).toBeLessThanOrEqual(largest);
    }
  });
});

describe('GUG-070 adapter', () => {
  it('remembers the territory before unlock, starts it on unlock, follows mute and disposes', () => {
    vi.stubGlobal('AudioContext', Ctx);
    const audio = new SoundAdapter();
    audio.setAmbience('canyon');
    expect(audio.getDiagnostics().ambience).toEqual({ key: 'canyon', beds: 0, timers: 0 });
    audio.updateSettings({ muted: true, musicVolume: 0.5, sfxVolume: 0.5 });
    audio.unlock();
    expect(audio.getDiagnostics().ambience).toMatchObject({ key: 'canyon', beds: 1 });
    const beds = Source.all.length;
    vi.advanceTimersByTime(120_000);
    expect(Source.all.length).toBe(beds);
    audio.setAmbience(null);
    expect(audio.getDiagnostics().ambience.timers).toBe(0);
    audio.setAmbience('ranch');
    audio.dispose();
    expect(audio.getDiagnostics().ambience).toMatchObject({ beds: 0, timers: 0 });
  });
});
