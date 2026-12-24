import type { ScoutExpression } from '../content/assets/portraits.ts';
import type { CompanionStatus } from '../game/companion/companionStatus.ts';
import type { DialoguePayload } from '../content/dialogue.ts';

/**
 * GUG-073: Scout's sounds, synthesized (AUDIO-STYLE-GUIDE §5.2). Friendly and soft: sniffing, a
 * huff, tail thumps, and a single bark at a find. No growls, whines or yelps; never louder than the
 * interface; never more than one bark at a time. All play on the Scout volume bus.
 *
 * Measured peaks in Chromium: bark −14 dBFS, sniffs about −15, tail thumps −19, huff −21, against
 * the UI click's −9.
 */

export type ScoutCue = 'dogCue' | 'scoutSniff' | 'scoutHuff' | 'scoutWag';
export const SCOUT_CUE_NAMES: readonly ScoutCue[] = ['dogCue', 'scoutSniff', 'scoutHuff', 'scoutWag'];

/** What Scout does when a dialogue shows him with this expression. */
export const EXPRESSION_CUE: Readonly<Record<ScoutExpression, ScoutCue>> = {
  sniffing: 'scoutSniff',
  happy: 'scoutWag',
  curious: 'scoutHuff',
  alert: 'scoutHuff',
};

/** The cue for the first line that shows Scout, if the dialogue shows him at all. */
export function scoutCueForDialogue(payload: DialoguePayload): ScoutCue | null {
  for (const line of payload.lines) {
    if (line.kind === 'action' && line.who === 'scout') return EXPRESSION_CUE[line.expression];
  }
  return null;
}

/** A huff when Scout gets back to the player after falling behind, at most this often. */
export const REUNION_COOLDOWN_MS = 20_000;

/** Returns the cue for a companion status change, if any: only catching up → back with her. */
export function reunionCue(previous: CompanionStatus, next: CompanionStatus): ScoutCue | null {
  return previous === 'catching-up' && next !== 'catching-up' ? 'scoutHuff' : null;
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseCache.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, buffer);
  }
  return buffer;
}

function puff(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  { type = 'bandpass', frequency, q = 1, duration, level }: { type?: BiquadFilterType; frequency: number; q?: number; duration: number; level: number },
): AudioScheduledSourceNode {
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  src.buffer = noise(ctx);
  filter.type = type;
  filter.frequency.setValueAtTime(frequency, t);
  filter.Q.setValueAtTime(q, t);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(level, t + duration * 0.3);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(filter);
  filter.connect(env);
  env.connect(out);
  src.start(t);
  src.stop(t + duration + 0.02);
  src.addEventListener('ended', () => {
    filter.disconnect();
    env.disconnect();
  });
  return src;
}

function voiced(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  { from, to, duration, level, formant }: { from: number; to: number; duration: number; level: number; formant: number },
): AudioScheduledSourceNode {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(formant, t);
  filter.Q.setValueAtTime(3, t);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(level, t + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(filter);
  filter.connect(env);
  env.connect(out);
  osc.start(t);
  osc.stop(t + duration + 0.02);
  osc.addEventListener('ended', () => {
    filter.disconnect();
    env.disconnect();
  });
  return osc;
}

export const SCOUT_CUES: Readonly<Record<ScoutCue, (ctx: BaseAudioContext, out: AudioNode, at: number) => AudioScheduledSourceNode[]>> = {
  // A single friendly "wuff" at a find: a breathy onset into a short falling voiced bark.
  dogCue: (ctx, out, at) => [
    puff(ctx, out, at, { frequency: 1200, q: 0.8, duration: 0.05, level: 0.25 }),
    voiced(ctx, out, at + 0.015, { from: 420, to: 300, duration: 0.17, level: 0.5, formant: 900 }),
  ],
  // Three quick sniffs.
  scoutSniff: (ctx, out, at) =>
    [0, 0.11, 0.22].map((d, i) => puff(ctx, out, at + d, { type: 'highpass', frequency: 2600 + i * 150, duration: 0.07, level: 0.12 })),
  // A soft, contented huff through the nose.
  scoutHuff: (ctx, out, at) => [puff(ctx, out, at, { frequency: 700, q: 0.7, duration: 0.28, level: 0.3 })],
  // Tail thumping on the ground: three soft low thuds.
  scoutWag: (ctx, out, at) =>
    [0, 0.17, 0.34].map((d) => puff(ctx, out, at + d, { type: 'lowpass', frequency: 260, duration: 0.09, level: 0.6 })),
};
