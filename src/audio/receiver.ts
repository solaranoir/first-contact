import type { ReceiverMix, SignalPattern } from '../domain/index.ts';

/**
 * GUG-072: the receiver's speaker, synthesized (AUDIO-STYLE-GUIDE §5.2). Band-limited static, the
 * dominant carrier in its own timbre (steady sonde tone, warbling mast harmonic, the beacon's
 * three-pulse), and soft clipping when the gain overloads. One voice while the panel is open,
 * updated smoothly as the dial and gain move.
 */

/** Carrier tone pitches: distinct, mid-band, well clear of the 8 kHz ceiling (§6). */
export const CARRIER_HZ: Readonly<Record<SignalPattern, number>> = { 'three-pulse': 880, steady: 660, warble: 520 };
/** The beacon's three pulses repeat on this cycle (seconds), matching the waterfall's rhythm. */
export const PULSE_CYCLE_S = 1.44;
const PULSE_ON_S = 0.12;
const PULSE_GAP_S = 0.12;

const STATIC_LEVEL = 0.22;
/**
 * The overload curve multiplies quiet signals about sixfold; this trim keeps overload distorted but
 * not louder than normal reception (measured in Chromium: about −25 dBFS RMS either way).
 */
const OVERLOAD_TRIM = 0.35;
const CARRIER_LEVEL = 0.2;
const RAMP_S = 0.06;

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function softClipCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i += 1) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

export interface ReceiverHost {
  track(source: AudioScheduledSourceNode, chain: AudioNode[]): void;
}

export class ReceiverVoice {
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly staticGain: GainNode;
  private readonly carrierGain: GainNode;
  private readonly pulseGain: GainNode;
  private readonly carrier: OscillatorNode;
  private readonly warbleDepth: GainNode;
  private readonly shaper: WaveShaperNode;
  private readonly output: GainNode;
  private readonly trim: GainNode;
  private pattern: SignalPattern | null = null;
  private pulseTimer: number | null = null;
  private stopped = false;

  constructor(private readonly ctx: BaseAudioContext, out: AudioNode, host: ReceiverHost) {
    const now = ctx.currentTime;
    this.output = ctx.createGain();
    this.output.gain.setValueAtTime(0.0001, now);
    this.output.gain.linearRampToValueAtTime(1, now + 0.15);
    this.output.connect(out);

    // The speaker: band-limited (about 300 Hz – 3 kHz) and clipped when overloaded.
    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = softClipCurve(1);
    const lowcut = ctx.createBiquadFilter();
    lowcut.type = 'highpass';
    lowcut.frequency.setValueAtTime(300, now);
    const highcut = ctx.createBiquadFilter();
    highcut.type = 'lowpass';
    highcut.frequency.setValueAtTime(3000, now);
    this.trim = ctx.createGain();
    this.trim.gain.setValueAtTime(1, now);
    this.shaper.connect(this.trim);
    this.trim.connect(lowcut);
    lowcut.connect(highcut);
    highcut.connect(this.output);

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer(ctx);
    noise.loop = true;
    this.staticGain = ctx.createGain();
    this.staticGain.gain.setValueAtTime(0, now);
    noise.connect(this.staticGain);
    this.staticGain.connect(this.shaper);
    noise.start(now);
    host.track(noise, [this.staticGain]);
    this.sources.push(noise);

    this.carrier = ctx.createOscillator();
    this.carrier.type = 'sine';
    this.carrierGain = ctx.createGain();
    this.carrierGain.gain.setValueAtTime(0, now);
    this.pulseGain = ctx.createGain();
    this.pulseGain.gain.setValueAtTime(1, now);
    this.carrier.connect(this.pulseGain);
    this.pulseGain.connect(this.carrierGain);
    this.carrierGain.connect(this.shaper);
    this.carrier.start(now);
    host.track(this.carrier, [this.pulseGain, this.carrierGain, lowcut, highcut, this.shaper, this.trim, this.output]);
    this.sources.push(this.carrier);

    // The mast harmonic's slow warble: a low LFO on the carrier's pitch.
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.6, now);
    this.warbleDepth = ctx.createGain();
    this.warbleDepth.gain.setValueAtTime(0, now);
    lfo.connect(this.warbleDepth);
    this.warbleDepth.connect(this.carrier.frequency);
    lfo.start(now);
    host.track(lfo, [this.warbleDepth]);
    this.sources.push(lfo);
  }

  update(mix: ReceiverMix): void {
    if (this.stopped) return;
    const now = this.ctx.currentTime;
    this.staticGain.gain.setTargetAtTime(mix.static * STATIC_LEVEL, now, RAMP_S);
    this.carrierGain.gain.setTargetAtTime(mix.carrier * CARRIER_LEVEL, now, RAMP_S);
    this.shaper.curve = softClipCurve(mix.overload ? 6 : 1);
    this.trim.gain.setTargetAtTime(mix.overload ? OVERLOAD_TRIM : 1, now, RAMP_S);
    if (mix.pattern !== this.pattern) {
      this.pattern = mix.pattern;
      if (mix.pattern) this.carrier.frequency.setTargetAtTime(CARRIER_HZ[mix.pattern], now, 0.03);
      this.warbleDepth.gain.setTargetAtTime(mix.pattern === 'warble' ? 35 : 0, now, 0.1);
      this.setPulsing(mix.pattern === 'three-pulse');
    }
  }

  /** The beacon gates its tone in threes; other carriers are continuous. */
  private setPulsing(on: boolean): void {
    if (this.pulseTimer !== null) {
      window.clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
    const g = this.pulseGain.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    if (!on) {
      g.setTargetAtTime(1, now, 0.02);
      return;
    }
    const schedule = () => {
      const t0 = this.ctx.currentTime + 0.02;
      for (let i = 0; i < 3; i += 1) {
        const t = t0 + i * (PULSE_ON_S + PULSE_GAP_S);
        g.setTargetAtTime(1, t, 0.008);
        g.setTargetAtTime(0, t + PULSE_ON_S, 0.008);
      }
    };
    g.setValueAtTime(0, now);
    schedule();
    this.pulseTimer = window.setInterval(schedule, PULSE_CYCLE_S * 1000);
  }

  get pulsing(): boolean {
    return this.pulseTimer !== null;
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.setPulsing(false);
    const now = this.ctx.currentTime;
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setTargetAtTime(0.0001, now, 0.04);
    for (const s of this.sources) {
      try {
        s.stop(now + 0.2);
      } catch {
        // Already stopped.
      }
    }
  }
}
