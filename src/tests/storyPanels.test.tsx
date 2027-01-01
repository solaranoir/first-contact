import { cleanup, fireEvent, render, renderHook, screen, act } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useStoryPanels } from '../app/session/useStoryPanels.ts';
import {
  STORY_ART_SIZE,
  STORY_PANELS,
  STORY_PANEL_BY_ID,
  reachedStoryPanels,
  storyText,
  type StoryState,
} from '../content/storyPanels.ts';
import { MissionStepSchema, createInitialState, stepIndex, withMissionStep, type GameState } from '../domain/index.ts';
import { EndingPanel } from '../ui/panels/EndingPanel.tsx';
import { JournalPanel } from '../ui/panels/JournalPanel.tsx';
import { StoryPanelDialog, StoryPanelFigure } from '../ui/StoryPanelView.tsx';

/** GUG-054: illustrated story panels. */

const ART_DIR = join(process.cwd(), 'src/assets/art/story');
const artFile = (name: string) => join(ART_DIR, name);
const NAMES = { playerName: 'Juno', dogName: 'Scout' };

const at = (step: Parameters<typeof withMissionStep>[1], decision: GameState['decision'] = null): GameState => {
  const i = stepIndex(step);
  return {
    ...withMissionStep(createInitialState(), step),
    ...NAMES,
    decision,
    radioIdentified: i >= stepIndex('prepare'),
    cableFound: i >= stepIndex('power'),
    relaySolved: i >= stepIndex('decode'),
    recordingDecoded: i >= stepIndex('decide'),
    upgradeInstalled: step === 'complete',
    // The observatory is powered once the journey has got past it.
    power: i >= stepIndex('relay') ? { fuseInstalled: true, cableInstalled: true, switchClosed: true } : { fuseInstalled: false, cableInstalled: false, switchClosed: false },
  };
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Width and height of a WebP from its header (extended VP8X, or plain lossy VP8). */
function webpSize(file: string): { width: number; height: number } {
  const b = readFileSync(artFile(file));
  expect(b.subarray(0, 4).toString('latin1')).toBe('RIFF');
  expect(b.subarray(8, 12).toString('latin1')).toBe('WEBP');
  const kind = b.subarray(12, 16).toString('latin1');
  if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  expect(kind).toBe('VP8 ');
  return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
}

describe('GUG-054 story panels: content', () => {
  it('has the six moments, three on their own, one in the console and two endings', () => {
    expect(STORY_PANELS.map((p) => p.id)).toEqual([
      'ghost-carrier',
      'into-the-badlands',
      'observatory-wakes',
      'the-recording',
      'ending-reconnect',
      'ending-isolate',
    ]);
    expect(STORY_PANELS.filter((p) => p.shownIn === 'own')).toHaveLength(3);
    expect(STORY_PANELS.filter((p) => p.shownIn === 'console').map((p) => p.id)).toEqual(['the-recording']);
    expect(STORY_PANELS.filter((p) => p.shownIn === 'ending').map((p) => p.branch)).toEqual(['reconnect', 'isolate']);
    expect(STORY_PANEL_BY_ID.size).toBe(STORY_PANELS.length);
    for (const p of STORY_PANELS) expect(MissionStepSchema.safeParse(p.after).success).toBe(true);
  });

  it('has a caption and alt text for every panel, using profile names and no pronouns', () => {
    for (const p of STORY_PANELS) {
      expect(p.caption.length).toBeGreaterThan(40);
      expect(p.alt.length).toBeGreaterThan(40);
      expect(p.title.length).toBeGreaterThan(3);
      for (const text of [p.caption, p.alt]) {
        expect(text).not.toMatch(/\b(he|she|his|her|hers|him|they|their|them)\b/i);
        expect(text).not.toMatch(/\bJuno\b|\bScout\b/);
        expect(storyText(text, NAMES)).not.toMatch(/[{}]/);
      }
    }
    expect(storyText('{player} and {dog}', NAMES)).toBe('Juno and Scout');
  });

  it('shows nothing branch-specific before the decision, and the endings carry equal weight', () => {
    for (const p of STORY_PANELS) if (p.shownIn !== 'ending') expect(p.branch).toBeUndefined();
    const reconnect = STORY_PANEL_BY_ID.get('ending-reconnect')!;
    const isolate = STORY_PANEL_BY_ID.get('ending-isolate')!;
    const words = (s: string) => s.split(/\s+/).length;
    expect(Math.abs(words(reconnect.caption) - words(isolate.caption))).toBeLessThanOrEqual(6);
    expect(Math.abs(words(reconnect.alt) - words(isolate.alt))).toBeLessThanOrEqual(8);
  });

  it('is reached as the story moves on, and follows the decision', () => {
    const ids = (s: StoryState) => reachedStoryPanels(s).map((p) => p.id);
    expect(ids(at('arrival'))).toEqual([]);
    expect(ids(at('prepare'))).toEqual(['ghost-carrier']);
    expect(ids(at('survey'))).toEqual(['ghost-carrier', 'into-the-badlands']);
    expect(ids(at('relay'))).toContain('observatory-wakes');
    expect(ids(at('decide'))).toContain('the-recording');
    expect(ids(at('complete', 'reconnect'))).toEqual([...STORY_PANELS.map((p) => p.id).filter((id) => id !== 'ending-isolate')]);
    expect(ids(at('complete', 'isolate'))).toContain('ending-isolate');
    expect(ids(at('complete', 'isolate'))).not.toContain('ending-reconnect');
    // The recording waits for its saved fact.
    expect(ids({ ...at('decide'), recordingDecoded: false })).not.toContain('the-recording');
  });
});

describe('GUG-054 story panels: art', () => {
  it('has one WebP per panel, all 1672 × 941, and no strays', () => {
    const files = readdirSync(ART_DIR).filter((f) => !f.startsWith('.')).sort();
    expect(files).toEqual(STORY_PANELS.map((p) => `${p.id}.webp`).sort());
    for (const p of STORY_PANELS) expect(webpSize(`${p.id}.webp`)).toEqual(STORY_ART_SIZE);
  });

  it('keeps every panel under 1 MB, so six panels stay under 4 MB', () => {
    let total = 0;
    for (const p of STORY_PANELS) {
      const bytes = readFileSync(artFile(`${p.id}.webp`)).length;
      expect(bytes).toBeLessThan(1_000_000);
      total += bytes;
    }
    expect(total).toBeLessThan(4_000_000);
  });
});

describe('GUG-054 story panels: views', () => {
  const ghost = STORY_PANEL_BY_ID.get('ghost-carrier')!;

  it('shows the picture with alt text and the caption beside it', () => {
    render(<StoryPanelFigure panel={ghost} names={NAMES} reducedMotion={false} />);
    expect(screen.getByTestId('story-caption-ghost-carrier').textContent).toContain('Juno leans in to listen, and Scout’s ears lift');
    const art = screen.getByTestId('story-art-ghost-carrier');
    expect(art.getAttribute('alt')).toContain('Juno');
    expect(art.className).toContain('story-art-drift');
  });

  it('holds the art still under reduced motion and in thumbnails', () => {
    render(<StoryPanelFigure panel={ghost} names={NAMES} reducedMotion />);
    expect(screen.getByTestId('story-art-ghost-carrier').className).not.toContain('drift');
    cleanup();
    render(<StoryPanelFigure panel={ghost} names={NAMES} reducedMotion={false} compact />);
    expect(screen.getByTestId('story-art-ghost-carrier').className).not.toContain('drift');
  });

  it('opens as a dialog described by its caption, focuses Continue, and closes on Continue and Esc', () => {
    const onClose = vi.fn();
    render(<StoryPanelDialog panel={ghost} names={NAMES} reducedMotion={false} onClose={onClose} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-describedby')).toBe('story-caption-ghost-carrier');
    expect(document.activeElement).toBe(screen.getByTestId('story-continue-btn'));
    fireEvent.click(screen.getByTestId('story-continue-btn'));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(onClose.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('shows the ending that was chosen, and only that one, in the ending panel', () => {
    render(<EndingPanel state={at('complete', 'reconnect')} onContinueExploring={vi.fn()} onReturnToTitle={vi.fn()} />);
    expect(screen.getByTestId('story-figure-ending-reconnect')).toBeTruthy();
    expect(screen.queryByTestId('story-figure-ending-isolate')).toBeNull();
    cleanup();
    render(<EndingPanel state={at('complete', 'isolate')} onContinueExploring={vi.fn()} onReturnToTitle={vi.fn()} />);
    expect(screen.getByTestId('story-figure-ending-isolate')).toBeTruthy();
  });

  it('lists reached moments in the Journal, newest first', () => {
    render(<JournalPanel state={at('relay')} onClose={vi.fn()} />);
    const tab = screen.getByTestId('journal-tab-story');
    expect(tab.textContent).toContain('Story (3)');
    fireEvent.click(tab);
    const titles = [...screen.getByTestId('journal-story').querySelectorAll('article strong')].map((e) => e.textContent);
    expect(titles).toEqual(['Power Returns', 'Into the Redshift Badlands', 'A Ghost Carrier']);
  });
});

describe('GUG-054 story panels: queue', () => {
  it('queues moments reached while playing, never those already reached on load, and takes them in order', () => {
    const { result, rerender } = renderHook(({ s }) => useStoryPanels(s, true), { initialProps: { s: at('prepare') } });
    // Reached on load: quiet.
    expect(result.current.next).toBeNull();
    rerender({ s: at('survey') });
    expect(result.current.next).toBe('into-the-badlands');
    rerender({ s: at('relay') });
    expect(result.current.waiting).toBe(2);
    expect(result.current.next).toBe('into-the-badlands');
    act(() => result.current.consume());
    expect(result.current.next).toBe('observatory-wakes');
    act(() => result.current.consume());
    expect(result.current.next).toBeNull();
    // Console and ending moments never queue.
    rerender({ s: at('complete', 'isolate') });
    expect(result.current.next).toBeNull();
  });

  it('clears when play stops, and starts quietly again on the next journey', () => {
    const { result, rerender } = renderHook(({ s, playing }) => useStoryPanels(s, playing), {
      initialProps: { s: at('prepare'), playing: true },
    });
    rerender({ s: at('survey'), playing: true });
    expect(result.current.waiting).toBe(1);
    rerender({ s: at('survey'), playing: false });
    expect(result.current.waiting).toBe(0);
    rerender({ s: at('survey'), playing: true });
    expect(result.current.next).toBeNull();
  });
});

describe('GUG-054 story panels: observatory console', () => {
  it('shows the recording moment above the decision, and not once the decision is made', async () => {
    const { ObservatoryConsolePanel } = await import('../ui/panels/ObservatoryConsolePanel.tsx');
    const props = { onDecodeRecording: vi.fn(() => ({ ok: true })), onChooseDecision: vi.fn(() => ({ ok: true })), onClose: vi.fn() };
    render(<ObservatoryConsolePanel state={at('decide')} {...props} />);
    const figure = screen.getByTestId('story-figure-the-recording');
    expect(figure.textContent).toContain('There is a choice to make');
    expect(screen.getByTestId('decision-reconnect-btn')).toBeTruthy();
    cleanup();
    render(<ObservatoryConsolePanel state={at('return', 'isolate')} {...props} />);
    expect(screen.queryByTestId('story-figure-the-recording')).toBeNull();
  });
});
