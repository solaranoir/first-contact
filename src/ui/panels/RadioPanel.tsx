import React, { useEffect, useMemo, useState } from 'react';
import {
  RADIO_BAND_MAX_HZ,
  RADIO_BAND_MIN_HZ,
  RADIO_STEP_HZ,
  RADIO_DEFAULT_GAIN,
  RADIO_GAIN_MAX,
  RADIO_GAIN_MIN,
  RADIO_STILL_TICK,
  RADIO_TARGET_HZ,
  RADIO_TICK_MS,
  clampGain,
  evaluateRadioSignal,
  radioSpectrumFrame,
  radioWaterfall,
  type GameState,
} from '../../domain/index.ts';
import { RADIO_HINTS } from '../../content/hints.ts';
import { HintLadder } from '../HintLadder.tsx';
import { ModalFrame } from '../ModalFrame.tsx';
import { SpectrumView, WaterfallView } from './RadioSpectrum.tsx';

const WATERFALL_ROWS = 14;

interface RadioPanelProps {
  state: GameState;
  reducedMotion: boolean;
  onIdentify: (frequencyHz: number, gain: number) => { ok: boolean; reason?: string };
  onStepSound: () => void;
  onClose: () => void;
}

export const RadioPanel: React.FC<RadioPanelProps> = ({
  state,
  reducedMotion,
  onIdentify,
  onStepSound,
  onClose,
}) => {
  const initialHz = state.radioIdentified ? RADIO_TARGET_HZ : 7_108_000;
  const [frequencyHz, setFrequencyHz] = useState<number>(initialHz);
  const [rawInput, setRawInput] = useState<string>(String(initialHz));
  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(
    state.radioIdentified
      ? {
          kind: 'success',
          text: 'Distress carrier 7.1130 MHz already logged. Destination Redshift Badlands unlocked once supplies are packed.',
        }
      : null,
  );

  const [gain, setGain] = useState<number>(RADIO_DEFAULT_GAIN);
  const [tick, setTick] = useState<number>(0);
  const evaluation = evaluateRadioSignal(frequencyHz, undefined, gain);

  const clampBand = (hz: number) =>
    Math.max(RADIO_BAND_MIN_HZ, Math.min(RADIO_BAND_MAX_HZ, Math.round(hz / RADIO_STEP_HZ) * RADIO_STEP_HZ));

  const applyFrequency = (nextHz: number) => {
    const clamped = clampBand(nextHz);
    setFrequencyHz(clamped);
    setRawInput(String(clamped));
    onStepSound();
  };

  const handleNumericApply = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = rawInput.trim().replace(/,/g, '');
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setFeedback({
        kind: 'error',
        text: 'Enter a valid frequency in Hz (e.g. 7113000) or MHz (e.g. 7.113).',
      });
      return;
    }
    const asHz = parsed < 100 ? Math.round(parsed * 1_000_000) : Math.round(parsed);
    if (asHz < RADIO_BAND_MIN_HZ || asHz > RADIO_BAND_MAX_HZ) {
      setFeedback({
        kind: 'error',
        text: `Frequency must stay within ${RADIO_BAND_MIN_HZ.toLocaleString()}–${RADIO_BAND_MAX_HZ.toLocaleString()} Hz (7.1000–7.1250 MHz).`,
      });
      return;
    }
    setFrequencyHz(asHz);
    setRawInput(String(asHz));
    setFeedback(null);
    onStepSound();
  };

  const handleIdentifyClick = () => {
    const res = onIdentify(frequencyHz, gain);
    if (res.ok) {
      setFeedback({
        kind: 'success',
        text: 'Signal identified! Distress call logged from Redshift Observatory (7.1130 MHz). Next: pack your Repair Kit and Spare Fuse from the Supply Locker.',
      });
    } else {
      setFailedAttempts((c) => c + 1);
      setFeedback({
        kind: 'error',
        text: res.reason ?? 'Could not lock signal at this frequency.',
      });
    }
  };

  // GUG-019: the spectrum advances one tick at a time; reduced motion holds a still frame.
  useEffect(() => {
    if (reducedMotion) return;
    const id = window.setInterval(() => setTick((t) => t + 1), RADIO_TICK_MS);
    return () => window.clearInterval(id);
  }, [reducedMotion]);
  const shownTick = reducedMotion ? RADIO_STILL_TICK : tick;
  const frame = useMemo(() => radioSpectrumFrame(gain, shownTick), [gain, shownTick]);
  const history = useMemo(() => radioWaterfall(gain, shownTick, WATERFALL_ROWS), [gain, shownTick]);
  const carrierWord =
    !evaluation.dominant || evaluation.strength < 25
      ? 'only noise'
      : evaluation.dominant.pattern === 'three-pulse'
        ? 'a carrier pulsing in threes'
        : evaluation.dominant.pattern === 'steady'
          ? 'a steady carrier'
          : 'a warbling carrier';
  const viewLabel = `tuned to ${evaluation.frequencyMhzLabel}, gain ${gain} of ${RADIO_GAIN_MAX}, hearing ${carrierWord} at ${evaluation.strength}% strength`;

  const changeGain = (next: number) => {
    setGain(clampGain(next));
    onStepSound();
  };

  return (
    <ModalFrame
      title="The Ether — Ranch Shortwave Receiver"
      subtitle="Simulated Frontier Band · 7.1000 – 7.1250 MHz"
      onClose={onClose}
      testId="radio-panel"
      footer={
        <>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleIdentifyClick}
            data-testid="radio-identify-btn"
          >
            {state.radioIdentified ? 'Signal Logged (Re-verify)' : 'Identify Signal'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Step Back
          </button>
        </>
      }
    >
      <div className="radio-readout-grid">
        <div className="readout-tile">
          <div className="readout-label">Frequency</div>
          <div className="readout-value" data-testid="radio-freq-display">
            {evaluation.frequencyMhzLabel}
          </div>
          <div style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted-on-dark)' }}>
            {evaluation.frequencyHz.toLocaleString()} Hz
          </div>
        </div>
        <div className="readout-tile">
          <div className="readout-label">Signal Strength</div>
          <div className="readout-value" data-testid="radio-strength-display">
            {evaluation.strength}%
          </div>
          <div className="meter-track" aria-hidden="true">
            <div className="meter-fill" style={{ width: `${evaluation.strength}%` }} />
          </div>
        </div>
        <div className="readout-tile">
          <div className="readout-label">Noise Floor &amp; Lock</div>
          <div style={{ marginTop: '0.2rem' }}>
            <span
              className={`status-chip ${evaluation.eligible ? 'ok' : 'warn'}`}
              data-testid="radio-lock-status"
            >
              {evaluation.eligible ? '● LOCK READY' : '○ SEARCHING'}
            </span>
          </div>
          <div style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted-on-dark)', marginTop: '0.25rem' }}>
            Ranch Noise Penalty: -{evaluation.noiseFloor}%
          </div>
        </div>
      </div>

      <div className="instrument-box">
        <div className="readout-label">Spectrum</div>
        <SpectrumView
          frame={frame}
          frequencyHz={evaluation.frequencyHz}
          locked={evaluation.eligible}
          label={`Spectrum view ${viewLabel}`}
          testId="radio-spectrum"
        />
        <div className="readout-label" style={{ marginTop: '0.5rem' }}>
          Waterfall
        </div>
        <WaterfallView
          rows={history}
          frequencyHz={evaluation.frequencyHz}
          locked={evaluation.eligible}
          label={`Waterfall view ${viewLabel}`}
          testId="radio-waterfall"
        />
        <p style={{ margin: '0.65rem 0 0', fontSize: '0.9rem' }} role="status" aria-live="polite">
          <strong>Signal Readout:</strong> {evaluation.signalDescription}
        </p>
      </div>

      <div className="instrument-box">
        <label htmlFor="radio-gain" className="field-label" style={{ display: 'block', marginBottom: '0.35rem' }}>
          RF Gain: <span data-testid="radio-gain-display">{gain} of {RADIO_GAIN_MAX}</span>
          {gain === RADIO_DEFAULT_GAIN ? ' (default)' : ''}
        </label>
        <div className="step-controls-row">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => changeGain(gain - 1)}
            disabled={gain <= RADIO_GAIN_MIN}
            data-testid="radio-gain-down"
          >
            Gain −
          </button>
          <input
            id="radio-gain"
            type="range"
            min={RADIO_GAIN_MIN}
            max={RADIO_GAIN_MAX}
            step={1}
            value={gain}
            aria-valuetext={`Gain ${gain} of ${RADIO_GAIN_MAX}`}
            onChange={(e) => changeGain(Number(e.target.value))}
            style={{ flex: 1 }}
            data-testid="radio-gain-slider"
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => changeGain(gain + 1)}
            disabled={gain >= RADIO_GAIN_MAX}
            data-testid="radio-gain-up"
          >
            Gain +
          </button>
        </div>
      </div>

      <div className="instrument-box">
        <label htmlFor="radio-slider" className="field-label" style={{ display: 'block', marginBottom: '0.35rem' }}>
          Dial Sweep (100 Hz steps)
        </label>
        <input
          id="radio-slider"
          type="range"
          min={RADIO_BAND_MIN_HZ}
          max={RADIO_BAND_MAX_HZ}
          step={RADIO_STEP_HZ}
          value={frequencyHz}
          onChange={(e) => applyFrequency(Number(e.target.value))}
          style={{ width: '100%' }}
        />

        <div className="step-controls-row" style={{ marginTop: '0.65rem' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyFrequency(frequencyHz - 1000)}>
            -1000 Hz
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyFrequency(frequencyHz - 100)}>
            -100 Hz
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyFrequency(frequencyHz + 100)}>
            +100 Hz
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyFrequency(frequencyHz + 1000)}>
            +1000 Hz
          </button>
        </div>

        <form onSubmit={handleNumericApply} className="step-controls-row" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="radio-numeric-input" className="field-label">
            Direct Entry (Hz or MHz):
          </label>
          <input
            id="radio-numeric-input"
            data-testid="radio-numeric-input"
            className="field-input"
            type="text"
            inputMode="decimal"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            style={{ width: '150px' }}
          />
          <button type="submit" className="btn btn-solar btn-sm" data-testid="radio-tune-btn">
            Tune
          </button>
        </form>
      </div>

      {/* GUG-018: no unsolicited answer. After two misses the panel offers hints; the player asks. */}
      {failedAttempts >= 2 && !state.radioIdentified && (
        <div className="feedback-note hint" role="status" data-testid="radio-hint">
          Not locking yet? Ask for a hint below. Each one gives a little more away.
        </div>
      )}

      {!state.radioIdentified && (
        <HintLadder
          title={RADIO_HINTS.title}
          testId="radio-hints"
          finalIsAnswer
          tiers={[
            RADIO_HINTS.tiers[0],
            <>
              {evaluation.directionHint} {RADIO_HINTS.tiers[1]}
            </>,
            RADIO_HINTS.tiers[2],
          ]}
          fallback={
            <div className="step-controls-row" style={{ marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-solar btn-sm"
                data-testid="radio-assist-tune"
                onClick={() => {
                  applyFrequency(RADIO_TARGET_HZ);
                  setFeedback(null);
                }}
              >
                Tune the Dial to the Beacon
              </button>
            </div>
          }
        />
      )}

      {feedback && (
        <div
          className={`feedback-note ${feedback.kind === 'error' ? 'error' : 'success'}`}
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          data-testid="radio-feedback"
        >
          {feedback.text}
        </div>
      )}
    </ModalFrame>
  );
};
