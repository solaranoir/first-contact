import type { AmbienceKey } from './ambience.ts';
import type { Decision } from '../domain/index.ts';

/**
 * GUG-075: location-aware music, all from the original "Standing Wave" theme (AUDIO-STYLE-GUIDE §2):
 * D major pentatonic, 6/8 at ♩. = 56, synthesized at run time. Each place has its own arrangement;
 * changing place crossfades between them, and pausing crossfades to a quieter, muffled version.
 */

export type MusicKey = 'title' | AmbienceKey | 'ending-reconnect' | 'ending-isolate';
export const MUSIC_KEYS: readonly MusicKey[] = [
  'title',
  'ranch',
  'canyon',
  'observatory-dark',
  'observatory-powered',
  'wayfarer',
  'ending-reconnect',
  'ending-isolate',
];

/**
 * The music for the moment: the title theme (no place: the title screen), the ending once the
 * decision is made, otherwise the place's arrangement.
 */
export function musicFor(place: AmbienceKey | null, ending: Decision | null): MusicKey {
  if (place === null) return 'title';
  if (ending === 'reconnect') return 'ending-reconnect';
  if (ending === 'isolate') return 'ending-isolate';
  return place;
}

/** One eighth note at ♩. = 56 in 6/8 (three eighths a beat). */
export const EIGHTH_S = 60 / 56 / 3;
export const BAR_EIGHTHS = 6;
export const CROSSFADE_S = 3;
/** Pause: the music stays, quieter and muffled (§6: duck, don't stop). */
export const PAUSE_LEVEL = 0.4;
export const PAUSE_CUTOFF_HZ = 900;

// D major pentatonic plus the borrowed C♮ (♭7).
export const NOTE = {
  D2: 73.42, A2: 110, B2: 123.47, D3: 146.83, E3: 164.81, Fs3: 185, G3: 196, A3: 220, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440, B4: 493.88, D5: 587.33, E5: 659.25,
  Fs5: 739.99, A5: 880, B5: 987.77,
} as const;
export const SCALE_HZ: readonly number[] = Object.values(NOTE);

/** [start eighth, frequency, length in eighths] */
export type MelodyNote = readonly [number, number, number];

/**
 * The motif, 4 bars of 6/8; each written slot is a quarter (two eighths):
 * | 1 . 5 | 6 5 3 | 2 . 3 | 5 . . |  =  | D . A | B A F♯ | E . F♯ | A . . |
 */
export const MOTIF: readonly MelodyNote[] = [
  [0, NOTE.D4, 4], [4, NOTE.A4, 2],
  [6, NOTE.B4, 2], [8, NOTE.A4, 2], [10, NOTE.Fs4, 2],
  [12, NOTE.E4, 4], [16, NOTE.Fs4, 2],
  [18, NOTE.A4, 6],
];
/** Its answer, 4 bars, coming home through the C♮: | 5 . 3 | 2 . 1 | ♭7 . . | 1 . . | */
export const ANSWER: readonly MelodyNote[] = [
  [24, NOTE.A4, 4], [28, NOTE.Fs4, 2],
  [30, NOTE.E4, 4], [34, NOTE.D4, 2],
  [36, NOTE.C4, 6],
  [42, NOTE.D4, 6],
];
/** The Isolate ending's answer rests on the C♮ instead: quiet and unresolved but not sad (§2). */
export const ANSWER_OPEN: readonly MelodyNote[] = [
  [24, NOTE.A4, 4], [28, NOTE.Fs4, 2],
  [30, NOTE.E4, 4], [34, NOTE.D4, 2],
  [36, NOTE.C4, 12],
];

export const shift = (notes: readonly MelodyNote[], by: number, scale = 1, octave = 1): MelodyNote[] =>
  notes.map(([t, f, l]) => [by + t * scale, f * octave, l * scale] as const);

export type Timbre = 'lead' | 'pluck' | 'breath' | 'glass';

export interface Arrangement {
  /** Loop length in eighths (whole bars). */
  length: number;
  timbre: Timbre;
  melody: readonly MelodyNote[];
  /** One chord (as open fifths/drone) per bar, cycling. */
  chords: readonly (readonly number[])[];
  padLevel: number;
  melodyLevel: number;
}

export const HOME: readonly (readonly number[])[] = [
  [NOTE.D3, NOTE.A3, NOTE.E4],
  [NOTE.G3, NOTE.D4, NOTE.A4],
  [NOTE.E3, NOTE.B3, NOTE.E4],
  [NOTE.D3, NOTE.A3, NOTE.D4],
];
/** B minor is held back for the observatory and the decision (§2). */
export const OBSERVATORY: readonly (readonly number[])[] = [
  [NOTE.D3, NOTE.A3, NOTE.Fs4],
  [NOTE.B2, NOTE.Fs3, NOTE.D4],
  [NOTE.G3, NOTE.D4, NOTE.B4],
  [NOTE.D3, NOTE.A3, NOTE.E4],
];

/** Every loop is 16 bars (96 eighths): 8 of melody (or less), the rest breathing room. */
const LOOP = 96;

export const ARRANGEMENTS: Readonly<Record<MusicKey, Arrangement>> = {
  // Full motif and answer, triangle lead over fifths, 16 bars (§2).
  title: { length: LOOP, timbre: 'lead', melody: [...MOTIF, ...ANSWER], chords: HOME, padLevel: 0.2, melodyLevel: 0.16 },
  // Motif fragments on a soft pluck with long gaps: the motif's first half, later the answer's.
  ranch: {
    length: LOOP,
    timbre: 'pluck',
    melody: [...MOTIF.slice(0, 5), ...shift(ANSWER.slice(0, 4), 24)],
    chords: HOME,
    padLevel: 0.16,
    melodyLevel: 0.14,
  },
  // The motif augmented (twice as slow) on a breathy pad; the wind carries the rest.
  canyon: { length: LOOP, timbre: 'breath', melody: shift(MOTIF, 0, 2), chords: HOME, padLevel: 0.14, melodyLevel: 0.1 },
  // No melody: a low drone on D (the soundscape supplies the relay ticks).
  'observatory-dark': { length: 24, timbre: 'breath', melody: [], chords: [[NOTE.D2, NOTE.A2, NOTE.D3]], padLevel: 0.2, melodyLevel: 0 },
  // The motif returns an octave up in cold glass over the B minor colour; the answer is withheld.
  'observatory-powered': { length: LOOP, timbre: 'glass', melody: shift(MOTIF, 0, 1, 2), chords: OBSERVATORY, padLevel: 0.15, melodyLevel: 0.07 },
  // GUG-044: the cabin is the ranch's tune, slower to arrive: the motif's first half, very soft.
  wayfarer: { length: LOOP, timbre: 'pluck', melody: shift(MOTIF.slice(0, 5), 0, 1), chords: HOME, padLevel: 0.12, melodyLevel: 0.08 },
  // Reconnect: motif, then the answer resolving home to D, major and open; then the answer again, higher.
  'ending-reconnect': {
    length: LOOP,
    timbre: 'lead',
    melody: [...MOTIF, ...ANSWER, ...shift(ANSWER, 24, 1, 2)],
    chords: HOME,
    padLevel: 0.2,
    melodyLevel: 0.15,
  },
  // Isolate: the same length, notes and weight, but the answer rests on the C♮ (§2: neither is "the good one").
  'ending-isolate': {
    length: LOOP,
    timbre: 'lead',
    melody: [...MOTIF, ...ANSWER_OPEN, ...shift(ANSWER_OPEN, 24, 1, 2)],
    chords: OBSERVATORY,
    padLevel: 0.2,
    melodyLevel: 0.15,
  },
};

/** How far ahead notes are scheduled, and how often the scheduler wakes. */
const LOOKAHEAD_S = 0.6;
const TICK_MS = 150;

export interface MusicHost {
  track(source: AudioScheduledSourceNode, chain: AudioNode[]): void;
  /** False while the context isn't running (hidden tab, no device): nothing is queued then. */
  canSchedule(): boolean;
}

interface Track<K extends string> {
  key: K;
  gain: GainNode;
  /** The next eighth to schedule, counted from `startTime`. */
  nextEighth: number;
  startTime: number;
}

/**
 * Plays one arrangement at a time on a bus, crossfading between them. The music uses the theme's
 * arrangements; the radio stations (GUG-076) pass their own table.
 */
export class MusicEngine<K extends string = MusicKey> {
  private current: Track<K> | null = null;
  private readonly fading = new Map<Track<K>, number>();
  private timer: number | null = null;
  private readonly filter: BiquadFilterNode;
  private readonly level: GainNode;
  private paused = false;
  private silenced = false;

  constructor(
    private readonly ctx: BaseAudioContext,
    bus: AudioNode,
    private readonly host: MusicHost,
    private readonly table: Readonly<Record<K, Arrangement>> = ARRANGEMENTS as unknown as Record<K, Arrangement>,
  ) {
    this.level = ctx.createGain();
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.setValueAtTime(8000, ctx.currentTime);
    this.level.connect(this.filter);
    this.filter.connect(bus);
  }

  get key(): K | null {
    return this.current?.key ?? null;
  }

  /** Arrangements sounding now, the outgoing one during a crossfade included. */
  get tracks(): number {
    return (this.current ? 1 : 0) + this.fading.size;
  }

  get scheduling(): boolean {
    return this.timer !== null;
  }

  get ducked(): boolean {
    return this.paused;
  }

  get muted(): boolean {
    return this.silenced;
  }

  set(key: K | null): void {
    if (this.current?.key === key) return;
    const now = this.ctx.currentTime;
    if (this.current) this.fadeOut(this.current, now);
    if (!key) {
      this.current = null;
      return;
    }
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1, now + CROSSFADE_S);
    gain.connect(this.level);
    this.current = { key, gain, nextEighth: 0, startTime: now + 0.05 };
  }

  /** Pausing crossfades to a quieter, muffled mix; resuming brings it back. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    this.applyLevel();
  }

  /** The radio receiver silences music completely, so tuning is never masked (§4, §6). */
  setSilenced(silenced: boolean): void {
    this.silenced = silenced;
    this.applyLevel();
  }

  private applyLevel(): void {
    const now = this.ctx.currentTime;
    const level = this.silenced ? 0.0001 : this.paused ? PAUSE_LEVEL : 1;
    this.level.gain.setTargetAtTime(level, now, 0.3);
    this.filter.frequency.setTargetAtTime(this.paused ? PAUSE_CUTOFF_HZ : 8000, now, 0.3);
  }

  /** Starts the scheduler; it queues notes a little ahead of time. */
  start(): void {
    if (this.timer !== null || typeof window === 'undefined') return;
    if (this.current) {
      // Resume in time from now rather than racing to catch up on missed notes.
      const elapsed = Math.max(0, this.ctx.currentTime - this.current.startTime);
      this.current.nextEighth = Math.max(this.current.nextEighth, Math.ceil(elapsed / EIGHTH_S));
    }
    this.tick();
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  stop(): void {
    if (this.timer === null) return;
    window.clearInterval(this.timer);
    this.timer = null;
  }

  dispose(): void {
    this.stop();
    for (const [track, timer] of this.fading) {
      window.clearTimeout(timer);
      track.gain.disconnect();
    }
    this.fading.clear();
    this.current?.gain.disconnect();
    this.current = null;
    this.level.disconnect();
    this.filter.disconnect();
  }

  private fadeOut(track: Track<K>, now: number): void {
    track.gain.gain.cancelScheduledValues(now);
    track.gain.gain.setValueAtTime(Math.max(0.0001, track.gain.gain.value), now);
    track.gain.gain.linearRampToValueAtTime(0.0001, now + CROSSFADE_S);
    // Released on the wall clock: a context that never runs (CI) never reports notes ending.
    const timer = window.setTimeout(() => {
      track.gain.disconnect();
      this.fading.delete(track);
    }, (CROSSFADE_S + 0.3) * 1000);
    this.fading.set(track, timer);
  }

  /** Queues every note that starts within the lookahead window. */
  private tick(): void {
    const track = this.current;
    if (!track || !this.host.canSchedule()) return;
    const horizon = this.ctx.currentTime + LOOKAHEAD_S;
    const arrangement = this.table[track.key];
    while (track.startTime + track.nextEighth * EIGHTH_S < horizon) {
      const eighth = track.nextEighth;
      const at = track.startTime + eighth * EIGHTH_S;
      if (at >= this.ctx.currentTime - 0.01) this.scheduleEighth(track, arrangement, eighth % arrangement.length, at);
      track.nextEighth += 1;
    }
  }

  private scheduleEighth(track: Track<K>, a: Arrangement, step: number, at: number): void {
    if (step % BAR_EIGHTHS === 0 && a.padLevel > 0) {
      const chord = a.chords[(step / BAR_EIGHTHS) % a.chords.length]!;
      const barS = BAR_EIGHTHS * EIGHTH_S;
      for (const f of chord) this.voice(track.gain, a.timbre === 'glass' ? 'sine' : 'triangle', f, at, barS * 1.15, a.padLevel, 0.6, 620);
    }
    for (const [start, f, len] of a.melody) {
      if (start !== step) continue;
      const dur = len * EIGHTH_S;
      if (a.timbre === 'pluck') this.voice(track.gain, 'triangle', f, at, Math.max(0.5, dur), a.melodyLevel, 0.008, 2400);
      else if (a.timbre === 'breath') this.voice(track.gain, 'sine', f, at, dur * 1.1, a.melodyLevel, dur * 0.4, 1200);
      else if (a.timbre === 'glass') this.voice(track.gain, 'sine', f, at, dur * 1.6, a.melodyLevel, 0.02, 4000);
      else this.voice(track.gain, 'triangle', f, at, dur * 0.95, a.melodyLevel, 0.03, 1800);
    }
  }

  private voice(out: AudioNode, type: OscillatorType, f: number, at: number, dur: number, level: number, attack: number, cutoff: number): void {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, at);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, at);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(level, at + Math.min(attack, dur * 0.5));
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(filter);
    filter.connect(env);
    env.connect(out);
    osc.start(at);
    osc.stop(at + dur + 0.05);
    this.host.track(osc, [filter, env]);
  }
}
