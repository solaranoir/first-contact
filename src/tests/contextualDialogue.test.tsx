import { act, cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getAntennaDialogue,
  getBuriedCableDialogue,
  getGreenhouseDialogue,
  getRanchRadioIntroDialogue,
  getStarChartDialogue,
  type DialoguePayload,
} from '../content/index.ts';
import { PORTRAIT_EXPRESSIONS } from '../content/assets/portraits.ts';
import { createInitialState, type GameState } from '../domain/index.ts';
import { appendDialogueHistory, DIALOGUE_HISTORY_LIMIT, useDialogueHistory } from '../app/session/useDialogueHistory.ts';
import type { ActiveModal } from '../app/modals/activeModal.ts';
import { DialoguePanel } from '../ui/panels/DialoguePanel.tsx';

afterEach(() => cleanup());

const base = createInitialState({ playerName: 'Juno', dogName: 'Biscuit' });
const SURVEYED: Partial<GameState> = { surveyPosts: ['survey-post-north', 'survey-post-ridge', 'survey-post-basin'] };

/** Every dialogue the game can show, across the states that change its words. */
function everyDialogue(): DialoguePayload[] {
  const states: GameState[] = [
    base,
    { ...base, ...SURVEYED },
    { ...base, ...SURVEYED, cableFound: true },
    { ...base, upgradeInstalled: true, decision: 'reconnect', recordingDecoded: true },
    { ...base, upgradeInstalled: true, decision: 'isolate', pennant: 'sage' },
  ];
  return states.flatMap((s) => [
    getRanchRadioIntroDialogue(s),
    getGreenhouseDialogue(s),
    getAntennaDialogue(s),
    getBuriedCableDialogue(s),
    getStarChartDialogue(s),
  ]);
}

function panel(dialogue: DialoguePayload, earlier: DialoguePayload[] = [], onAction = vi.fn()) {
  return render(
    <DialoguePanel
      dialogue={dialogue}
      earlier={earlier}
      playerName="Juno"
      dogName="Biscuit"
      appearance={{ outfit: 'rust', hatBadge: 'star' }}
      onAction={onAction}
      onClose={() => {}}
    />,
  );
}

describe('GUG-063 dialogue content', () => {
  it('gives every portrait line a drawn expression, and only the player speaks', () => {
    for (const d of everyDialogue()) {
      for (const line of d.lines) {
        expect(line.text.trim().length, d.id).toBeGreaterThan(0);
        if (line.kind === 'narration') continue;
        const drawn: readonly string[] = line.who === 'player' ? PORTRAIT_EXPRESSIONS.cowgirl : PORTRAIT_EXPRESSIONS.scout;
        expect(drawn, `${d.id}: ${line.expression}`).toContain(line.expression);
        if (line.kind === 'speech') expect(line.who).toBe('player');
      }
    }
  });

  it('keeps notes about places and machines as narration, with no portraits', () => {
    const places = ['ranch-greenhouse', 'ranch-antenna', 'observatory-star-chart'];
    for (const d of everyDialogue().filter((x) => places.includes(x.id))) {
      expect(d.lines.every((l) => l.kind === 'narration'), d.id).toBe(true);
    }
  });
});

describe('GUG-063 dialogue panel', () => {
  it("shows the player's speech in a bubble beside her portrait, and Scout's actions beside his", () => {
    panel(getRanchRadioIntroDialogue(base));
    const thread = screen.getByTestId('dialogue-thread');
    const beats = within(thread).getAllByRole('listitem');
    expect(beats.map((b) => b.dataset.kind)).toEqual(['speech', 'action', 'speech']);
    expect(beats[0]!.querySelector('.dialogue-bubble')).not.toBeNull();
    expect(within(beats[0]!).getByText('Juno')).toBeTruthy();
    expect(within(beats[0]!).getByTestId('portrait-cowgirl-thinking').getAttribute('alt')).toBe('');
    expect(beats[1]!.querySelector('.dialogue-bubble')).toBeNull();
    expect(within(beats[1]!).getByTestId('portrait-scout-alert')).toBeTruthy();
    expect(within(beats[1]!).getByText('Biscuit')).toBeTruthy();
  });

  it('shows narration without a portrait', () => {
    panel(getStarChartDialogue(base));
    const beats = within(screen.getByTestId('dialogue-thread')).getAllByRole('listitem');
    for (const b of beats) {
      expect(b.dataset.kind).toBeUndefined();
      expect(b.querySelector('.portrait')).toBeNull();
    }
  });

  it('is described by its conversation, and focuses the main action when there is one', () => {
    panel(getRanchRadioIntroDialogue(base));
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-describedby')).toBe(screen.getByTestId('dialogue-thread').id);
    expect(document.activeElement).toBe(screen.getByTestId('dialogue-action-btn'));
  });

  it('focuses Close when the note has nothing to do', () => {
    const note = { ...getStarChartDialogue(base), actionLabel: undefined, actionKind: undefined };
    panel(note);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Close Meridian/ }));
  });

  it('keeps earlier conversations behind a toggle, newest first, without repeating this one', () => {
    const greenhouse = getGreenhouseDialogue(base);
    const mast = getAntennaDialogue(base);
    const current = getRanchRadioIntroDialogue(base);
    panel(current, [greenhouse, mast, current]);
    const toggle = screen.getByTestId('dialogue-history-toggle');
    expect(toggle.textContent).toBe('Show earlier conversations (2)');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    const history = screen.getByTestId('dialogue-history');
    expect(history.hidden).toBe(true);
    expect(toggle.getAttribute('aria-controls')).toBe(history.id);

    toggle.focus();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(history.hidden).toBe(false);
    const entries = within(history).getAllByRole('region');
    expect(entries.map((e) => e.getAttribute('aria-label'))).toEqual([
      `${mast.speaker} · ${mast.role}`,
      `${greenhouse.speaker} · ${greenhouse.role}`,
    ]);
    expect(document.activeElement).toBe(toggle);
  });

  it('has no history toggle on the first conversation', () => {
    const current = getGreenhouseDialogue(base);
    panel(current, [current]);
    expect(screen.queryByTestId('dialogue-history-toggle')).toBeNull();
  });
});

describe('GUG-063 conversation history', () => {
  it('adds newest last, skips an unchanged repeat, keeps a changed one, and caps its length', () => {
    const a = getStarChartDialogue(base);
    const b = getGreenhouseDialogue(base);
    let h = appendDialogueHistory([], a);
    h = appendDialogueHistory(h, b);
    h = appendDialogueHistory(h, getStarChartDialogue(base)); // same words: moves to the end, no copy
    expect(h.map((d) => d.id)).toEqual(['ranch-greenhouse', 'observatory-star-chart']);
    h = appendDialogueHistory(h, getStarChartDialogue({ ...base, recordingDecoded: true }));
    expect(h.map((d) => d.id)).toEqual(['ranch-greenhouse', 'observatory-star-chart', 'observatory-star-chart']);

    let long: readonly DialoguePayload[] = [];
    for (let i = 0; i < DIALOGUE_HISTORY_LIMIT + 5; i++) long = appendDialogueHistory(long, { ...a, id: `note-${i}` });
    expect(long).toHaveLength(DIALOGUE_HISTORY_LIMIT);
    expect(long.at(-1)!.id).toBe(`note-${DIALOGUE_HISTORY_LIMIT + 4}`);
  });

  it('records each dialogue as it opens and clears on leaving the world', () => {
    const greenhouse: ActiveModal = { type: 'dialogue', payload: getGreenhouseDialogue(base) };
    const mast: ActiveModal = { type: 'dialogue', payload: getAntennaDialogue(base) };
    const { result, rerender } = renderHook(({ modal, playing }) => useDialogueHistory(modal, playing), {
      initialProps: { modal: greenhouse as ActiveModal, playing: true },
    });
    expect(result.current.map((d) => d.id)).toEqual(['ranch-greenhouse']);
    rerender({ modal: { type: 'journal' }, playing: true });
    rerender({ modal: mast, playing: true });
    expect(result.current.map((d) => d.id)).toEqual(['ranch-greenhouse', 'ranch-antenna']);
    act(() => rerender({ modal: null, playing: false }));
    expect(result.current).toEqual([]);
  });
});
