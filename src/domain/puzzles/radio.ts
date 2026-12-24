export const RADIO_BAND_MIN_HZ = 7_100_000;
export const RADIO_BAND_MAX_HZ = 7_125_000;
export const RADIO_STEP_HZ = 100;
export const RADIO_TARGET_HZ = 7_113_000;
export const RADIO_TOLERANCE_HZ = 200;
export const RADIO_RANCH_NOISE_PENALTY = 10;
export const RADIO_DETECTION_THRESHOLD = 85;

/**
 * GUG-019: deterministic signal fixtures for the ranch receiver. The Meridian beacon is the only
 * carrier that can be identified; the others are there to be heard, ruled out and explained.
 */
export type SignalPattern = 'three-pulse' | 'steady' | 'warble';

export interface SignalFixture {
  readonly id: string;
  readonly frequencyHz: number;
  /** Strength (%) at the carrier's centre, before noise and gain. */
  readonly peakStrength: number;
  readonly pattern: SignalPattern;
  /** Readout when the dial sits on this carrier. Never names a frequency. */
  readonly description: string;
  /** Why Identify Signal refuses it (decoys only). */
  readonly refusal?: string;
}

export const RADIO_SIGNALS: readonly SignalFixture[] = [
  {
    id: 'meridian-beacon',
    frequencyHz: RADIO_TARGET_HZ,
    peakStrength: 100,
    pattern: 'three-pulse',
    description: 'LOCK READY — Clear three-pulse Meridian distress beacon cutting through the static.',
  },
  {
    id: 'weather-sonde',
    frequencyHz: 7_104_500,
    peakStrength: 72,
    pattern: 'steady',
    description: 'A steady, unmodulated tone. Sounds like an automated weather sonde, not a call for help.',
    refusal: 'That carrier is a steady weather-sonde tone, not the repeating distress pattern.',
  },
  {
    id: 'mast-harmonic',
    frequencyHz: 7_121_000,
    peakStrength: 58,
    pattern: 'warble',
    description: 'A slow warble that rises and falls with the wind. Likely a harmonic from the ranch mast itself.',
    refusal: 'That warble is interference from the ranch mast, not a transmission.',
  },
];

export const BEACON_SIGNAL = RADIO_SIGNALS[0]!;

/** RF gain steps. 3 is the receiver's default and matches the pre-GUG-019 behaviour exactly. */
export const RADIO_GAIN_MIN = 1;
export const RADIO_GAIN_MAX = 5;
export const RADIO_DEFAULT_GAIN = 3;
/**
 * How gain changes the usable strength: too little buries the carrier, too much overloads the
 * front end. Levels 2–4 can all lock the beacon when tuned well; 1 and 5 cannot.
 */
const GAIN_STRENGTH_ADJUST: Record<number, number> = { 1: -12, 2: -4, 3: 0, 4: -2, 5: -15 };

export function clampGain(gain: number): number {
  return Number.isFinite(gain) ? Math.max(RADIO_GAIN_MIN, Math.min(RADIO_GAIN_MAX, Math.round(gain))) : RADIO_DEFAULT_GAIN;
}

function carrierStrength(signal: SignalFixture, hz: number, noisePenalty: number, gain: number): number {
  const raw = signal.peakStrength - Math.abs(hz - signal.frequencyHz) / 50 - noisePenalty + (GAIN_STRENGTH_ADJUST[gain] ?? 0);
  return Math.max(0, Math.min(100, Math.round(raw * 10) / 10));
}

export interface RadioEvaluation {
  frequencyHz: number;
  frequencyMhzLabel: string;
  noiseFloor: number;
  gain: number;
  strength: number;
  deltaHz: number;
  inBand: boolean;
  inTolerance: boolean;
  eligible: boolean;
  /** The carrier heard most strongly at this dial position, or null over the noise floor. */
  dominant: SignalFixture | null;
  /** The beacon would lock here at the default gain, but not at this gain. */
  gainBlocksLock: boolean;
  signalDescription: string;
  directionHint: string;
}

export function formatFrequencyMhz(frequencyHz: number): string {
  return `${(frequencyHz / 1_000_000).toFixed(4)} MHz`;
}

export function evaluateRadioSignal(
  frequencyHz: number,
  noisePenalty: number = RADIO_RANCH_NOISE_PENALTY,
  gainInput: number = RADIO_DEFAULT_GAIN,
): RadioEvaluation {
  const gain = clampGain(gainInput);
  const validNum = Number.isFinite(frequencyHz);
  const intHz = validNum ? Math.round(frequencyHz) : RADIO_BAND_MIN_HZ;
  const inBand = validNum && intHz >= RADIO_BAND_MIN_HZ && intHz <= RADIO_BAND_MAX_HZ;
  const deltaHz = Math.abs(intHz - RADIO_TARGET_HZ);
  const inTolerance = inBand && deltaHz <= RADIO_TOLERANCE_HZ;

  let strength = 0;
  let dominant: SignalFixture | null = null;
  if (inBand) {
    for (const signal of RADIO_SIGNALS) {
      const s = carrierStrength(signal, intHz, noisePenalty, gain);
      if (s > strength) {
        strength = s;
        dominant = signal;
      }
    }
  }
  const beaconStrength = inBand ? carrierStrength(BEACON_SIGNAL, intHz, noisePenalty, gain) : 0;
  const eligible = inTolerance && dominant === BEACON_SIGNAL && beaconStrength >= RADIO_DETECTION_THRESHOLD;
  const gainBlocksLock =
    !eligible && inTolerance && carrierStrength(BEACON_SIGNAL, intHz, noisePenalty, RADIO_DEFAULT_GAIN) >= RADIO_DETECTION_THRESHOLD;

  let signalDescription: string;
  if (!inBand) {
    signalDescription = 'Out of tutorial receiver band (7.1000 – 7.1250 MHz).';
  } else if (eligible) {
    signalDescription = BEACON_SIGNAL.description;
  } else if (gainBlocksLock) {
    signalDescription =
      gain > RADIO_DEFAULT_GAIN
        ? 'Something pulses in threes here, but the front end is overloaded and clipping. Back the gain off.'
        : 'Something pulses in threes here, but it is buried in hiss at this gain. Bring the gain up.';
  } else if (dominant && dominant !== BEACON_SIGNAL && strength >= 25) {
    signalDescription = dominant.description;
  } else if (strength >= 60) {
    signalDescription = 'Strong carrier ripple emerging from desert static. Fine-tune in 100 Hz steps.';
  } else if (strength >= 25) {
    signalDescription = 'Faint harmonic pulse buried in atmospheric hiss. Keep sweeping toward stronger reception.';
  } else {
    signalDescription = 'Quiet cosmic dust floor — only background solar static detected.';
  }

  let directionHint: string;
  if (!inBand) {
    directionHint = 'Tune back inside 7.1000–7.1250 MHz.';
  } else if (eligible) {
    directionHint = 'Signal locked! Press Identify Signal to log the distress beacon.';
  } else if (gainBlocksLock) {
    directionHint = 'The dial is on the beacon; the gain is what is stopping the lock.';
  } else if (intHz < RADIO_TARGET_HZ) {
    directionHint = 'From where the dial sits now, the signal is stronger higher up the band.';
  } else {
    directionHint = 'From where the dial sits now, the signal is stronger lower down the band.';
  }

  return {
    frequencyHz: intHz,
    frequencyMhzLabel: formatFrequencyMhz(intHz),
    noiseFloor: noisePenalty,
    gain,
    strength,
    deltaHz,
    inBand,
    inTolerance,
    eligible,
    dominant,
    gainBlocksLock,
    signalDescription,
    directionHint,
  };
}

// ── Spectrum and waterfall (GUG-019) ─────────────────────────────────────────────────────────────

/** Spectrum frames advance one tick per this many milliseconds. */
export const RADIO_TICK_MS = 120;
/** The three-pulse pattern: ticks within each 16-tick cycle when the beacon is keyed. */
const BEACON_KEYED = new Set([0, 1, 3, 4, 6, 7]);
/** A tick on which every carrier is keyed, used for a still frame (reduced motion). */
export const RADIO_STILL_TICK = 0;
/** Half-width of a carrier's trace on the display, in Hz. */
const CARRIER_WIDTH_HZ = 700;

/** Deterministic noise in [0, 1) for a bin and tick: the same inputs always draw the same frame. */
export function radioNoise(bin: number, tick: number): number {
  let h = Math.imul(bin + 1, 0x9e3779b1) ^ Math.imul(tick + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4_294_967_296;
}

/** How strongly a carrier's pattern is keyed on this tick, 0–1. */
export function patternLevel(pattern: SignalPattern, tick: number): number {
  const t = ((tick % 16) + 16) % 16;
  if (pattern === 'three-pulse') return BEACON_KEYED.has(t) ? 1 : 0.12;
  if (pattern === 'warble') return 0.55 + 0.45 * Math.cos((tick / 24) * Math.PI * 2);
  return 1;
}

/** Display gain multiplier for each gain step. */
const DISPLAY_GAIN: Record<number, number> = { 1: 0.35, 2: 0.7, 3: 1, 4: 1.35, 5: 1.9 };

export function binFrequencyHz(bin: number, bins: number): number {
  return RADIO_BAND_MIN_HZ + ((RADIO_BAND_MAX_HZ - RADIO_BAND_MIN_HZ) * bin) / (bins - 1);
}

/**
 * One spectrum frame: `bins` magnitudes in [0, 1] across the band. Carriers are shaped peaks keyed
 * by their pattern; the noise floor rises with gain; anything over 1 clips (overload at high gain).
 */
export function radioSpectrumFrame(gainInput: number, tick: number, bins = 96): number[] {
  const gain = clampGain(gainInput);
  const k = DISPLAY_GAIN[gain] ?? 1;
  const out: number[] = [];
  for (let b = 0; b < bins; b++) {
    const hz = binFrequencyHz(b, bins);
    let level = 0.06 + 0.1 * radioNoise(b, tick);
    for (const s of RADIO_SIGNALS) {
      const d = (hz - s.frequencyHz) / CARRIER_WIDTH_HZ;
      level += (s.peakStrength / 100) * 0.78 * Math.exp(-d * d) * patternLevel(s.pattern, tick);
    }
    out.push(Math.min(1, level * k));
  }
  return out;
}

/** The last `rows` frames, oldest first, ending at `tick`: the waterfall's history. */
export function radioWaterfall(gain: number, tick: number, rows: number, bins = 96): number[][] {
  const frames: number[][] = [];
  for (let r = rows - 1; r >= 0; r--) frames.push(radioSpectrumFrame(gain, tick - r, bins));
  return frames;
}

/**
 * GUG-072: what the receiver's speaker plays, from the same evaluation the displays use, so sound
 * and picture always agree. Levels are 0–1.
 * - static: band noise; thins as the dial nears a carrier, rises with gain.
 * - carrier: the dominant carrier's loudness. Gain 1 buries it in the hiss.
 * - overload: gain 5 clips the front end into gentle distortion, matching the readout.
 */
export interface ReceiverMix {
  static: number;
  carrier: number;
  pattern: SignalPattern | null;
  overload: boolean;
}

const GAIN_NOISE: Record<number, number> = { 1: 0.5, 2: 0.75, 3: 0.9, 4: 1, 5: 1 };

export function receiverMix(evaluation: RadioEvaluation): ReceiverMix {
  const gain = clampGain(evaluation.gain);
  const noise = GAIN_NOISE[gain] ?? 0.9;
  if (!evaluation.inBand) return { static: noise, carrier: 0, pattern: null, overload: gain === RADIO_GAIN_MAX };
  const heard = evaluation.dominant && evaluation.strength >= 25 ? evaluation.strength / 100 : 0;
  const carrier = gain === RADIO_GAIN_MIN ? heard * 0.35 : heard;
  return {
    static: Math.max(0.08, Math.round(noise * (1 - carrier * 0.8) * 100) / 100),
    carrier: Math.round(carrier * 100) / 100,
    pattern: carrier > 0 ? (evaluation.dominant?.pattern ?? null) : null,
    overload: gain === RADIO_GAIN_MAX,
  };
}

/** Words for the speaker readout: the visual equivalent of what is heard. */
export function staticWord(level: number): 'heavy' | 'moderate' | 'light' {
  return level > 0.6 ? 'heavy' : level > 0.3 ? 'moderate' : 'light';
}

export const PATTERN_WORD: Readonly<Record<SignalPattern, string>> = {
  'three-pulse': 'tone pulsing in threes',
  steady: 'steady tone',
  warble: 'warbling tone',
};
