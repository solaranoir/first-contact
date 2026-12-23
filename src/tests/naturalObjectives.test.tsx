import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MISSION_STEPS } from '../content/mission.ts';
import { createInitialState, withMissionStep } from '../domain/index.ts';
import { createDefaultSettings } from '../persistence/settingsRepository.ts';
import { GameHud } from '../ui/GameHud.tsx';
import { JournalPanel } from '../ui/panels/JournalPanel.tsx';

afterEach(() => cleanup());

/** "Beat 5", "5/11", "Step 3 of 12" and the like. */
const COUNTER = /\b(?:beat|step)\s*\d|\d+\s*(?:\/|of)\s*\d+/i;

const hud = (step: (typeof MISSION_STEPS)[number]['step']) => (
  <GameHud
    state={withMissionStep(createInitialState(), step)}
    settings={createDefaultSettings()}
    nearby={null}
    banner={null}
    onDismissBanner={vi.fn()}
    onInteract={vi.fn()}
    onOpenJournal={vi.fn()}
    onOpenMap={vi.fn()}
    onOpenInventory={vi.fn()}
    onOpenDirectory={vi.fn()}
    onOpenPause={vi.fn()}
    onVirtualInput={vi.fn()}
  />
);

describe('GUG-058 natural-language objectives', () => {
  it.each(MISSION_STEPS.map((s) => [s.step, s] as const))('%s: the HUD names the beat and states the objective, with no counter', (step, guide) => {
    render(hud(step));
    const card = screen.getByLabelText('Current mission log');
    expect(card.textContent).not.toMatch(COUNTER);
    expect(screen.getByTestId('hud-mission-title').textContent).toBe(guide.title);
    expect(screen.getByTestId('hud-objective').textContent).toBe(guide.objective);
    expect(card.getAttribute('data-mission-step')).toBe(step);
  });

  it('objectives and titles are sentences and names, never counters', () => {
    for (const s of MISSION_STEPS) {
      expect(s.title, s.step).not.toMatch(COUNTER);
      expect(s.objective, s.step).not.toMatch(COUNTER);
    }
  });

  it('the journal’s objective box says what to do; the chapter list keeps its order', () => {
    render(<JournalPanel state={withMissionStep(createInitialState(), 'survey')} onClose={vi.fn()} />);
    expect(screen.getByText('Current Objective')).toBeTruthy();
    expect(screen.queryByText(/Current Objective · Beat/)).toBeNull();
    expect(screen.getByText('5. Badlands Signal Survey')).toBeTruthy();
  });

  it('says Mission Complete in the journal once the mission is done', () => {
    render(<JournalPanel state={withMissionStep(createInitialState(), 'complete')} onClose={vi.fn()} />);
    expect(screen.getByText('Mission Complete')).toBeTruthy();
  });
});
