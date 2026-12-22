import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createInitialState, reduceGameState, missionStep } from '../domain/index.ts';
import { RadioPanel } from '../ui/panels/RadioPanel.tsx';
import { PowerPanel } from '../ui/panels/PowerPanel.tsx';
import { JournalPanel } from '../ui/panels/JournalPanel.tsx';

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
});

describe('UI Panel integration with domain evaluators', () => {
  it('RadioPanel supports numeric keyboard tuning, shows hint after two failed attempts, and identifies target', () => {
    const s = reduceGameState(createInitialState(), { type: 'START_MISSION' });
    if (!s.ok) throw new Error('expected ok');

    let current = s.state;
    const onIdentify = (frequencyHz: number) => {
      const res = reduceGameState(current, { type: 'IDENTIFY_SIGNAL', frequencyHz });
      if (res.ok) {
        current = res.state;
        return { ok: true };
      }
      return { ok: false, reason: res.reason };
    };

    render(
      <RadioPanel
        state={current}
        reducedMotion={true}
        onIdentify={onIdentify}
        onStepSound={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    // Two failed attempts trigger hint
    fireEvent.click(screen.getByTestId('radio-identify-btn'));
    fireEvent.click(screen.getByTestId('radio-identify-btn'));
    expect(screen.getByTestId('radio-hint')).toBeTruthy();

    // Direct numeric entry 7113000 Hz
    const input = screen.getByTestId('radio-numeric-input');
    fireEvent.change(input, { target: { value: '7113000' } });
    fireEvent.click(screen.getByTestId('radio-tune-btn'));
    expect(screen.getByTestId('radio-strength-display').textContent).toBe('90%');

    fireEvent.click(screen.getByTestId('radio-identify-btn'));
    expect(current.radioIdentified).toBe(true);
    expect(missionStep(current)).toBe('prepare');
  });

  it('PowerPanel surfaces diagnostic error when closing switch before parts installed', () => {
    const state = {
      ...createInitialState(),
      location: 'observatory' as const,
      quests: { 'last-broadcast': { stage: 'power' } },
      inventory: { 'repair-kit': 1, 'spare-fuse': 1 },
    };

    render(
      <PowerPanel
        state={state}
        onInstallFuse={() => ({ ok: true })}
        onInstallCable={() => ({ ok: false, reason: 'No cable' })}
        onSetSwitch={() => ({
          ok: false,
          reason: 'Breaker tripped open: both the blown fuse and damaged feeder cable must be replaced.',
        })}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByTestId('close-switch-btn'));
    expect(screen.getByTestId('power-feedback').textContent).toContain('Breaker tripped');
  });

  it('JournalPanel switches accessible tabs between Mission, Discoveries, and Badges', () => {
    const state = {
      ...createInitialState(),
      badges: ['signal-wrangler'],
      discoveries: ['ranch-radio-log'],
    };

    render(<JournalPanel state={state} onClose={vi.fn()} />);
    expect(screen.getByRole('tab', { name: 'Mission' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('tab', { name: /Badges/ }));
    expect(screen.getByText('Signal Wrangler')).toBeTruthy();
  });
});
