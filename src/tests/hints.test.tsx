import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DECODE_HINTS, POWER_HINTS, RADIO_HINTS, RELAY_HINTS } from '../content/hints.ts';
import { MISSION_STEP_MAP, TERRITORIES } from '../content/mission.ts';
import {
  RADIO_BAND_MAX_HZ,
  RADIO_BAND_MIN_HZ,
  RADIO_STEP_HZ,
  createInitialState,
  evaluateRadioSignal,
  reduceGameState,
  type GameState,
} from '../domain/index.ts';
import { HintLadder } from '../ui/HintLadder.tsx';
import { JournalPanel } from '../ui/panels/JournalPanel.tsx';
import { LockerPanel } from '../ui/panels/LockerPanel.tsx';
import { RadioPanel } from '../ui/panels/RadioPanel.tsx';

/** Any spelling of the beacon frequency: 7.113, 7.1130, 7113000, 7,113,000. */
const EXACT_FREQUENCY = /7[.,]?113(?:0|,?000)?\b/;

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => cleanup());

function tuneStepState(): GameState {
  const s = reduceGameState(createInitialState(), { type: 'START_MISSION' });
  if (!s.ok) throw new Error('expected ok');
  return s.state;
}

function renderRadio(state: GameState) {
  let current = state;
  const onIdentify = vi.fn((frequencyHz: number) => {
    const res = reduceGameState(current, { type: 'IDENTIFY_SIGNAL', frequencyHz });
    if (res.ok) {
      current = res.state;
      return { ok: true };
    }
    return { ok: false, reason: res.reason };
  });
  render(<RadioPanel state={state} reducedMotion onIdentify={onIdentify} onStepSound={vi.fn()} onClose={vi.fn()} />);
  return { onIdentify, current: () => current };
}

describe('GUG-018 HintLadder', () => {
  it('shows nothing until asked, then one tier per request, with the answer labelled', () => {
    render(<HintLadder title="Hints" tiers={['nudge', 'method', 'answer']} testId="h" finalIsAnswer fallback={<span>assist</span>} />);
    expect(screen.queryByText('nudge')).toBeNull();
    expect(screen.getByTestId('h-next').textContent).toBe('Need a Hint?');

    fireEvent.click(screen.getByTestId('h-next'));
    expect(screen.getByTestId('h-tier-1').textContent).toBe('nudge');
    expect(screen.queryByText('method')).toBeNull();
    expect(screen.getByTestId('h-next').textContent).toBe('Next Hint (2 of 3)');

    fireEvent.click(screen.getByTestId('h-next'));
    expect(screen.getByTestId('h-tier-2').textContent).toBe('method');
    expect(screen.getByTestId('h-next').textContent).toBe('Show the Answer');
    expect(screen.queryByText('assist')).toBeNull();

    fireEvent.click(screen.getByTestId('h-next'));
    expect(screen.getByTestId('h-tier-3').textContent).toBe('answer');
    expect(screen.getByText('assist')).toBeTruthy();
    expect(screen.queryByTestId('h-next')).toBeNull();
  });

  it('can be hidden and shown again without losing revealed tiers, and announces politely', () => {
    render(<HintLadder title="Hints" tiers={['a', 'b']} testId="h" />);
    fireEvent.click(screen.getByTestId('h-next'));
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');
    fireEvent.click(screen.getByTestId('h-toggle'));
    expect(screen.queryByText('a')).toBeNull();
    expect(screen.getByTestId('h-toggle').getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByTestId('h-toggle').textContent).toBe('Show Hints (1 of 2)');
    fireEvent.click(screen.getByTestId('h-toggle'));
    expect(screen.getByText('a')).toBeTruthy();
    // Without finalIsAnswer the last request is a plain "Next Hint".
    expect(screen.getByTestId('h-next').textContent).toBe('Next Hint (2 of 2)');
  });
});

describe('GUG-018 no unsolicited exact answers', () => {
  it('the radio never shows the beacon frequency before the player asks, even after failed attempts', () => {
    renderRadio(tuneStepState());
    fireEvent.click(screen.getByTestId('radio-identify-btn'));
    fireEvent.click(screen.getByTestId('radio-identify-btn'));
    fireEvent.click(screen.getByTestId('radio-identify-btn'));
    // Hints are offered, not given.
    expect(screen.getByTestId('radio-hint').textContent).toContain('Ask for a hint');
    expect(document.body.textContent).not.toMatch(EXACT_FREQUENCY);
  });

  it('direction feedback anywhere on the dial never names the frequency', () => {
    for (let hz = RADIO_BAND_MIN_HZ; hz <= RADIO_BAND_MAX_HZ; hz += RADIO_STEP_HZ) {
      const e = evaluateRadioSignal(hz);
      expect(e.directionHint).not.toMatch(EXACT_FREQUENCY);
      expect(e.signalDescription).not.toMatch(EXACT_FREQUENCY);
    }
  });

  it('the locker and the travel chart do not give the frequency away before it is found', () => {
    render(<LockerPanel state={tuneStepState()} onCollect={vi.fn()} onClose={vi.fn()} />);
    expect(document.body.textContent).not.toMatch(EXACT_FREQUENCY);
    for (const t of TERRITORIES) expect(t.lockedReason, t.id).not.toMatch(EXACT_FREQUENCY);
  });

  it('the journal shows the tuning beat without hints until asked; the answer is the last field hint', () => {
    render(<JournalPanel state={tuneStepState()} onClose={vi.fn()} />);
    expect(document.body.textContent).not.toMatch(EXACT_FREQUENCY);
    const tiers = MISSION_STEP_MAP.tune!.hints;
    for (let i = 0; i < tiers.length; i++) {
      fireEvent.click(screen.getByTestId('journal-hints-next'));
      const shown = screen.getByTestId(`journal-hints-tier-${i + 1}`).textContent ?? '';
      if (i < tiers.length - 1) expect(shown).not.toMatch(EXACT_FREQUENCY);
      else expect(shown).toMatch(EXACT_FREQUENCY);
    }
  });

  it.each([
    ['radio', RADIO_HINTS, EXACT_FREQUENCY],
    ['relay', RELAY_HINTS, /Channel B/],
    ['decode', DECODE_HINTS, /FRAG-01, FRAG-02, FRAG-03/],
    ['power', POWER_HINTS, /Close Breaker Switch/],
  ] as const)('%s hints escalate: only the last tier gives the answer', (_name, ladder, answer) => {
    expect(ladder.tiers.length).toBeGreaterThanOrEqual(3);
    ladder.tiers.forEach((tier, i) => {
      if (i < ladder.tiers.length - 1) expect(tier).not.toMatch(answer);
      else expect(tier).toMatch(answer);
    });
  });

  it('journal hints for the relay and decoding beats keep the answer to the last tier', () => {
    for (const [step, answer] of [
      ['relay', /Channel B/],
      ['decode', /FRAG-01, FRAG-02, FRAG-03/],
    ] as const) {
      const hints = MISSION_STEP_MAP[step]!.hints;
      hints.forEach((h, i) => (i < hints.length - 1 ? expect(h).not.toMatch(answer) : expect(h).toMatch(answer)));
    }
  });
});

describe('GUG-018 radio hint ladder and accessible fallback', () => {
  it('the method tier carries the live direction; the answer tier offers to tune the dial', () => {
    const { current } = renderRadio(tuneStepState());
    fireEvent.click(screen.getByTestId('radio-hints-next'));
    fireEvent.click(screen.getByTestId('radio-hints-next'));
    // The dial starts below the beacon.
    expect(screen.getByTestId('radio-hints-tier-2').textContent).toContain('higher up the band');
    expect(screen.queryByTestId('radio-assist-tune')).toBeNull();

    fireEvent.click(screen.getByTestId('radio-hints-next'));
    expect(screen.getByTestId('radio-hints-tier-3').textContent).toMatch(EXACT_FREQUENCY);
    fireEvent.click(screen.getByTestId('radio-assist-tune'));
    expect(screen.getByTestId('radio-strength-display').textContent).toBe('90%');
    expect(screen.getByTestId('radio-lock-status').textContent).toContain('LOCK READY');

    // The player still makes the identification.
    expect(current().radioIdentified).toBe(false);
    fireEvent.click(screen.getByTestId('radio-identify-btn'));
    expect(current().radioIdentified).toBe(true);
  });
});
