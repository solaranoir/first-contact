import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SoundAdapter } from '../audio/soundAdapter.ts';
import { GameSettingsSchema, createSettingsRepository } from '../persistence/settingsRepository.ts';

/** GUG-078: Master, Music, Soundscape, Effects and Radio & Dialogue volumes, each saved on its own. */

class Param {
  value = 1;
  setValueAtTime(v: number) { this.value = v; }
  linearRampToValueAtTime(v: number) { this.value = v; }
  exponentialRampToValueAtTime(v: number) { this.value = v; }
  setTargetAtTime(v: number) { this.value = v; }
  cancelScheduledValues() {}
}
class Node {
  targets: unknown[] = [];
  connect(t: unknown) { this.targets.push(t); }
  disconnect() { this.targets = []; }
}
class Gain extends Node { gain = new Param(); }
class Src extends Node {
  frequency = new Param();
  buffer: unknown = null;
  loop = false;
  type = 'sine';
  onended: (() => void) | null = null;
  start() {}
  stop() {}
  addEventListener() {}
}
class Ctx {
  state: AudioContextState = 'running';
  currentTime = 0;
  sampleRate = 100;
  destination = new Node();
  createGain() { return new Gain(); }
  createBiquadFilter() { return Object.assign(new Node(), { type: 'lowpass', frequency: new Param(), Q: new Param() }); }
  createWaveShaper() { return Object.assign(new Node(), { curve: null, oversample: 'none' }); }
  createStereoPanner() { return Object.assign(new Node(), { pan: new Param() }); }
  createOscillator() { return new Src(); }
  createBufferSource() { return new Src(); }
  createBuffer(_: number, n: number) { return { getChannelData: () => new Float32Array(n) }; }
  resume() { return Promise.resolve(); }
  suspend() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}

type Buses = Record<'masterGain' | 'musicGain' | 'sfxGain' | 'ambienceGain' | 'radioGain', Gain>;

beforeEach(() => vi.stubGlobal('AudioContext', Ctx));
afterEach(() => vi.unstubAllGlobals());

const SETTINGS = { muted: false, masterVolume: 0.8, musicVolume: 0.5, ambienceVolume: 0.2, sfxVolume: 0.6, radioVolume: 0.4 };

function adapter(settings: Parameters<SoundAdapter['updateSettings']>[0] = SETTINGS) {
  const audio = new SoundAdapter();
  audio.updateSettings(settings);
  audio.unlock();
  const ctx = (audio as unknown as { ctx: Ctx }).ctx;
  return { audio, ctx, buses: audio as unknown as Buses };
}

describe('GUG-078 saved volumes', () => {
  it('new players get the defaults', () => {
    expect(GameSettingsSchema.parse({})).toMatchObject({ masterVolume: 1, musicVolume: 0.45, ambienceVolume: 0.45, sfxVolume: 0.7, radioVolume: 0.7 });
  });

  it('settings saved before #78 keep their mix: soundscape from music, radio from effects', () => {
    const old = GameSettingsSchema.parse({ muted: false, musicVolume: 0.3, sfxVolume: 0.9 });
    expect(old).toMatchObject({ masterVolume: 1, ambienceVolume: 0.3, radioVolume: 0.9 });
  });

  it('each volume is kept independently, and a bad value falls back instead of losing the rest', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    const repo = createSettingsRepository(storage);
    repo.save(GameSettingsSchema.parse({ ...SETTINGS }));
    expect(createSettingsRepository(storage).load()).toMatchObject(SETTINGS);
    const parsed = GameSettingsSchema.parse({ ...SETTINGS, radioVolume: 'loud', masterVolume: -2 });
    expect(parsed).toMatchObject({ radioVolume: 0.7, masterVolume: 1, ambienceVolume: 0.2, musicVolume: 0.5 });
  });
});

describe('GUG-078 buses', () => {
  it('every bus feeds the master, and the master feeds the speakers', () => {
    const { ctx, buses, audio } = adapter();
    expect(buses.masterGain.targets).toEqual([ctx.destination]);
    for (const bus of ['musicGain', 'sfxGain', 'ambienceGain', 'radioGain'] as const) expect(buses[bus].targets).toEqual([buses.masterGain]);
    audio.dispose();
  });

  it('each volume sets only its own bus', () => {
    const { buses, audio } = adapter();
    expect(buses.masterGain.gain.value).toBeCloseTo(0.8);
    expect(buses.ambienceGain.gain.value).toBeCloseTo(0.2 * 0.18);
    expect(buses.radioGain.gain.value).toBeCloseTo(0.4 * 0.35);
    const music = buses.musicGain.gain.value;
    const sfx = buses.sfxGain.gain.value;
    audio.updateSettings({ ...SETTINGS, ambienceVolume: 1, radioVolume: 0 });
    expect(buses.ambienceGain.gain.value).toBeCloseTo(0.18);
    expect(buses.radioGain.gain.value).toBe(0);
    expect(buses.musicGain.gain.value).toBe(music);
    expect(buses.sfxGain.gain.value).toBe(sfx);
    audio.dispose();
  });

  it('the receiver speaker plays on the Radio & Dialogue bus, not the effects bus', () => {
    const { audio, buses } = adapter();
    audio.openReceiver({ static: 1, carrier: 0, pattern: null, overload: false });
    const receiver = (audio as unknown as { receiver: { output: Gain } | null }).receiver;
    expect(receiver?.output.targets).toEqual([buses.radioGain]);
    audio.dispose();
  });

  it('Mute and a zero master silence everything; ambience no longer follows the music volume', () => {
    const { audio, buses } = adapter({ ...SETTINGS, masterVolume: 0 });
    const skippedBefore = audio.getDiagnostics().skipped;
    audio.play('uiClick');
    expect(audio.getDiagnostics().activeVoices).toBe(0);
    expect(audio.getDiagnostics().skipped).toBe(skippedBefore);
    audio.updateSettings({ ...SETTINGS, muted: true });
    expect(buses.masterGain.gain.value).toBe(0);
    audio.updateSettings({ ...SETTINGS, musicVolume: 0 });
    expect(buses.ambienceGain.gain.value).toBeCloseTo(0.2 * 0.18);
    audio.dispose();
  });

  it('callers that predate #78 keep the old routing levels', () => {
    const { audio, buses } = adapter({ muted: false, musicVolume: 0.5, sfxVolume: 0.6 });
    expect(buses.masterGain.gain.value).toBe(1);
    expect(buses.ambienceGain.gain.value).toBeCloseTo(0.5 * 0.18);
    expect(buses.radioGain.gain.value).toBeCloseTo(0.6 * 0.35);
    audio.dispose();
  });
});
