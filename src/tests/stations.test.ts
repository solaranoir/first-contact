import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STATIONS, STATION_IDS, stationFor } from '../content/stations.ts';
import { BAR_EIGHTHS, SCALE_HZ } from '../audio/music.ts';
import { COMPANION_A, COMPANION_B, IDENTS, RECEIVER_BAND_HZ, STATION_ARRANGEMENTS } from '../audio/stations.ts';
import { SoundAdapter } from '../audio/soundAdapter.ts';
import { GameSettingsSchema } from '../persistence/settingsRepository.ts';

/** GUG-076: the ranch radio's stations. */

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
  connect(t: unknown) { this.targets.push(t); return t; }
  disconnect() { this.targets = []; }
}
class Src extends Node {
  frequency = new Param();
  buffer: unknown = null;
  loop = false;
  type = 'sine';
  started = false;
  start() { this.started = true; }
  stop() {}
  addEventListener() {}
}
class Ctx {
  state: AudioContextState = 'running';
  currentTime = 0;
  sampleRate = 100;
  destination = new Node();
  filters: { type: string; frequency: Param }[] = [];
  createGain() { return Object.assign(new Node(), { gain: new Param() }); }
  createBiquadFilter() { const f = Object.assign(new Node(), { type: 'lowpass', frequency: new Param(), Q: new Param() }); this.filters.push(f); return f; }
  createWaveShaper() { return Object.assign(new Node(), { curve: null as Float32Array | null }); }
  createOscillator() { return new Src(); }
  createBufferSource() { return new Src(); }
  createBuffer(_: number, n: number) { return { getChannelData: () => new Float32Array(n) }; }
  resume() { return Promise.resolve(); }
  suspend() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', Ctx);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('GUG-076 stations', () => {
  it('offers Off and three on-air stations, each with a name and identity', () => {
    expect(STATION_IDS).toEqual(['off', 'homestead', 'sonde', 'nightsky']);
    const names = STATION_IDS.map((id) => STATIONS[id].name);
    expect(new Set(names).size).toBe(names.length);
    for (const id of STATION_IDS) expect(STATIONS[id].identity.length).toBeGreaterThan(10);
  });

  it('plays only at the ranch, and never when off', () => {
    expect(stationFor('homestead', 'ranch')).toBe('homestead');
    expect(stationFor('homestead', 'canyon')).toBeNull();
    expect(stationFor('off', 'ranch')).toBeNull();
    expect(stationFor('sonde', null)).toBeNull();
  });

  it('each programme opens with its own ident and loops in whole bars, in the theme’s palette', () => {
    const idents = Object.values(IDENTS).map((n) => JSON.stringify(n));
    expect(new Set(idents).size).toBe(3);
    for (const [id, a] of Object.entries(STATION_ARRANGEMENTS)) {
      expect(a.melody.slice(0, IDENTS[id as keyof typeof IDENTS].length)).toEqual(IDENTS[id as keyof typeof IDENTS]);
      expect(a.length % BAR_EIGHTHS).toBe(0);
      for (const [t, f, l] of a.melody) {
        expect(t + l).toBeLessThanOrEqual(a.length);
        expect(SCALE_HZ).toContain(f);
      }
    }
    // Porch Light's companion tunes are 4 bars each.
    for (const tune of [COMPANION_A, COMPANION_B]) expect(Math.max(...tune.map(([t, , l]) => t + l))).toBe(4 * BAR_EIGHTHS);
  });

  it('never pulses in threes like the beacon: no run of exactly three evenly spaced repeats', () => {
    for (const a of Object.values(STATION_ARRANGEMENTS)) {
      const notes = [...a.melody].sort((x, y) => x[0] - y[0]);
      let i = 0;
      while (i < notes.length) {
        let j = i + 1;
        const gap = j < notes.length ? notes[j]![0] - notes[i]![0] : 0;
        while (j < notes.length && notes[j]![1] === notes[i]![1] && notes[j]![0] - notes[j - 1]![0] === gap) j += 1;
        expect(j - i).not.toBe(3);
        i = j;
      }
    }
  });

  it('is a saved preference that defaults to Off and repairs bad values', () => {
    expect(GameSettingsSchema.parse({}).radioStation).toBe('off');
    expect(GameSettingsSchema.parse({ radioStation: 'sonde' }).radioStation).toBe('sonde');
    expect(GameSettingsSchema.parse({ radioStation: 'kxyz' }).radioStation).toBe('off');
  });
});

describe('GUG-076 the ranch radio', () => {
  function adapter() {
    const audio = new SoundAdapter();
    audio.updateSettings({ muted: false, musicVolume: 0.5, sfxVolume: 0.7 });
    return audio;
  }

  it('builds nothing while off; a station chosen before unlock starts on unlock', () => {
    const audio = adapter();
    audio.unlock();
    expect((audio as unknown as { stations: unknown }).stations).toBeNull();
    audio.dispose();

    const later = adapter();
    later.setStation('homestead');
    expect(later.getDiagnostics().station.id).toBe('homestead');
    later.unlock();
    expect(later.getDiagnostics().station).toMatchObject({ id: 'homestead', tracks: 1 });
    later.dispose();
  });

  it('plays on the Radio & Dialogue bus (GUG-078)', () => {
    const audio = adapter();
    audio.unlock();
    audio.setStation('sonde');
    const radioGain = (audio as unknown as { radioGain: Node }).radioGain;
    const stations = audio as unknown as { stations: { nodes: Node[] } };
    expect(stations.stations.nodes.some((n) => n.targets.includes(radioGain))).toBe(true);
    audio.dispose();
  });

  it('band-limits to about 200 Hz–6 kHz', () => {
    const audio = adapter();
    audio.unlock();
    audio.setStation('nightsky');
    const ctx = (audio as unknown as { ctx: Ctx }).ctx;
    expect(ctx.filters.some((f) => f.type === 'highpass' && f.frequency.value === RECEIVER_BAND_HZ.low)).toBe(true);
    expect(ctx.filters.some((f) => f.type === 'lowpass' && f.frequency.value === RECEIVER_BAND_HZ.high)).toBe(true);
    audio.dispose();
  });

  it('is muted while the receiver panel is open, and crossfades between stations', () => {
    const audio = adapter();
    audio.unlock();
    audio.setStation('homestead');
    audio.openReceiver({ static: 1, carrier: 0, pattern: null, overload: false });
    expect(audio.getDiagnostics().station.silenced).toBe(true);
    audio.closeReceiver();
    expect(audio.getDiagnostics().station.silenced).toBe(false);
    audio.setStation('sonde');
    expect(audio.getDiagnostics().station).toMatchObject({ id: 'sonde', tracks: 2 });
    vi.advanceTimersByTime(4000);
    expect(audio.getDiagnostics().station.tracks).toBe(1);
    audio.setStation(null);
    expect(audio.getDiagnostics().station.id).toBeNull();
    audio.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});
