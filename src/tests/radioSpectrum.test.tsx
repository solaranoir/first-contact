import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BEACON_SIGNAL,
  RADIO_BAND_MAX_HZ,
  RADIO_BAND_MIN_HZ,
  RADIO_DEFAULT_GAIN,
  RADIO_GAIN_MAX,
  RADIO_GAIN_MIN,
  RADIO_RANCH_NOISE_PENALTY,
  RADIO_SIGNALS,
  RADIO_STEP_HZ,
  RADIO_TARGET_HZ,
  RADIO_TOLERANCE_HZ,
  binFrequencyHz,
  createInitialState,
  evaluateRadioSignal,
  patternLevel,
  radioNoise,
  radioSpectrumFrame,
  radioWaterfall,
  reduceGameState,
  type GameState,
} from '../domain/index.ts';
import { RadioPanel } from '../ui/panels/RadioPanel.tsx';

const EXACT_FREQUENCY = /7[.,]?113(?:0|,?000)?\b/;
const GAINS = [1, 2, 3, 4, 5];

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => cleanup());

function tuneState(): GameState {
  const s = reduceGameState(createInitialState(), { type: 'START_MISSION' });
  if (!s.ok) throw new Error('expected ok');
  return s.state;
}
const sweep = () => {
  const out: number[] = [];
  for (let hz = RADIO_BAND_MIN_HZ; hz <= RADIO_BAND_MAX_HZ; hz += RADIO_STEP_HZ) out.push(hz);
  return out;
};

describe('GUG-019 signal fixtures', () => {
  it('are fixed, in band, apart, and only the beacon pulses in threes', () => {
    expect(BEACON_SIGNAL.frequencyHz).toBe(RADIO_TARGET_HZ);
    expect(RADIO_SIGNALS.map((s) => s.id)).toEqual(['meridian-beacon', 'weather-sonde', 'mast-harmonic']);
    for (const s of RADIO_SIGNALS) {
      expect(s.frequencyHz).toBeGreaterThanOrEqual(RADIO_BAND_MIN_HZ);
      expect(s.frequencyHz).toBeLessThanOrEqual(RADIO_BAND_MAX_HZ);
      expect(s.description).not.toMatch(EXACT_FREQUENCY);
      if (s !== BEACON_SIGNAL) {
        expect(Math.abs(s.frequencyHz - RADIO_TARGET_HZ)).toBeGreaterThan(5_000);
        expect(s.refusal).toBeTruthy();
        expect(s.pattern).not.toBe('three-pulse');
      }
    }
  });

  it('at the default gain, the beacon reads exactly as before GUG-019', () => {
    for (let d = -3_000; d <= 3_000; d += RADIO_STEP_HZ) {
      const legacy = Math.max(0, Math.min(100, Math.round((100 - Math.abs(d) / 50 - RADIO_RANCH_NOISE_PENALTY) * 10) / 10));
      const e = evaluateRadioSignal(RADIO_TARGET_HZ + d);
      expect(e.strength).toBe(legacy);
      expect(e.eligible).toBe(Math.abs(d) <= RADIO_TOLERANCE_HZ && legacy >= 85);
    }
  });

  it('nothing but the beacon can ever lock, at any dial position or gain', () => {
    for (const gain of GAINS) {
      for (const hz of sweep()) {
        const e = evaluateRadioSignal(hz, undefined, gain);
        if (e.eligible) {
          expect(Math.abs(hz - RADIO_TARGET_HZ)).toBeLessThanOrEqual(RADIO_TOLERANCE_HZ);
          expect(e.dominant).toBe(BEACON_SIGNAL);
        }
        expect(e.signalDescription).not.toMatch(EXACT_FREQUENCY);
        expect(e.directionHint).not.toMatch(EXACT_FREQUENCY);
      }
    }
  });

  it('decoys read as themselves and are refused with a reason', () => {
    const sonde = RADIO_SIGNALS[1]!;
    const e = evaluateRadioSignal(sonde.frequencyHz);
    expect(e.dominant).toBe(sonde);
    expect(e.signalDescription).toBe(sonde.description);
    expect(e.eligible).toBe(false);
    const r = reduceGameState(tuneState(), { type: 'IDENTIFY_SIGNAL', frequencyHz: sonde.frequencyHz });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe(sonde.refusal);
  });
});

describe('GUG-019 gain', () => {
  it('gains 2–4 can lock the beacon; 1 buries it and 5 overloads it, and the player is told which', () => {
    expect(evaluateRadioSignal(RADIO_TARGET_HZ, undefined, 2).eligible).toBe(true);
    expect(evaluateRadioSignal(RADIO_TARGET_HZ, undefined, 3).eligible).toBe(true);
    expect(evaluateRadioSignal(RADIO_TARGET_HZ, undefined, 4).eligible).toBe(true);
    const low = evaluateRadioSignal(RADIO_TARGET_HZ, undefined, RADIO_GAIN_MIN);
    const high = evaluateRadioSignal(RADIO_TARGET_HZ, undefined, RADIO_GAIN_MAX);
    for (const e of [low, high]) {
      expect(e.eligible).toBe(false);
      expect(e.gainBlocksLock).toBe(true);
    }
    expect(low.signalDescription).toContain('Bring the gain up');
    expect(high.signalDescription).toContain('Back the gain off');

    const over = reduceGameState(tuneState(), { type: 'IDENTIFY_SIGNAL', frequencyHz: RADIO_TARGET_HZ, gain: 5 });
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.reason).toContain('overloaded');
    const ok = reduceGameState(tuneState(), { type: 'IDENTIFY_SIGNAL', frequencyHz: RADIO_TARGET_HZ, gain: 2 });
    expect(ok.ok && ok.state.radioIdentified).toBe(true);
  });

  it('an omitted gain is the default, so older callers and saves behave as before', () => {
    const r = reduceGameState(tuneState(), { type: 'IDENTIFY_SIGNAL', frequencyHz: RADIO_TARGET_HZ });
    expect(r.ok).toBe(true);
    expect(evaluateRadioSignal(RADIO_TARGET_HZ).gain).toBe(RADIO_DEFAULT_GAIN);
    expect(evaluateRadioSignal(RADIO_TARGET_HZ, undefined, 99).gain).toBe(RADIO_GAIN_MAX);
  });
});

describe('GUG-019 spectrum and waterfall are deterministic', () => {
  const beaconBin = (bins: number) => {
    let best = 0;
    for (let b = 0; b < bins; b++) {
      if (Math.abs(binFrequencyHz(b, bins) - RADIO_TARGET_HZ) < Math.abs(binFrequencyHz(best, bins) - RADIO_TARGET_HZ)) best = b;
    }
    return best;
  };

  it('the same gain and tick always draw the same frame, within [0, 1]', () => {
    expect(radioNoise(5, 9)).toBe(radioNoise(5, 9));
    expect(radioNoise(5, 9)).not.toBe(radioNoise(5, 10));
    for (const gain of GAINS) {
      const a = radioSpectrumFrame(gain, 42);
      expect(radioSpectrumFrame(gain, 42)).toEqual(a);
      expect(a).toHaveLength(96);
      for (const v of a) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });

  it('the beacon pulses three times per cycle and stands out when keyed', () => {
    const keyed = Array.from({ length: 16 }, (_, t) => patternLevel('three-pulse', t) === 1);
    const pulses = keyed.filter((k, i) => k && !keyed[(i + 15) % 16]).length;
    expect(pulses).toBe(3);
    const frame = radioSpectrumFrame(RADIO_DEFAULT_GAIN, 0);
    const peak = beaconBin(96);
    expect(frame[peak]!).toBeGreaterThan(Math.max(...frame.slice(0, 20)));
    expect(radioSpectrumFrame(RADIO_DEFAULT_GAIN, 2)[peak]!).toBeLessThan(frame[peak]!); // unkeyed tick
  });

  it('high gain clips the beacon (overload) and low gain lowers everything', () => {
    const peak = beaconBin(96);
    expect(radioSpectrumFrame(5, 0)[peak]).toBe(1);
    const low = radioSpectrumFrame(1, 0);
    const mid = radioSpectrumFrame(3, 0);
    low.forEach((v, i) => expect(v).toBeLessThanOrEqual(mid[i]!));
  });

  it('the waterfall is the last N frames, oldest first', () => {
    const rows = radioWaterfall(3, 20, 4);
    expect(rows).toEqual([17, 18, 19, 20].map((t) => radioSpectrumFrame(3, t)));
  });
});

describe('GUG-019 radio panel', () => {
  const renderPanel = (reducedMotion = true) => {
    let current = tuneState();
    const onIdentify = vi.fn((frequencyHz: number, gain: number) => {
      const res = reduceGameState(current, { type: 'IDENTIFY_SIGNAL', frequencyHz, gain });
      if (res.ok) {
        current = res.state;
        return { ok: true };
      }
      return { ok: false, reason: res.reason };
    });
    render(<RadioPanel state={current} reducedMotion={reducedMotion} onIdentify={onIdentify} onStepSound={vi.fn()} onClose={vi.fn()} />);
    return { onIdentify, current: () => current };
  };

  it('shows labelled spectrum and waterfall views that describe what is heard without naming a frequency', () => {
    renderPanel();
    const spectrum = screen.getByTestId('radio-spectrum');
    const waterfall = screen.getByTestId('radio-waterfall');
    expect(spectrum.getAttribute('role')).toBe('img');
    expect(spectrum.getAttribute('aria-label')).toContain('gain 3 of 5');
    expect(spectrum.getAttribute('aria-label')).toContain('only noise');
    expect(waterfall.getAttribute('aria-label')).toContain('Waterfall view');
    fireEvent.change(screen.getByTestId('radio-numeric-input'), { target: { value: '7104500' } });
    fireEvent.click(screen.getByTestId('radio-tune-btn'));
    expect(spectrum.getAttribute('aria-label')).toContain('a steady carrier');
  });

  it('gain is adjustable by buttons and knob, bounded, and sent with Identify', () => {
    const { onIdentify, current } = renderPanel();
    expect(screen.getByTestId('radio-gain-display').textContent).toBe('3 of 5');
    fireEvent.click(screen.getByTestId('radio-gain-up'));
    fireEvent.click(screen.getByTestId('radio-gain-up'));
    expect(screen.getByTestId('radio-gain-display').textContent).toBe('5 of 5');
    expect((screen.getByTestId('radio-gain-up') as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByTestId('radio-numeric-input'), { target: { value: '7113000' } });
    fireEvent.click(screen.getByTestId('radio-tune-btn'));
    fireEvent.click(screen.getByTestId('radio-identify-btn'));
    expect(onIdentify).toHaveBeenLastCalledWith(RADIO_TARGET_HZ, 5);
    expect(screen.getByTestId('radio-feedback').textContent).toContain('overloaded');
    expect(current().radioIdentified).toBe(false);

    const knob = screen.getByTestId('radio-gain-knob');
    fireEvent.keyDown(knob, { key: 'ArrowDown' });
    fireEvent.keyDown(knob, { key: 'ArrowLeft' });
    expect(knob.getAttribute('aria-valuetext')).toBe('Gain 3 of 5');
    fireEvent.click(screen.getByTestId('radio-identify-btn'));
    expect(current().radioIdentified).toBe(true);
  });

  it('animates only without reduced motion', () => {
    const spy = vi.spyOn(window, 'setInterval');
    renderPanel(true);
    expect(spy).not.toHaveBeenCalled();
    cleanup();
    renderPanel(false);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
