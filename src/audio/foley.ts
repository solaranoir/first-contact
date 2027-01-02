import type { Location } from '../domain/index.ts';

/**
 * GUG-071: movement and equipment sounds, synthesized (AUDIO-STYLE-GUIDE §5.2, procedural §7.1).
 * Footsteps vary in pitch, level and timbre on every step and never repeat the same variant twice
 * running, so walking doesn't become a loop. Equipment cues are honest mechanical sounds.
 */

export type Surface = 'dirt' | 'gravel' | 'grating';
export type Walker = 'player' | 'scout';
export type FoleyName = 'latch' | 'fabric' | 'toolbox' | 'fuseSeat' | 'cableUncoil' | 'machinery';

/** The ground underfoot. The cabin porch isn't walkable, so each territory has one surface. */
export function surfaceFor(location: Location): Surface {
  if (location === 'observatory' || location === 'wayfarer') return 'grating'; // deck plating
  return location === 'canyon' ? 'gravel' : 'dirt';
}

/** World units walked per footstep: Scout's paws are lighter and quicker (§5.2). */
export const STRIDE: Readonly<Record<Walker, number>> = { player: 30, scout: 18 };

/** Counts distance walked and says when a foot lands. Jumps (teleports, relocations) don't count. */
export class StrideCounter {
  private travelled = 0;
  constructor(private readonly stride: number, private readonly maxStep = 40) {}

  /** Returns true when this movement completes a stride. */
  add(distance: number): boolean {
    if (!(distance > 0) || distance > this.maxStep) return false;
    this.travelled += distance;
    if (this.travelled < this.stride) return false;
    this.travelled %= this.stride;
    return true;
  }

  reset(): void {
    this.travelled = 0;
  }
}

/** Variant choice that never repeats the previous one. */
export function nextVariant(previous: number, count: number, random: () => number = Math.random): number {
  if (count <= 1) return 0;
  if (previous < 0 || previous >= count) return Math.floor(random() * count);
  const pick = Math.floor(random() * (count - 1));
  return pick >= previous ? pick + 1 : pick;
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();
function whiteNoise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

interface NoiseHit {
  filter: BiquadFilterType;
  frequency: number;
  q?: number;
  duration: number;
  level: number;
  delay?: number;
}

function noiseHit(ctx: BaseAudioContext, out: AudioNode, at: number, hit: NoiseHit): AudioScheduledSourceNode {
  const t = at + (hit.delay ?? 0);
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  src.buffer = whiteNoise(ctx);
  filter.type = hit.filter;
  filter.frequency.setValueAtTime(hit.frequency, t);
  filter.Q.setValueAtTime(hit.q ?? 0.8, t);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(hit.level, t + Math.min(0.008, hit.duration / 4));
  env.gain.exponentialRampToValueAtTime(0.0001, t + hit.duration);
  src.connect(filter);
  filter.connect(env);
  env.connect(out);
  src.start(t, Math.random() * 0.8);
  src.stop(t + hit.duration + 0.02);
  src.addEventListener('ended', () => {
    filter.disconnect();
    env.disconnect();
  });
  return src;
}

interface ToneHit {
  type?: OscillatorType;
  from: number;
  to?: number;
  duration: number;
  level: number;
  delay?: number;
}

function toneHit(ctx: BaseAudioContext, out: AudioNode, at: number, hit: ToneHit): AudioScheduledSourceNode {
  const t = at + (hit.delay ?? 0);
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = hit.type ?? 'sine';
  osc.frequency.setValueAtTime(hit.from, t);
  if (hit.to !== undefined) osc.frequency.exponentialRampToValueAtTime(hit.to, t + hit.duration);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(hit.level, t + Math.min(0.006, hit.duration / 4));
  env.gain.exponentialRampToValueAtTime(0.0001, t + hit.duration);
  osc.connect(env);
  env.connect(out);
  osc.start(t);
  osc.stop(t + hit.duration + 0.02);
  osc.addEventListener('ended', () => env.disconnect());
  return osc;
}

/** Four timbre variants per surface; pitch and level vary on top (±3%, ±2 dB). */
const FOOTSTEP_VARIANTS: Readonly<Record<Surface, readonly NoiseHit[][]>> = {
  dirt: [
    [{ filter: 'lowpass', frequency: 520, duration: 0.07, level: 0.5 }],
    [{ filter: 'lowpass', frequency: 600, duration: 0.08, level: 0.45 }],
    [{ filter: 'lowpass', frequency: 460, duration: 0.065, level: 0.5 }],
    [{ filter: 'lowpass', frequency: 680, duration: 0.075, level: 0.42 }],
  ],
  gravel: [
    [{ filter: 'bandpass', frequency: 2600, q: 1.2, duration: 0.05, level: 0.35 }, { filter: 'bandpass', frequency: 3200, q: 2, duration: 0.03, level: 0.2, delay: 0.03 }],
    [{ filter: 'bandpass', frequency: 2300, q: 1.2, duration: 0.06, level: 0.35 }, { filter: 'bandpass', frequency: 2900, q: 2, duration: 0.03, level: 0.18, delay: 0.025 }],
    [{ filter: 'bandpass', frequency: 2800, q: 1, duration: 0.05, level: 0.32 }, { filter: 'bandpass', frequency: 3500, q: 2, duration: 0.025, level: 0.2, delay: 0.04 }],
    [{ filter: 'bandpass', frequency: 2450, q: 1.4, duration: 0.055, level: 0.34 }, { filter: 'lowpass', frequency: 700, duration: 0.05, level: 0.25 }],
  ],
  grating: [
    [{ filter: 'bandpass', frequency: 1500, q: 3, duration: 0.06, level: 0.32 }],
    [{ filter: 'bandpass', frequency: 1350, q: 3, duration: 0.07, level: 0.3 }],
    [{ filter: 'bandpass', frequency: 1650, q: 3, duration: 0.055, level: 0.32 }],
    [{ filter: 'bandpass', frequency: 1200, q: 2.5, duration: 0.07, level: 0.3 }],
  ],
};
export const FOOTSTEP_VARIANT_COUNT = 4;

/**
 * Scout is lighter and quieter (§5.2: paws never louder than the UI). Measured peaks in Chromium:
 * player steps −21 to −26 dBFS, Scout −27 to −35, against the UI click's −9.
 */
const WALKER_LEVEL: Readonly<Record<Walker, number>> = { player: 0.44, scout: 0.22 };
const WALKER_PITCH: Readonly<Record<Walker, number>> = { player: 1, scout: 1.5 };

export function footstep(
  ctx: BaseAudioContext,
  out: AudioNode,
  at: number,
  surface: Surface,
  walker: Walker,
  variant: number,
  random: () => number = Math.random,
): AudioScheduledSourceNode[] {
  const pitch = WALKER_PITCH[walker] * (0.97 + random() * 0.06);
  const level = WALKER_LEVEL[walker] * 10 ** ((random() * 4 - 2) / 20);
  const hits = FOOTSTEP_VARIANTS[surface][variant % FOOTSTEP_VARIANT_COUNT]!;
  const sources = hits.map((h) => noiseHit(ctx, out, at, { ...h, frequency: h.frequency * pitch, level: h.level * level }));
  // The grating rings faintly under a boot.
  if (surface === 'grating' && walker === 'player') sources.push(toneHit(ctx, out, at, { type: 'triangle', from: 1900 * pitch, duration: 0.09, level: 0.02 * level * 4 }));
  return sources;
}

/** Equipment and handling cues. */
export const FOLEY: Readonly<Record<FoleyName, (ctx: BaseAudioContext, out: AudioNode, at: number) => AudioScheduledSourceNode[]>> = {
  // Steel locker latch: a click, then the door's short metal swing.
  latch: (ctx, out, at) => [
    toneHit(ctx, out, at, { type: 'square', from: 1400, duration: 0.015, level: 0.18 }),
    noiseHit(ctx, out, at, { filter: 'bandpass', frequency: 900, q: 4, duration: 0.18, level: 0.12, delay: 0.03 }),
  ],
  // Canvas satchel: a soft fabric swish.
  fabric: (ctx, out, at) => [
    noiseHit(ctx, out, at, { filter: 'bandpass', frequency: 1800, q: 0.7, duration: 0.22, level: 0.14 }),
    noiseHit(ctx, out, at, { filter: 'bandpass', frequency: 2400, q: 0.9, duration: 0.12, level: 0.08, delay: 0.1 }),
  ],
  // Workshop: tools shifting in a steel box.
  toolbox: (ctx, out, at) => [
    toneHit(ctx, out, at, { type: 'triangle', from: 2100, duration: 0.05, level: 0.12 }),
    toneHit(ctx, out, at, { type: 'triangle', from: 1650, duration: 0.06, level: 0.1, delay: 0.07 }),
    noiseHit(ctx, out, at, { filter: 'lowpass', frequency: 500, duration: 0.12, level: 0.2, delay: 0.02 }),
  ],
  // Fuse pressed home: a firm snap.
  fuseSeat: (ctx, out, at) => [
    noiseHit(ctx, out, at, { filter: 'bandpass', frequency: 2000, q: 2, duration: 0.03, level: 0.25 }),
    toneHit(ctx, out, at, { type: 'square', from: 220, to: 160, duration: 0.06, level: 0.12, delay: 0.01 }),
  ],
  // Cable uncoiling and seating: a rubbery slide and a brass terminal click.
  cableUncoil: (ctx, out, at) => [
    noiseHit(ctx, out, at, { filter: 'bandpass', frequency: 700, q: 1.5, duration: 0.35, level: 0.12 }),
    toneHit(ctx, out, at, { type: 'square', from: 1250, duration: 0.015, level: 0.15, delay: 0.38 }),
  ],
  // A heavy switch thrown, with a short mechanical clunk.
  machinery: (ctx, out, at) => [
    toneHit(ctx, out, at, { type: 'square', from: 130, to: 80, duration: 0.1, level: 0.18 }),
    noiseHit(ctx, out, at, { filter: 'lowpass', frequency: 400, duration: 0.14, level: 0.25 }),
  ],
};

/** The equipment cue that opening a panel makes, if any. */
export const PANEL_FOLEY: Readonly<Partial<Record<string, FoleyName>>> = {
  locker: 'latch',
  inventory: 'fabric',
  workshop: 'toolbox',
};
