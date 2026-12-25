import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BROADCASTS, BROADCAST_BY_ID, LISTEN_MS, nextUnheard, onAirBroadcasts } from '../content/broadcasts.ts';
import { useBroadcasts } from '../app/session/useBroadcasts.ts';
import { MissionStepSchema, createInitialState, stepIndex, withMissionStep, type GameState } from '../domain/index.ts';
import { broadcastLog, createBroadcastLog } from '../persistence/broadcastLog.ts';
import { JournalPanel } from '../ui/panels/JournalPanel.tsx';

/** GUG-077: fictional broadcasts. */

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

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('GUG-077 broadcasts', () => {
  it('cover all three stations, with announcements and transmissions, and stable ids', () => {
    expect(new Set(BROADCASTS.map((b) => b.station))).toEqual(new Set(['homestead', 'sonde', 'nightsky']));
    expect(new Set(BROADCASTS.map((b) => b.kind))).toEqual(new Set(['announcement', 'transmission']));
    expect(BROADCAST_BY_ID.size).toBe(BROADCASTS.length);
    for (const b of BROADCASTS) expect(MissionStepSchema.safeParse(b.after).success).toBe(true);
  });

  it('come on air as the story moves, and follow the decision with equal weight', () => {
    expect(onAirBroadcasts(at('arrival')).map((b) => b.id)).toEqual(['sonde-dust-advisory', 'porch-repair-exchange']);
    for (const b of BROADCASTS) if (stepIndex(b.after) < stepIndex('return')) expect(b.branch).toBeUndefined();
    const r = onAirBroadcasts(at('complete', 'reconnect')).map((b) => b.id);
    const i = onAirBroadcasts(at('complete', 'isolate')).map((b) => b.id);
    expect(r.length).toBe(i.length);
    expect(r).toContain('nightsky-after-reconnect');
    expect(r).not.toContain('nightsky-after-isolate');
    expect(i).toContain('nightsky-after-isolate');
    const words = (id: string) => BROADCAST_BY_ID.get(id)!.transcript.join(' ').split(/\s+/).length;
    expect(Math.abs(words('nightsky-after-reconnect') - words('nightsky-after-isolate'))).toBeLessThanOrEqual(6);
  });

  it('wait for their saved fact, and never use hardcoded names or pronouns for Kit', () => {
    expect(onAirBroadcasts({ ...at('decode'), relaySolved: false }).map((b) => b.id)).not.toContain('nightsky-archive-test');
    for (const b of BROADCASTS) {
      const text = b.transcript.join(' ');
      expect(text).not.toMatch(/\bScout\b|\bJuno\b/);
      if (text.includes('Kit')) expect(text).not.toMatch(/\b(he|she|his|her|him)\b/i);
    }
  });

  it('picks the next unheard broadcast per station', () => {
    const s = at('arrival');
    expect(nextUnheard(s, 'sonde', new Set())?.id).toBe('sonde-dust-advisory');
    expect(nextUnheard(s, 'sonde', new Set(['sonde-dust-advisory']))).toBeNull();
    expect(nextUnheard(s, 'nightsky', new Set())).toBeNull();
  });
});

describe('GUG-077 per-slot log', () => {
  it('keeps heard broadcasts per slot, ignores damaged data, and clears', () => {
    const mem = new Map<string, string>();
    const log = createBroadcastLog({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) });
    log.add('slot-1', 'a');
    log.add('slot-1', 'a');
    log.add('slot-2', 'b');
    expect(log.load('slot-1')).toEqual(['a']);
    expect(log.load('slot-2')).toEqual(['b']);
    mem.set('gug.broadcasts.slot-3', '{not json');
    expect(log.load('slot-3')).toEqual([]);
    log.clear('slot-1');
    expect(log.load('slot-1')).toEqual([]);
  });
});

describe('GUG-077 listening', () => {
  it('hears a broadcast after LISTEN_MS at the ranch with the station chosen, then announces it', () => {
    vi.useFakeTimers();
    const showNotice = vi.fn();
    const props = { state: { ...at('arrival'), location: 'ranch' as const }, station: 'sonde' as const, slot: 'slot-1', listening: true, showNotice };
    const { result } = renderHook((p: typeof props) => useBroadcasts(p), { initialProps: props });
    act(() => vi.advanceTimersByTime(LISTEN_MS - 500));
    expect(result.current.heard).toEqual([]);
    act(() => vi.advanceTimersByTime(600));
    expect(result.current.heard).toEqual(['sonde-dust-advisory']);
    expect(result.current.unread).toEqual(['sonde-dust-advisory']);
    expect(showNotice).toHaveBeenCalledWith('info', expect.stringContaining('Heard on Weather Sonde: Dust advisory'));
    expect(broadcastLog.load('slot-1')).toEqual(['sonde-dust-advisory']);
  });

  it('hears nothing while paused, away from the ranch, or with the radio off', () => {
    vi.useFakeTimers();
    const base = { state: { ...at('arrival'), location: 'ranch' as const }, station: 'sonde' as const, slot: 'slot-1', listening: true, showNotice: vi.fn() };
    for (const p of [
      { ...base, listening: false },
      { ...base, state: { ...base.state, location: 'canyon' as const } },
      { ...base, station: 'off' as const },
    ]) {
      const { result, unmount } = renderHook(() => useBroadcasts(p));
      act(() => vi.advanceTimersByTime(LISTEN_MS * 3));
      expect(result.current.heard).toEqual([]);
      unmount();
    }
  });
});

describe('GUG-077 Journal broadcasts', () => {
  it('lists heard broadcasts newest first with transcripts, marks new ones, and says what is still on air', () => {
    const onRead = vi.fn();
    render(
      <JournalPanel
        state={at('arrival')}
        onClose={vi.fn()}
        heardBroadcasts={['porch-repair-exchange']}
        unreadBroadcasts={['porch-repair-exchange']}
        onReadBroadcasts={onRead}
      />,
    );
    const tab = screen.getByTestId('journal-tab-broadcasts');
    expect(tab.textContent).toContain('Broadcasts (1) · 1 new');
    fireEvent.click(tab);
    expect(onRead).toHaveBeenCalled();
    expect(screen.getByTestId('broadcast-porch-repair-exchange').textContent).toContain('Repair exchange this week');
    expect(screen.getByTestId('broadcast-porch-repair-exchange').textContent).toContain('NEW');
    expect(screen.getByTestId('broadcasts-hint').textContent).toContain('1 more broadcast is on air now');
  });
});
