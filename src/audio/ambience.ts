import type { Location } from '../domain/index.ts';

/**
 * GUG-070: territory soundscapes, synthesized at run time (AUDIO-STYLE-GUIDE §3, §7.1 procedural).
 * Each territory has its own bed (constant filtered noise and hum, with slow gusts) and its own
 * spot sounds at random intervals. Each bed is an independent loop with its own gain and scheduler;
 * changing territory crossfades between them.
 */

export type AmbienceKey = 'ranch' | 'canyon' | 'observatory-dark' | 'observatory-powered' | 'wayfarer';
export const AMBIENCE_KEYS: readonly AmbienceKey[] = ['ranch', 'canyon', 'observatory-dark', 'observatory-powered', 'wayfarer'];

/** The soundscape for where the player is. The observatory changes when its power is restored. */
export function ambienceFor(location: Location, powerRestored: boolean): AmbienceKey {
  if (location === 'observatory') return powerRestored ? 'observatory-powered' : 'observatory-dark';
  if (location === 'wayfarer') return 'wayfarer';
  return location === 'canyon' ? 'canyon' : 'ranch';
}

export const CROSSFADE_S = 2;

type NoiseColour = 'pink' | 'brown';

interface NoiseLayer {
  colour: NoiseColour;
  filter: BiquadFilterType;
  frequency: number;
  q: number;
  level: number;
  /** A slow wobble of the filter frequency: wind gusts. */
  gust?: { rateHz: number; depthHz: number };
}

interface HumLayer {
  frequency: number;
  level: number;
}

type SpotSynth = (ctx: BaseAudioContext, out: AudioNode, at: number, noise: (c: NoiseColour) => AudioBuffer) => AudioScheduledSourceNode[];

interface SpotSound {
  name: string;
  minGapS: number;
  maxGapS: number;
  synth: SpotSynth;
}

export interface AmbienceSpec {
  noise: NoiseLayer[];
  hum: HumLayer[];
  spots: SpotSound[];
}

/** A short enveloped oscillator, optionally gliding. */
function blip(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  { type = 'sine', from, to, duration, level }: { type?: OscillatorType; from: number; to?: number; duration: number; level: number },
): AudioScheduledSourceNode {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  if (to !== undefined) osc.frequency.exponentialRampToValueAtTime(to, at + duration);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(level, at + Math.min(0.02, duration / 4));
  env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(env);
  env.connect(out);
  osc.start(at);
  osc.stop(at + duration + 0.02);
  osc.addEventListener('ended', () => env.disconnect());
  return osc;
}

/** A short burst of filtered noise. */
function burst(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  buffer: AudioBuffer,
  { frequency, q = 1, duration, level }: { frequency: number; q?: number; duration: number; level: number },
): AudioScheduledSourceNode {
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  src.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(frequency, at);
  filter.Q.setValueAtTime(q, at);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(level, at + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  src.connect(filter);
  filter.connect(env);
  env.connect(out);
  src.start(at, Math.random() * Math.max(0, buffer.duration - duration - 0.1));
  src.stop(at + duration + 0.02);
  src.addEventListener('ended', () => {
    filter.disconnect();
    env.disconnect();
  });
  return src;
}

// Spot sounds. Quiet, short, nothing threatening (style guide §3, §6).
const cricket: SpotSynth = (ctx, out, at) =>
  Array.from({ length: 3 + Math.floor(Math.random() * 3) }, (_, i) =>
    blip(ctx, out, at + i * 0.07, { from: 4300 + Math.random() * 200, duration: 0.035, level: 0.05 }),
  );
const windmillCreak: SpotSynth = (ctx, out, at) => [
  blip(ctx, out, at, { type: 'sawtooth', from: 190, to: 140, duration: 0.6, level: 0.025 }),
];
const pennantFlutter: SpotSynth = (ctx, out, at, noise) =>
  Array.from({ length: 4 }, (_, i) => burst(ctx, out, at + i * 0.09, noise('pink'), { frequency: 900, q: 2, duration: 0.08, level: 0.05 }));
const pebbles: SpotSynth = (ctx, out, at, noise) =>
  Array.from({ length: 4 + Math.floor(Math.random() * 4) }, (_, i) =>
    burst(ctx, out, at + i * (0.05 + Math.random() * 0.08), noise('pink'), { frequency: 2400 + Math.random() * 1200, q: 4, duration: 0.03, level: 0.06 }),
  );
const distantCry: SpotSynth = (ctx, out, at) => [
  blip(ctx, out, at, { from: 1700, to: 1150, duration: 0.9, level: 0.018 }),
];
const metalTick: SpotSynth = (ctx, out, at) => [blip(ctx, out, at, { type: 'triangle', from: 2200, duration: 0.04, level: 0.04 })];
const drip: SpotSynth = (ctx, out, at) => [blip(ctx, out, at, { from: 950, to: 520, duration: 0.07, level: 0.04 })];
const relayClick: SpotSynth = (ctx, out, at) => [
  blip(ctx, out, at, { type: 'square', from: 1200, duration: 0.012, level: 0.03 }),
  blip(ctx, out, at + 0.05, { type: 'square', from: 1100, duration: 0.012, level: 0.025 }),
];
const rackBeep: SpotSynth = (ctx, out, at) => [blip(ctx, out, at, { from: 1046.5, duration: 0.09, level: 0.02 })];

export const AMBIENCE: Readonly<Record<AmbienceKey, AmbienceSpec>> = {
  // Light wind, dusk crickets, windmill and pennant.
  ranch: {
    noise: [{ colour: 'pink', filter: 'lowpass', frequency: 700, q: 0.7, level: 0.16, gust: { rateHz: 0.06, depthHz: 260 } }],
    hum: [],
    spots: [
      { name: 'cricket', minGapS: 6, maxGapS: 14, synth: cricket },
      { name: 'windmill-creak', minGapS: 14, maxGapS: 30, synth: windmillCreak },
      { name: 'pennant-flutter', minGapS: 18, maxGapS: 40, synth: pennantFlutter },
    ],
  },
  // Deeper, gustier wind with a canyon resonance; pebbles and a distant cry.
  canyon: {
    noise: [
      { colour: 'brown', filter: 'lowpass', frequency: 420, q: 0.8, level: 0.3, gust: { rateHz: 0.045, depthHz: 220 } },
      { colour: 'pink', filter: 'bandpass', frequency: 320, q: 6, level: 0.06, gust: { rateHz: 0.03, depthHz: 60 } },
    ],
    hum: [],
    spots: [
      { name: 'pebbles', minGapS: 9, maxGapS: 22, synth: pebbles },
      { name: 'distant-cry', minGapS: 25, maxGapS: 60, synth: distantCry },
    ],
  },
  // A large cold room: low room tone, faint wind at the gate, settling metal, a drip.
  'observatory-dark': {
    noise: [
      { colour: 'brown', filter: 'lowpass', frequency: 220, q: 0.7, level: 0.22 },
      { colour: 'pink', filter: 'bandpass', frequency: 500, q: 1.5, level: 0.03, gust: { rateHz: 0.05, depthHz: 150 } },
    ],
    hum: [],
    spots: [
      { name: 'metal-tick', minGapS: 6, maxGapS: 16, synth: metalTick },
      { name: 'drip', minGapS: 8, maxGapS: 20, synth: drip },
    ],
  },
  // The same room powered: a low electrical hum, fans, relay clicks and status beeps.
  'observatory-powered': {
    noise: [
      { colour: 'brown', filter: 'lowpass', frequency: 220, q: 0.7, level: 0.2 },
      { colour: 'pink', filter: 'bandpass', frequency: 1400, q: 0.8, level: 0.025 },
    ],
    hum: [
      { frequency: 60, level: 0.05 },
      { frequency: 120, level: 0.02 },
    ],
    spots: [
      { name: 'relay-click', minGapS: 6, maxGapS: 14, synth: relayClick },
      { name: 'rack-beep', minGapS: 10, maxGapS: 24, synth: rackBeep },
    ],
  },
  // GUG-044: the Wayfarer's cabin: a warm low engine hum, quiet room tone and the odd settling tick.
  wayfarer: {
    noise: [
      { colour: 'brown', filter: 'lowpass', frequency: 260, q: 0.7, level: 0.18 },
      { colour: 'pink', filter: 'bandpass', frequency: 900, q: 0.8, level: 0.015 },
    ],
    hum: [
      { frequency: 55, level: 0.045 },
      { frequency: 110, level: 0.015 },
    ],
    spots: [{ name: 'metal-tick', minGapS: 9, maxGapS: 22, synth: metalTick }],
  },
};

/** Seconds of noise per buffer; with random start points the loop is never heard repeating. */
export const NOISE_SECONDS = 10;

export function makeNoise(ctx: BaseAudioContext, colour: NoiseColour, random: () => number = Math.random): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * NOISE_SECONDS);
  const fade = Math.floor(ctx.sampleRate * 0.05);
  // Generate a short tail past the end; the start fades in from it, so the last sample runs
  // straight on into the first and the loop point never clicks.
  const raw = new Float32Array(length + fade);
  let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const white = random() * 2 - 1;
    if (colour === 'pink') {
      // Paul Kellet's economy pink filter.
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      raw[i] = (b0 + b1 + b2 + white * 0.1848) * 0.2;
    } else {
      last = (last + 0.02 * white) / 1.02;
      raw[i] = last * 3.5;
    }
  }
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    const k = i < fade ? i / fade : 1;
    data[i] = raw[i]! * k + (i < fade ? raw[length + i]! * (1 - k) : 0);
  }
  // Keep peaks inside full scale; the layer levels set loudness.
  let peak = 0;
  for (let i = 0; i < length; i += 1) peak = Math.max(peak, Math.abs(data[i]!));
  if (peak > 0.95) for (let i = 0; i < length; i += 1) data[i] = (data[i]! * 0.95) / peak;
  return buffer;
}

interface Bed {
  key: AmbienceKey;
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
  timers: number[];
}

export interface AmbienceHost {
  /** Whether a spot sound would be heard now (running, unmuted, audible volume). */
  audible(): boolean;
  /** Registers a source so it is disconnected when it ends and counted in diagnostics. */
  track(source: AudioScheduledSourceNode, chain: AudioNode[]): void;
}

/** Plays one territory bed at a time on the given bus, crossfading on change. */
export class AmbienceEngine {
  private current: Bed | null = null;
  private readonly fading = new Set<Bed>();
  private readonly noise = new Map<NoiseColour, AudioBuffer>();
  private readonly releaseTimers = new Map<number, () => void>();

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly bus: AudioNode,
    private readonly host: AmbienceHost,
  ) {}

  get key(): AmbienceKey | null {
    return this.current?.key ?? null;
  }

  /** Beds sounding now, the outgoing one during a crossfade included. */
  get beds(): number {
    return (this.current ? 1 : 0) + this.fading.size;
  }

  get timers(): number {
    let n = this.current?.timers.length ?? 0;
    for (const bed of this.fading) n += bed.timers.length;
    return n;
  }

  set(key: AmbienceKey | null): void {
    if (this.current?.key === key) return;
    if (this.current) this.fadeOut(this.current);
    this.current = key ? this.start(key) : null;
  }

  dispose(): void {
    for (const release of [...this.releaseTimers.values()]) release();
    for (const bed of [...this.fading, ...(this.current ? [this.current] : [])]) this.stop(bed, 0);
    this.fading.clear();
    this.current = null;
  }

  private buffer(colour: NoiseColour): AudioBuffer {
    let buffer = this.noise.get(colour);
    if (!buffer) {
      buffer = makeNoise(this.ctx, colour);
      this.noise.set(colour, buffer);
    }
    return buffer;
  }

  private start(key: AmbienceKey): Bed {
    const spec = AMBIENCE[key];
    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1, now + CROSSFADE_S);
    gain.connect(this.bus);
    const bed: Bed = { key, gain, sources: [], timers: [] };

    for (const layer of spec.noise) {
      const src = this.ctx.createBufferSource();
      const buffer = this.buffer(layer.colour);
      src.buffer = buffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = layer.filter;
      filter.frequency.setValueAtTime(layer.frequency, now);
      filter.Q.setValueAtTime(layer.q, now);
      const level = this.ctx.createGain();
      level.gain.setValueAtTime(layer.level, now);
      src.connect(filter);
      filter.connect(level);
      level.connect(gain);
      src.start(now, Math.random() * buffer.duration);
      this.host.track(src, [filter, level]);
      bed.sources.push(src);
      if (layer.gust) {
        const lfo = this.ctx.createOscillator();
        const depth = this.ctx.createGain();
        lfo.frequency.setValueAtTime(layer.gust.rateHz * (0.8 + Math.random() * 0.4), now);
        depth.gain.setValueAtTime(layer.gust.depthHz, now);
        lfo.connect(depth);
        depth.connect(filter.frequency);
        lfo.start(now);
        this.host.track(lfo, [depth]);
        bed.sources.push(lfo);
      }
    }
    for (const hum of spec.hum) {
      const osc = this.ctx.createOscillator();
      const level = this.ctx.createGain();
      osc.frequency.setValueAtTime(hum.frequency, now);
      level.gain.setValueAtTime(hum.level, now);
      osc.connect(level);
      level.connect(gain);
      osc.start(now);
      this.host.track(osc, [level]);
      bed.sources.push(osc);
    }
    spec.spots.forEach((spot, i) => this.schedule(bed, spot, i));
    return bed;
  }

  /** Each spot sound has its own random timer chain, so they never line up into a pattern. */
  private schedule(bed: Bed, spot: SpotSound, slot: number): void {
    const gap = (spot.minGapS + Math.random() * (spot.maxGapS - spot.minGapS)) * 1000;
    bed.timers[slot] = window.setTimeout(() => {
      // Never queue sounds on a suspended context (hidden tab): they would all play on return.
      if (this.host.audible()) {
        for (const src of spot.synth(this.ctx, bed.gain, this.ctx.currentTime + 0.02, (c) => this.buffer(c))) {
          this.host.track(src, []);
        }
      }
      this.schedule(bed, spot, slot);
    }, gap);
  }

  private fadeOut(bed: Bed): void {
    this.fading.add(bed);
    this.stop(bed, CROSSFADE_S);
  }

  private stop(bed: Bed, fadeS: number): void {
    for (const t of bed.timers) window.clearTimeout(t);
    bed.timers = [];
    const now = this.ctx.currentTime;
    bed.gain.gain.cancelScheduledValues(now);
    bed.gain.gain.setValueAtTime(Math.max(0.0001, bed.gain.gain.value), now);
    bed.gain.gain.linearRampToValueAtTime(0.0001, now + Math.max(0.01, fadeS));
    const end = now + fadeS + 0.05;
    for (const src of bed.sources) {
      try {
        src.stop(end);
      } catch {
        // Already stopped.
      }
    }
    let released = false;
    // Released on a wall-clock timer after the fade, not only on 'ended': a context whose clock
    // doesn't advance (no audio device, CI) never fires 'ended', and the bed would linger.
    const timer = fadeS > 0 ? window.setTimeout(() => release(), (fadeS + 0.15) * 1000) : undefined;
    const release = () => {
      if (released) return;
      released = true;
      if (timer !== undefined) {
        window.clearTimeout(timer);
        this.releaseTimers.delete(timer);
      }
      bed.gain.disconnect();
      this.fading.delete(bed);
    };
    if (timer === undefined) {
      release();
      return;
    }
    this.releaseTimers.set(timer, release);
    bed.sources[bed.sources.length - 1]?.addEventListener('ended', release);
  }
}
