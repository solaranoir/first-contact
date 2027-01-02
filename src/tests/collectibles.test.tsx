import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import {
  BADGES,
  COLLECTIBLES,
  COLLECTIBLE_DISPLAY,
  COLLECTIBLE_SOURCE_SCALE,
  COLLECTIBLE_STATUS,
  DISCOVERIES,
  PATCHES,
  POSTCARDS,
  POSTCARD_BACK_ID,
  STAMPS,
  earnedCollectibles,
} from '../content/index.ts';
import { createInitialState, stepIndex, withMissionStep, type GameState } from '../domain/index.ts';
import { reconcileState } from '../domain/invariants.ts';
import { COLLECTIBLE_URLS } from '../ui/collectibleUrls.ts';
import { JournalPanel } from '../ui/panels/JournalPanel.tsx';

afterEach(() => cleanup());

const ART = 'src/assets/art/collectibles';
function pngHeader(file: string) {
  const b = fs.readFileSync(file);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), bitDepth: b[24], colourType: b[25] };
}

/** A state part-way through the journey, with the flags the invariants expect. */
function at(step: Parameters<typeof withMissionStep>[1], decision: GameState['decision'] = null): GameState {
  const i = stepIndex(step);
  return reconcileState({
    ...withMissionStep(createInitialState(), step),
    decision,
    radioIdentified: i >= stepIndex('prepare'),
    cableFound: i >= stepIndex('power'),
    relaySolved: i >= stepIndex('decode'),
    recordingDecoded: i >= stepIndex('decide'),
    upgradeInstalled: step === 'complete',
    power: i >= stepIndex('relay') ? { fuseInstalled: true, cableInstalled: true, switchClosed: true } : { fuseInstalled: false, cableInstalled: false, switchClosed: false },
  }).state;
}

describe('GUG-055 collectible art', () => {
  it('has 7 patches, a stamp for every discovery, 7 postcards and one back', () => {
    expect(PATCHES).toHaveLength(7);
    expect(POSTCARDS).toHaveLength(7);
    expect(STAMPS.map((s) => s.id)).toEqual(DISCOVERIES.map((d) => `stamp-${d.id}`));
    expect(STAMPS).toHaveLength(10);
    expect(new Set(COLLECTIBLES.map((c) => c.id)).size).toBe(COLLECTIBLES.length);
    for (const c of COLLECTIBLES) expect(c.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('ships every file as an RGBA PNG at exactly 2× its display size', () => {
    expect(COLLECTIBLE_SOURCE_SCALE).toBe(2);
    for (const c of COLLECTIBLES) {
      const size = COLLECTIBLE_DISPLAY[c.kind];
      expect(pngHeader(`${ART}/${c.id}.png`), c.id).toEqual({
        width: size.width * 2,
        height: size.height * 2,
        bitDepth: 8,
        colourType: 6,
      });
      expect(COLLECTIBLE_URLS[c.id], c.id).toBeTruthy();
    }
    expect(pngHeader(`${ART}/${POSTCARD_BACK_ID}.png`)).toMatchObject({ width: 400, height: 280, colourType: 6 });
    expect(COLLECTIBLE_URLS[POSTCARD_BACK_ID]).toBeTruthy();
    // Nothing else sits in the folder.
    expect(fs.readdirSync(ART).sort()).toEqual([...COLLECTIBLES.map((c) => c.id), POSTCARD_BACK_ID].map((n) => `${n}.png`).sort());
  });

  it('keeps the original sheet, records provenance and waits for the owner to approve the look', () => {
    expect(fs.existsSync('docs/design-bible/reference/collectibles/collectibles-sheet.png')).toBe(true);
    expect(COLLECTIBLE_STATUS).toBe('in-engine-review');
  });

  it('describes each picture in alt text that is more than its name', () => {
    for (const c of COLLECTIBLES) {
      expect(c.alt.length, c.id).toBeGreaterThan(30);
      expect(c.alt.toLowerCase()).not.toBe(c.name.toLowerCase());
      expect(c.hint.length).toBeGreaterThan(10);
    }
  });

  it('weights both endings equally: the same set of pieces for each', () => {
    const only = (d: 'reconnect' | 'isolate') => COLLECTIBLES.filter((c) => 'decision' in c.earnedBy && c.earnedBy.decision === d);
    expect(only('reconnect').map((c) => c.kind)).toEqual(only('isolate').map((c) => c.kind));
    expect(only('reconnect')).toHaveLength(2);
  });

  it('earns each piece from something the save already records', () => {
    const badgeIds = BADGES.map((b) => b.id);
    const discoveryIds = DISCOVERIES.map((d) => d.id);
    for (const c of COLLECTIBLES) {
      const by = c.earnedBy;
      if ('badge' in by) expect(badgeIds).toContain(by.badge);
      if ('discovery' in by) expect(discoveryIds).toContain(by.discovery);
    }
  });
});

describe('GUG-055 earning', () => {
  it('starts with nothing, and a new game has an empty collection', () => {
    expect(earnedCollectibles(createInitialState())).toEqual([]);
  });

  it('awards the ranch pieces for the first signal, and nothing from the endings', () => {
    const earned = earnedCollectibles(at('tune'));
    expect(earned).toContain('patch-standing-wave-homestead');
    expect(earned).toContain('stamp-ranch-radio-log');
    expect(earned).toContain('postcard-standing-wave-dusk');
    expect(earned.filter((id) => /meridian-reconnected|a-quiet-frontier|three-lamps/.test(id))).toEqual([]);
  });

  it('is derived from the state, so it persists with a save and only ever grows along the journey', () => {
    const steps = ['arrival', 'tune', 'prepare', 'depart', 'survey', 'companion', 'power', 'relay', 'decode', 'decide'] as const;
    let before = 0;
    for (const step of steps) {
      const n = earnedCollectibles(at(step)).length;
      expect(n, step).toBeGreaterThanOrEqual(before);
      before = n;
    }
    // The same state always earns the same things.
    expect(earnedCollectibles(at('relay'))).toEqual(earnedCollectibles(JSON.parse(JSON.stringify(at('relay')))));
  });

  it('gives a chosen ending its own patch and postcard, and not the other ending', () => {
    const reconnect = earnedCollectibles(at('complete', 'reconnect'));
    const isolate = earnedCollectibles(at('complete', 'isolate'));
    expect(reconnect).toEqual(expect.arrayContaining(['patch-meridian-reconnected', 'postcard-three-lamps']));
    expect(reconnect).not.toContain('patch-a-quiet-frontier');
    expect(isolate).toEqual(expect.arrayContaining(['patch-a-quiet-frontier', 'postcard-a-quiet-frontier']));
    expect(isolate).not.toContain('patch-meridian-reconnected');
    expect(reconnect).toHaveLength(isolate.length);
  });
});

describe('GUG-055 Journal collection', () => {
  const open = (state: GameState) => {
    render(<JournalPanel state={state} onClose={() => {}} />);
    fireEvent.click(screen.getByTestId('journal-tab-collection'));
    return screen.getByTestId('journal-collection');
  };

  it('counts what is earned and shows locked pieces as a hint without their art', () => {
    const panel = open(at('tune'));
    expect(screen.getByTestId('journal-tab-collection').textContent).toMatch(/Collection \(\d+\/24\)/);
    const locked = within(panel).getByTestId('collectible-patch-a-quiet-frontier');
    expect(locked.getAttribute('data-earned')).toBe('false');
    expect(locked.querySelector('img')).toBeNull();
    const earned = within(panel).getByTestId('collectible-patch-standing-wave-homestead');
    expect(earned.getAttribute('data-earned')).toBe('true');
    expect(earned.querySelector('img')?.getAttribute('alt')).toMatch(/shield patch/i);
  });

  it('turns an earned postcard over to its back, and back again', () => {
    const panel = open(at('tune'));
    const card = within(panel).getByTestId('collectible-postcard-standing-wave-dusk');
    const flip = within(card).getByRole('button', { name: 'Turn over' });
    fireEvent.click(flip);
    expect(within(card).getByRole('button', { name: 'Show the picture' }).getAttribute('aria-pressed')).toBe('true');
    expect(card.querySelector('img')?.getAttribute('alt')).toMatch(/back of the postcard/i);
    fireEvent.click(within(card).getByRole('button', { name: 'Show the picture' }));
    expect(card.querySelector('img')?.getAttribute('alt')).toMatch(/ranch cabin/i);
  });

  it('shows the embroidered patch on the badge it replaces', () => {
    render(<JournalPanel state={at('decode')} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: /Badges/ }));
    const img = screen.getByAltText('Signal Wrangler');
    expect(img.getAttribute('src')).toBe(COLLECTIBLE_URLS['patch-signal-wrangler']);
  });
});
