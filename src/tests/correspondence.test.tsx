import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CORRESPONDENTS, LETTERS, LETTER_BY_ID, letterText, receivedLetters } from '../content/correspondence.ts';
import { CALL_CUE_NAMES, CALL_FOR, CALL_NOTES } from '../audio/calls.ts';
import { MissionStepSchema, createInitialState, stepIndex, withMissionStep, type GameState } from '../domain/index.ts';
import { JournalPanel } from '../ui/panels/JournalPanel.tsx';

/** GUG-092: recurring radio correspondents, their letters, and the call tones. */

afterEach(cleanup);

/** A state at `step` with the saved facts a real journey would have by then. */
const at = (step: Parameters<typeof withMissionStep>[1], decision: GameState['decision'] = null): GameState => {
  const i = stepIndex(step);
  return {
    ...withMissionStep(createInitialState(), step),
    decision,
    radioIdentified: i >= stepIndex('prepare'),
    cableFound: i >= stepIndex('power'),
    relaySolved: i >= stepIndex('decode'),
    upgradeInstalled: step === 'complete',
  };
};

describe('GUG-092 letters', () => {
  it('come only from the three approved candidates, in their approved roles', () => {
    expect(Object.keys(CORRESPONDENTS).sort()).toEqual(['inez-vale', 'kit-rook', 'mara-venn']);
    expect(CORRESPONDENTS['mara-venn']).toMatchObject({ role: 'Relay technician', territory: 'Copper Meridian' });
    expect(CORRESPONDENTS['inez-vale']).toMatchObject({ role: 'Seed archivist', territory: 'Verdant Reach' });
    expect(CORRESPONDENTS['kit-rook']).toMatchObject({ role: 'Courier', territory: 'The Drift' });
    for (const id of Object.keys(CORRESPONDENTS)) expect(LETTERS.some((l) => l.from === id)).toBe(true);
  });

  it('have unique stable ids and valid steps', () => {
    expect(LETTER_BY_ID.size).toBe(LETTERS.length);
    for (const l of LETTERS) expect(MissionStepSchema.safeParse(l.after).success).toBe(true);
  });

  it('none before the receiver works; they accumulate as the story moves on', () => {
    expect(receivedLetters(at('arrival'))).toHaveLength(0);
    expect(receivedLetters(at('tune'))).toHaveLength(0);
    expect(receivedLetters(at('prepare')).map((l) => l.id)).toEqual(['kit-first-packet']);
    const counts = MissionStepSchema.options.map((s) => receivedLetters(at(s, stepIndex(s) >= stepIndex('return') ? 'reconnect' : null)).length);
    for (let i = 1; i < counts.length; i += 1) expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]!);
  });

  it('make no branch claim before the decision, and give both endings equal weight', () => {
    for (const l of LETTERS) {
      if (stepIndex(l.after) < stepIndex('return')) expect(l.branch).toBeUndefined();
    }
    const reconnect = receivedLetters(at('complete', 'reconnect'));
    const isolate = receivedLetters(at('complete', 'isolate'));
    expect(reconnect.length).toBe(isolate.length);
    expect(reconnect.map((l) => l.id)).toContain('mara-after-reconnect');
    expect(reconnect.map((l) => l.id)).not.toContain('mara-after-isolate');
    expect(isolate.map((l) => l.id)).toContain('mara-after-isolate');
    const words = (id: string) => LETTER_BY_ID.get(id)!.body.join(' ').split(/\s+/).length;
    expect(Math.abs(words('mara-after-reconnect') - words('mara-after-isolate'))).toBeLessThanOrEqual(8);
  });

  it('wait for their saved fact as well as the step', () => {
    const notInstalled = { ...at('complete', 'reconnect'), upgradeInstalled: false };
    expect(receivedLetters(notInstalled).map((l) => l.id)).not.toContain('kit-pre-amp');
    const noDecision = { ...at('return'), decision: null };
    expect(receivedLetters(noDecision).some((l) => l.branch !== undefined)).toBe(false);
  });

  it('mention the pre-amp only once it is installed', () => {
    for (const l of LETTERS) {
      if (/pre-amp/i.test(l.body.join(' '))) expect(l.requires).toBe('upgradeInstalled');
    }
  });

  it('use the profile’s names, never hardcoded ones', () => {
    for (const l of LETTERS) expect(l.body.join(' ')).not.toMatch(/\bScout\b|\bJuno\b/);
    const text = letterText(LETTER_BY_ID.get('inez-greenhouse-care')!, { playerName: 'Ada', dogName: 'Biscuit' }).join(' ');
    expect(text).toContain('Biscuit');
    expect(text).not.toContain('{dog}');
  });
});

describe('GUG-092 call tones', () => {
  it('each correspondent has a distinct call, none pulsing in threes', () => {
    expect(new Set(Object.values(CALL_FOR)).size).toBe(3);
    for (const cue of CALL_CUE_NAMES) {
      expect(CALL_NOTES[cue].length).toBe(2);
      const freqs = CALL_NOTES[cue].map(([, hz]) => hz);
      expect(new Set(freqs).size).toBe(freqs.length);
    }
  });
});

describe('GUG-092 Journal letters', () => {
  it('lists received letters newest first as full transcripts, and marks new ones', () => {
    const state = { ...at('complete', 'isolate'), playerName: 'Ada', dogName: 'Biscuit' };
    const onRead = vi.fn();
    render(<JournalPanel state={state} onClose={vi.fn()} unreadLetters={['inez-beans']} onReadLetters={onRead} />);
    const tab = screen.getByTestId('journal-tab-letters');
    expect(tab.textContent).toContain('Letters (6)');
    expect(tab.textContent).toContain('1 new');
    fireEvent.click(tab);
    expect(onRead).toHaveBeenCalled();
    const cards = screen.getByTestId('journal-letters').querySelectorAll('article');
    expect(cards[0]?.getAttribute('data-testid')).toBe('letter-inez-beans');
    expect(screen.getByTestId('letter-inez-beans').textContent).toContain('NEW');
    expect(screen.getByTestId('letter-mara-after-isolate').textContent).toContain('From Mara Venn · Relay technician, Copper Meridian');
    expect(screen.queryByTestId('letter-mara-after-reconnect')).toBeNull();
    expect(screen.getByTestId('letter-inez-greenhouse-care').textContent).toContain('Biscuit');
  });

  it('says so when no letters have arrived', () => {
    render(<JournalPanel state={at('arrival')} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId('journal-tab-letters'));
    expect(screen.getByTestId('journal-letters').textContent).toContain('No letters yet');
  });
});
