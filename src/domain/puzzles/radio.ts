export const RADIO_BAND_MIN_HZ = 7_100_000;
export const RADIO_BAND_MAX_HZ = 7_125_000;
export const RADIO_STEP_HZ = 100;
export const RADIO_TARGET_HZ = 7_113_000;
export const RADIO_TOLERANCE_HZ = 200;
export const RADIO_RANCH_NOISE_PENALTY = 10;
export const RADIO_DETECTION_THRESHOLD = 85;

export interface RadioEvaluation {
  frequencyHz: number;
  frequencyMhzLabel: string;
  noiseFloor: number;
  strength: number;
  deltaHz: number;
  inBand: boolean;
  inTolerance: boolean;
  eligible: boolean;
  signalDescription: string;
  directionHint: string;
}

export function formatFrequencyMhz(frequencyHz: number): string {
  return `${(frequencyHz / 1_000_000).toFixed(4)} MHz`;
}

export function evaluateRadioSignal(
  frequencyHz: number,
  noisePenalty: number = RADIO_RANCH_NOISE_PENALTY,
): RadioEvaluation {
  const validNum = Number.isFinite(frequencyHz);
  const intHz = validNum ? Math.round(frequencyHz) : RADIO_BAND_MIN_HZ;
  const inBand = validNum && intHz >= RADIO_BAND_MIN_HZ && intHz <= RADIO_BAND_MAX_HZ;
  const deltaHz = Math.abs(intHz - RADIO_TARGET_HZ);
  const rawStrength = 100 - deltaHz / 50 - noisePenalty;
  const strength = inBand ? Math.max(0, Math.min(100, Math.round(rawStrength * 10) / 10)) : 0;
  const inTolerance = inBand && deltaHz <= RADIO_TOLERANCE_HZ;
  const eligible = inTolerance && strength >= RADIO_DETECTION_THRESHOLD;

  let signalDescription: string;
  if (!inBand) {
    signalDescription = 'Out of tutorial receiver band (7.1000 – 7.1250 MHz).';
  } else if (eligible) {
    signalDescription =
      'LOCK READY — Clear three-pulse Meridian distress beacon cutting through the static.';
  } else if (strength >= 60) {
    signalDescription =
      'Strong carrier ripple emerging from desert static. Fine-tune in 100 Hz steps.';
  } else if (strength >= 25) {
    signalDescription =
      'Faint harmonic pulse buried in atmospheric hiss. Keep sweeping toward stronger reception.';
  } else {
    signalDescription = 'Quiet cosmic dust floor — only background solar static detected.';
  }

  let directionHint: string;
  if (!inBand) {
    directionHint = 'Tune back inside 7.1000–7.1250 MHz.';
  } else if (eligible) {
    directionHint = 'Signal locked! Press Identify Signal to log the distress beacon.';
  } else if (intHz < RADIO_TARGET_HZ) {
    directionHint = 'From where the dial sits now, the signal is stronger higher up the band.';
  } else {
    directionHint = 'From where the dial sits now, the signal is stronger lower down the band.';
  }

  return {
    frequencyHz: intHz,
    frequencyMhzLabel: formatFrequencyMhz(intHz),
    noiseFloor: noisePenalty,
    strength,
    deltaHz,
    inBand,
    inTolerance,
    eligible,
    signalDescription,
    directionHint,
  };
}
