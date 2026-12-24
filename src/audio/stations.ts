import type { OnAirStation } from '../content/stations.ts';
import { HOME, MOTIF, ANSWER, MusicEngine, NOTE, OBSERVATORY, shift, type Arrangement, type MelodyNote, type MusicHost } from './music.ts';

/**
 * GUG-076: the stations' programmes and the receiver they play through. Original, synthesized at
 * run time (AUDIO-STYLE-GUIDE §4, §7.1): no recordings. Each loop opens with the station's ident.
 * The receiver band-limits to about 200 Hz–6 kHz, saturates lightly and adds a whisper of hiss.
 */

/** Porch Light's two companion tunes, written for the project in the theme's palette (§2). */
export const COMPANION_A: readonly MelodyNote[] = [
  [0, NOTE.Fs4, 4], [4, NOTE.A4, 2], [6, NOTE.B4, 4], [10, NOTE.A4, 2],
  [12, NOTE.Fs4, 2], [14, NOTE.E4, 2], [16, NOTE.D4, 2], [18, NOTE.E4, 6],
];
export const COMPANION_B: readonly MelodyNote[] = [
  [0, NOTE.A4, 4], [4, NOTE.B4, 2], [6, NOTE.D5, 4], [10, NOTE.B4, 2],
  [12, NOTE.A4, 2], [14, NOTE.Fs4, 2], [16, NOTE.A4, 2], [18, NOTE.B4, 6],
];

/** Each station's ident: the first notes of every loop. */
export const IDENTS: Readonly<Record<OnAirStation, readonly MelodyNote[]>> = {
  // The motif's first bar (1 – 5 – 6) on a plucked tone.
  homestead: [[0, NOTE.D4, 2], [2, NOTE.A4, 2], [4, NOTE.B4, 2]],
  // A two-tone chime.
  sonde: [[0, NOTE.E5, 3], [3, NOTE.B4, 3]],
  // A rising fifth, very soft.
  nightsky: [[0, NOTE.D4, 6], [6, NOTE.A4, 6]],
};

/**
 * Weather Sonde's report: groups of chimes (wind on E, temperature on B), never a melody. No group
 * has exactly three chimes, so nothing echoes the beacon's three-pulse (§2).
 */
const SONDE_REPORT: readonly MelodyNote[] = [
  [12, NOTE.E5, 1], [14, NOTE.E5, 1],
  [24, NOTE.B4, 1], [26, NOTE.B4, 1], [28, NOTE.B4, 1], [30, NOTE.B4, 1],
  [36, NOTE.E5, 1], [38, NOTE.E5, 1], [40, NOTE.E5, 1], [42, NOTE.E5, 1], [44, NOTE.E5, 1],
  [52, NOTE.B4, 1], [54, NOTE.B4, 1],
];

/** Long Night: the motif augmented three times over and broken up by silence. */
const NIGHT_FRAGMENTS: readonly MelodyNote[] = shift(
  MOTIF.filter((_, i) => i % 2 === 0),
  12,
  3,
);

export const STATION_ARRANGEMENTS: Readonly<Record<OnAirStation, Arrangement>> = {
  homestead: {
    length: 144,
    timbre: 'pluck',
    melody: [...IDENTS.homestead, ...shift([...MOTIF, ...ANSWER], 12), ...shift(COMPANION_A, 72), ...shift(COMPANION_B, 108)],
    chords: HOME,
    padLevel: 0.14,
    melodyLevel: 0.16,
  },
  sonde: {
    length: 72,
    timbre: 'glass',
    melody: [...IDENTS.sonde, ...SONDE_REPORT],
    // The steady carrier: one quiet sine held under the chimes.
    chords: [[NOTE.A3]],
    padLevel: 0.1,
    melodyLevel: 0.24,
  },
  nightsky: {
    length: 144,
    timbre: 'glass',
    melody: [...IDENTS.nightsky, ...NIGHT_FRAGMENTS],
    chords: OBSERVATORY,
    padLevel: 0.1,
    melodyLevel: 0.06,
  },
};

export const RECEIVER_BAND_HZ = { low: 200, high: 6000 } as const;
/**
 * After the saturation: the radio bus runs hotter than the music bus (0.35 × 70% against
 * 0.14 × 45% at the defaults), so this brings a station to about the level of the music it
 * replaces. Measured in Chromium before the bus: Porch Light −18.5, Weather Sonde −21.6 and
 * Long Night −20.2 dBFS RMS, against the music's −21 to −24.
 */
export const STATION_TRIM = 0.25;
/** Before the trim, so about −52 dB at the bus: a whisper. */
const HISS_LEVEL = 0.04;

/** The ranch radio playing a station: band-limited, lightly saturated, with hiss. */
export class StationReceiver {
  private readonly engine: MusicEngine<OnAirStation>;
  private readonly input: GainNode;
  private readonly nodes: AudioNode[];
  private readonly hissGain: GainNode;
  private readonly hiss: AudioBufferSourceNode;

  constructor(private readonly ctx: BaseAudioContext, out: AudioNode, host: MusicHost) {
    const now = ctx.currentTime;
    this.input = ctx.createGain();
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(RECEIVER_BAND_HZ.low, now);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(RECEIVER_BAND_HZ.high, now);
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(257);
    for (let i = 0; i < curve.length; i += 1) curve[i] = Math.tanh(1.6 * ((i / 128) - 1)) / Math.tanh(1.6);
    shaper.curve = curve;
    const trim = ctx.createGain();
    trim.gain.setValueAtTime(STATION_TRIM, now);
    this.input.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(shaper);
    shaper.connect(trim);
    trim.connect(out);

    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    this.hiss = ctx.createBufferSource();
    this.hiss.buffer = noise;
    this.hiss.loop = true;
    const hissBand = ctx.createBiquadFilter();
    hissBand.type = 'bandpass';
    hissBand.frequency.setValueAtTime(3200, now);
    this.hissGain = ctx.createGain();
    this.hissGain.gain.setValueAtTime(0, now);
    this.hiss.connect(hissBand);
    hissBand.connect(this.hissGain);
    this.hissGain.connect(trim);
    this.hiss.start(now);
    this.nodes = [this.input, highpass, lowpass, shaper, trim, hissBand, this.hissGain];

    this.engine = new MusicEngine<OnAirStation>(ctx, this.input, host, STATION_ARRANGEMENTS);
  }

  get station(): OnAirStation | null {
    return this.engine.key;
  }

  get tracks(): number {
    return this.engine.tracks;
  }

  get silenced(): boolean {
    return this.engine.muted;
  }

  set(station: OnAirStation | null): void {
    this.engine.set(station);
    this.hissGain.gain.setTargetAtTime(station ? HISS_LEVEL : 0, this.ctx.currentTime, 0.4);
  }

  setPaused(paused: boolean): void {
    this.engine.setPaused(paused);
  }

  /** The receiver panel mutes stations so tuning stays a fair puzzle (§4). */
  setSilenced(silenced: boolean): void {
    this.engine.setSilenced(silenced);
    const audible = !silenced && this.engine.key !== null;
    this.hissGain.gain.setTargetAtTime(audible ? HISS_LEVEL : 0, this.ctx.currentTime, 0.2);
  }

  start(): void {
    this.engine.start();
  }

  stop(): void {
    this.engine.stop();
  }

  dispose(): void {
    this.engine.dispose();
    try {
      this.hiss.stop();
    } catch {
      // Already stopped.
    }
    this.hiss.disconnect();
    for (const node of this.nodes) node.disconnect();
  }
}
