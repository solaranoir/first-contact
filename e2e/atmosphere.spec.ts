import { expect, test, type Page } from '@playwright/test';
import { diag, startNewGame, waitForSceneReady } from './helpers';

/**
 * GUG-052: dust, wind, vegetation and machinery move gently; under reduced motion each holds
 * still instead of disappearing. The observatory's machinery lights follow its power.
 */

const SAVE = {
  schemaVersion: 1,
  playerName: 'Juno',
  dogName: 'Scout',
  appearance: { outfit: 'rust', hatBadge: 'star' },
  location: 'observatory',
  position: { x: 480, y: 600 },
  step: 'power',
  inventory: {},
  collectedSources: ['ranch-locker-kit', 'ranch-locker-fuse'],
  surveyPosts: ['north-ridge', 'ridge-west', 'basin-south'],
  radioIdentified: true,
  cableFound: true,
  power: { fuseInstalled: false, cableInstalled: false, switchClosed: false },
  relaySolved: false,
  recordingDecoded: false,
  decision: null,
  upgradeInstalled: false,
  pennant: 'rust',
  badges: [],
  discoveries: ['ranch-radio-log', 'signal-7113'],
};

async function seed(page: Page, state: Record<string, unknown>, settings?: Record<string, unknown>) {
  await page.goto('/');
  await page.evaluate(
    ([s, set]) => {
      localStorage.clear();
      localStorage.setItem('gug.save.v1', JSON.stringify({ version: 1, savedAt: '2026-12-24T00:00:00.000Z', state: s }));
      if (set) localStorage.setItem('gug.settings.v1', JSON.stringify(set));
    },
    [state, settings ?? null] as const,
  );
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
}

const atmosphere = async (page: Page) => (await diag(page)).atmosphere!;

test('the ranch has dust, wind, swaying plants and machinery that move', async ({ page }) => {
  await startNewGame(page, { reducedMotion: false });
  await waitForSceneReady(page);
  const a = await atmosphere(page);
  expect(a).toMatchObject({ motes: 12, wisps: 4, still: false });
  expect(a.sway).toBeGreaterThan(0);
  expect(a.spins).toBeGreaterThan(0);
  expect(a.glowsShown).toBeGreaterThan(0);
  const before = a.moteSample!;
  await expect.poll(async () => (await atmosphere(page)).moteSample!.x).not.toBe(before.x);
});

test('under reduced motion the atmosphere holds still instead of disappearing', async ({ page }) => {
  await startNewGame(page, { reducedMotion: true });
  await waitForSceneReady(page);
  const a = await atmosphere(page);
  // Still specks and streaks remain, so the place keeps its weather.
  expect(a).toMatchObject({ motes: 12, wisps: 4, still: true });
  const first = a.moteSample!;
  const frame = (await diag(page)).frame;
  await expect.poll(async () => (await diag(page)).frame).toBeGreaterThan(frame + 30);
  expect((await atmosphere(page)).moteSample).toEqual(first);
});

test('observatory machinery follows the power: fault lights while dark, status lights once restored', async ({ page }) => {
  await seed(page, SAVE, { reducedMotion: false });
  expect((await diag(page)).location).toBe('observatory');
  const dark = await atmosphere(page);
  // Indoor dust, no wind.
  expect(dark).toMatchObject({ motes: 9, wisps: 0, still: false });
  expect(dark.machinery).toEqual(
    expect.arrayContaining(['art.obs-emergency-light', 'art.obs-junction-damaged', 'art.obs-relay-rack']),
  );
  expect(dark.machinery).not.toContain('art.obs-console-powered');

  await seed(page, { ...SAVE, step: 'relay', power: { fuseInstalled: true, cableInstalled: true, switchClosed: true } }, { reducedMotion: false });
  const lit = await atmosphere(page);
  expect(lit.glows).toBe(dark.glows);
  // Emergency lamps and the damaged junction go out; the console, battery and repaired junction
  // come on. The relay rack still shows its fault until the relay is solved.
  expect(lit.machinery).toEqual(
    expect.arrayContaining(['art.obs-console-powered', 'art.obs-battery-lit', 'art.obs-junction-repaired', 'art.obs-relay-rack']),
  );
  expect(lit.machinery).not.toContain('art.obs-emergency-light');
  expect(lit.machinery).not.toContain('art.obs-junction-damaged');
});
