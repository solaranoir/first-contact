import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_VOICES, SFX_REPEAT_GAP_MS, SoundAdapter } from '../audio/soundAdapter.ts';

/** GUG-074: audio nodes are released, loops never double, mute and visibility are respected. */

class FakeParam {
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime() {}
}
class FakeNode {
  connections = 0;
  connect() { this.connections += 1; }
  disconnect() { this.connections = 0; }
}
class FakeOscillator extends FakeNode {
  type = 'sine';
  frequency = new FakeParam();
  onended: (() => void) | null = null;
  start() {}
  stop() {}
}
class FakeGain extends FakeNode { gain = new FakeParam(); }
class FakeFilter extends FakeNode { type = 'lowpass'; frequency = new FakeParam(); }

let contexts: FakeContext[] = [];
class FakeContext {
  state: AudioContextState = 'running';
  currentTime = 0;
  destination = new FakeNode();
  oscillators: FakeOscillator[] = [];
  closed = false;
  constructor() { contexts.push(this); }
  createGain() { return new FakeGain(); }
  createBiquadFilter() { return new FakeFilter(); }
  createOscillator() { const o = new FakeOscillator(); this.oscillators.push(o); return o; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; this.closed = true; return Promise.resolve(); }
}

let hidden = false;
let clock = 1000;
const endAll = (ctx: FakeContext) => ctx.oscillators.forEach((o) => o.onended?.());

beforeEach(() => {
  contexts = [];
  hidden = false;
  clock = 1000;
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', FakeContext);
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function unlocked(settings = { muted: false, musicVolume: 0.5, sfxVolume: 0.7 }) {
  const audio = new SoundAdapter();
  audio.updateSettings(settings);
  audio.unlock();
  return { audio, ctx: contexts[0]! };
}
const setHidden = (value: boolean) => {
  hidden = value;
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('GUG-074 audio lifecycle', () => {
  it('makes no context and plays nothing before a gesture', () => {
    const audio = new SoundAdapter();
    audio.play('collect');
    expect(contexts).toHaveLength(0);
    expect(audio.getDiagnostics()).toMatchObject({ context: 'none', unlocked: false, ambientLoop: false, listeners: 0 });
  });

  it('keeps one context, one loop and one listener however many gestures unlock it', () => {
    const { audio } = unlocked();
    audio.unlock();
    audio.unlock();
    expect(contexts).toHaveLength(1);
    expect(audio.getDiagnostics()).toMatchObject({ unlocked: true, ambientLoop: true, listeners: 1 });
    const add = vi.spyOn(document, 'addEventListener');
    audio.unlock();
    expect(add).not.toHaveBeenCalled();
    audio.dispose();
  });

  it('disconnects every voice when it ends, so nodes never pile up', () => {
    const { audio, ctx } = unlocked();
    endAll(ctx);
    audio.play('badge');
    expect(audio.getDiagnostics().activeVoices).toBe(4);
    endAll(ctx);
    expect(audio.getDiagnostics().activeVoices).toBe(0);
    for (const o of ctx.oscillators) expect(o.connections).toBe(0);
    audio.dispose();
  });

  it('drops a repeat of the same sound within the gap, but not a different sound or a later one', () => {
    const { audio, ctx } = unlocked();
    endAll(ctx);
    const before = ctx.oscillators.length;
    audio.play('collect');
    audio.play('collect');
    expect(ctx.oscillators.length - before).toBe(2);
    expect(audio.getDiagnostics().skipped).toBe(1);
    audio.play('uiClick');
    expect(ctx.oscillators.length - before).toBe(3);
    clock += SFX_REPEAT_GAP_MS;
    audio.play('collect');
    expect(ctx.oscillators.length - before).toBe(5);
    audio.dispose();
  });

  it('caps simultaneous voices instead of stacking', () => {
    const { audio } = unlocked();
    for (let i = 0; i < 100; i += 1) {
      clock += SFX_REPEAT_GAP_MS;
      audio.play('badge');
    }
    expect(audio.getDiagnostics().activeVoices).toBeLessThanOrEqual(MAX_VOICES + 3);
    expect(audio.getDiagnostics().skipped).toBeGreaterThan(0);
    audio.dispose();
  });

  it('plays nothing while muted, and no pad while music is silent', () => {
    const { audio, ctx } = unlocked({ muted: true, musicVolume: 0.5, sfxVolume: 0.7 });
    audio.play('collect');
    vi.advanceTimersByTime(9000);
    expect(ctx.oscillators).toHaveLength(0);
    audio.updateSettings({ muted: false, musicVolume: 0, sfxVolume: 0.7 });
    vi.advanceTimersByTime(9000);
    expect(ctx.oscillators).toHaveLength(0);
    audio.play('collect');
    expect(ctx.oscillators).toHaveLength(2);
    audio.dispose();
  });

  it('is silent while the tab is hidden and resumes when it returns', () => {
    const { audio, ctx } = unlocked();
    setHidden(true);
    expect(ctx.state).toBe('suspended');
    expect(audio.getDiagnostics().ambientLoop).toBe(false);
    const count = ctx.oscillators.length;
    vi.advanceTimersByTime(20000);
    expect(ctx.oscillators.length).toBe(count);
    setHidden(false);
    expect(ctx.state).toBe('running');
    expect(audio.getDiagnostics().ambientLoop).toBe(true);
    audio.dispose();
  });

  // GUG-075 changed this: pausing now ducks and muffles the music instead of stopping it.
  it('ducks the music with the game, keeps interface sounds, and never doubles the loop on resume', () => {
    const { audio, ctx } = unlocked();
    audio.setMusic('ranch');
    const timers = vi.getTimerCount();
    audio.setPaused(true);
    expect(audio.getDiagnostics().music.ducked).toBe(true);
    expect(audio.getDiagnostics().ambientLoop).toBe(true);
    const count = ctx.oscillators.length;
    audio.play('uiClick');
    expect(ctx.oscillators.length).toBe(count + 1);
    audio.setPaused(false);
    audio.setPaused(false);
    expect(audio.getDiagnostics().music.ducked).toBe(false);
    expect(audio.getDiagnostics().ambientLoop).toBe(true);
    expect(vi.getTimerCount()).toBe(timers);
    audio.dispose();
  });

  it('dispose stops voices, removes its listener, closes the context, and a later gesture starts afresh', () => {
    const { audio, ctx } = unlocked();
    audio.play('upgrade');
    const remove = vi.spyOn(document, 'removeEventListener');
    audio.dispose();
    expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    expect(ctx.closed).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(audio.getDiagnostics()).toMatchObject({ context: 'none', activeVoices: 0, ambientLoop: false, listeners: 0 });
    setHidden(true);
    setHidden(false);
    expect(contexts).toHaveLength(1);
    audio.unlock();
    expect(contexts).toHaveLength(2);
    expect(audio.getDiagnostics().ambientLoop).toBe(true);
    audio.dispose();
  });
});
