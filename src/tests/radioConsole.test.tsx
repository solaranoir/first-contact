import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { RADIO_BAND_MAX_HZ, RADIO_BAND_MIN_HZ, createInitialState, reduceGameState } from '../domain/index.ts';
import { RotaryKnob } from '../ui/RotaryKnob.tsx';
import { RadioPanel } from '../ui/panels/RadioPanel.tsx';

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => cleanup());

function Harness({ start = 5 }: { start?: number }) {
  const [v, setV] = useState(start);
  return <RotaryKnob label="Test Knob" value={v} min={0} max={10} step={1} bigStep={5} valueText={`v${v}`} onChange={setV} testId="knob" dragPixelsPerStep={10} />;
}

describe('GUG-059 rotary knob', () => {
  it('is a focusable slider with its value exposed', () => {
    render(<Harness />);
    const knob = screen.getByRole('slider', { name: 'Test Knob' });
    expect(knob.tabIndex).toBe(0);
    expect(knob.getAttribute('aria-valuemin')).toBe('0');
    expect(knob.getAttribute('aria-valuemax')).toBe('10');
    expect(knob.getAttribute('aria-valuenow')).toBe('5');
    expect(knob.getAttribute('aria-valuetext')).toBe('v5');
  });

  it('turns with arrows, PageUp/PageDown and Home/End, clamped to its range', () => {
    render(<Harness />);
    const knob = screen.getByTestId('knob');
    const now = () => knob.getAttribute('aria-valuenow');
    fireEvent.keyDown(knob, { key: 'ArrowUp' });
    fireEvent.keyDown(knob, { key: 'ArrowRight' });
    expect(now()).toBe('7');
    fireEvent.keyDown(knob, { key: 'ArrowDown' });
    fireEvent.keyDown(knob, { key: 'ArrowLeft' });
    expect(now()).toBe('5');
    fireEvent.keyDown(knob, { key: 'PageUp' });
    expect(now()).toBe('10');
    fireEvent.keyDown(knob, { key: 'PageUp' });
    expect(now()).toBe('10');
    fireEvent.keyDown(knob, { key: 'Home' });
    expect(now()).toBe('0');
    fireEvent.keyDown(knob, { key: 'End' });
    expect(now()).toBe('10');
  });

  it('turns by dragging up or right, for mouse and touch', () => {
    render(<Harness />);
    const knob = screen.getByTestId('knob');
    // jsdom has no PointerEvent, so send mouse events under the pointer event names.
    const pointer = (type: string, clientX: number, clientY: number) =>
      fireEvent(knob, new MouseEvent(type, { bubbles: true, clientX, clientY }));
    pointer('pointerdown', 100, 100);
    pointer('pointermove', 130, 100);
    expect(knob.getAttribute('aria-valuenow')).toBe('8');
    pointer('pointermove', 100, 140);
    expect(knob.getAttribute('aria-valuenow')).toBe('1');
    pointer('pointerup', 100, 140);
    pointer('pointermove', 300, 100);
    expect(knob.getAttribute('aria-valuenow')).toBe('1');
  });
});

describe('GUG-059 radio console', () => {
  const renderPanel = () => {
    let current = (() => {
      const s = reduceGameState(createInitialState(), { type: 'START_MISSION' });
      if (!s.ok) throw new Error('expected ok');
      return s.state;
    })();
    render(
      <RadioPanel
        state={current}
        reducedMotion
        onIdentify={(frequencyHz, gain) => {
          const res = reduceGameState(current, { type: 'IDENTIFY_SIGNAL', frequencyHz, gain });
          if (res.ok) current = res.state;
          return res.ok ? { ok: true } : { ok: false, reason: res.reason };
        }}
        onStepSound={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    return () => current;
  };

  it('shows frequency first and large, strength as a number beside a decorative meter, and lock in words', () => {
    renderPanel();
    const faceplate = screen.getByTestId('radio-faceplate');
    const order = [...faceplate.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid'));
    expect(order.indexOf('radio-freq-display')).toBeLessThan(order.indexOf('radio-strength-display'));
    expect(order.indexOf('radio-strength-display')).toBeLessThan(order.indexOf('radio-lock-status'));
    expect(screen.getByTestId('radio-freq-display').className).toContain('receiver-frequency');
    expect(screen.getByTestId('radio-signal-meter').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByTestId('radio-strength-display').textContent).toMatch(/^\d+(\.\d)?%$/);
    expect(screen.getByTestId('radio-lock-status').textContent).toBe('○ SEARCHING');
  });

  it('tunes from the knob by keyboard, in 100 Hz and 1 kHz steps, within the band', () => {
    const current = renderPanel();
    const knob = screen.getByRole('slider', { name: 'Fine Tuning' });
    const start = Number(knob.getAttribute('aria-valuenow'));
    fireEvent.keyDown(knob, { key: 'ArrowRight' });
    expect(Number(knob.getAttribute('aria-valuenow'))).toBe(start + 100);
    fireEvent.keyDown(knob, { key: 'PageUp' });
    expect(Number(knob.getAttribute('aria-valuenow'))).toBe(start + 1100);
    expect(screen.getByTestId('radio-freq-display').textContent).toBe(knob.getAttribute('aria-valuetext'));
    fireEvent.keyDown(knob, { key: 'End' });
    expect(Number(knob.getAttribute('aria-valuenow'))).toBe(RADIO_BAND_MAX_HZ);
    fireEvent.keyDown(knob, { key: 'Home' });
    expect(Number(knob.getAttribute('aria-valuenow'))).toBe(RADIO_BAND_MIN_HZ);

    // From the bottom of the band to the beacon by keyboard alone, then identify.
    for (let i = 0; i < 13; i++) fireEvent.keyDown(knob, { key: 'PageUp' });
    expect(screen.getByTestId('radio-lock-status').textContent).toBe('● LOCK READY');
    fireEvent.click(screen.getByTestId('radio-identify-btn'));
    expect(current().radioIdentified).toBe(true);
  });

  it('keeps every control a native or ARIA control with a name', () => {
    renderPanel();
    expect(screen.getByRole('slider', { name: 'Band Dial (100 Hz steps)' })).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'Fine Tuning' })).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'RF Gain' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Direct Entry (Hz or MHz)' })).toBeTruthy();
    for (const name of ['−1000 Hz', '−100 Hz', '+100 Hz', '+1000 Hz', 'Gain −', 'Gain +', 'Tune']) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
  });
});
