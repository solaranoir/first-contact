import type { CorrespondentId } from '../content/correspondence.ts';

/**
 * GUG-092: each correspondent's call tone, played on the Radio & Dialogue bus when one of their
 * letters arrives. Short, quiet and distinct; none pulses in threes (AUDIO-STYLE-GUIDE §2), and a
 * text notice always says who wrote.
 */

export type CallCue = 'callMara' | 'callInez' | 'callKit';
export const CALL_CUE_NAMES: readonly CallCue[] = ['callMara', 'callInez', 'callKit'];

export const CALL_FOR: Readonly<Record<CorrespondentId, CallCue>> = {
  'mara-venn': 'callMara',
  'inez-vale': 'callInez',
  'kit-rook': 'callKit',
};

type Note = readonly [delay: number, hz: number, dur: number, type: OscillatorType];

/** [delay s, frequency, duration s, waveform] */
export const CALL_NOTES: Readonly<Record<CallCue, readonly Note[]>> = {
  // Two low brass-like notes, rising (D3 → A3).
  callMara: [[0, 146.83, 0.22, 'sawtooth'], [0.24, 220, 0.3, 'sawtooth']],
  // A soft falling fifth (A4 → D4).
  callInez: [[0, 440, 0.35, 'sine'], [0.32, 293.66, 0.45, 'sine']],
  // A quick upward skip, like a bell on a mail bag (E5 → B5).
  callKit: [[0, 659.25, 0.12, 'triangle'], [0.1, 987.77, 0.2, 'triangle']],
};

const LEVEL: Readonly<Record<OscillatorType, number>> = { sawtooth: 0.18, sine: 0.45, triangle: 0.4, square: 0.15, custom: 0.3 };

export function playCall(ctx: BaseAudioContext, out: AudioNode, at: number, cue: CallCue): AudioScheduledSourceNode[] {
  return CALL_NOTES[cue].map(([delay, hz, dur, type]) => {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();
    const t = at + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'sawtooth' ? 1400 : 4000, t);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(LEVEL[type], t + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter);
    filter.connect(env);
    env.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    osc.addEventListener('ended', () => {
      filter.disconnect();
      env.disconnect();
    });
    return osc;
  });
}
