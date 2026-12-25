import { expect, test, type Page } from '@playwright/test';
import { diag, startNewGame, waitForSceneReady } from './helpers';

/** GUG-053: dawn, day, sunset and night on the outdoor maps, with interaction cues kept readable. */

const lighting = async (page: Page) => (await diag(page)).lighting!;

async function seed(page: Page, location: 'canyon' | 'observatory', timeOfDay: string) {
  await page.goto('/');
  await page.evaluate(
    ([loc, t]) => {
      localStorage.clear();
      localStorage.setItem('gug.settings.v1', JSON.stringify({ timeOfDay: t }));
      localStorage.setItem(
        'gug.save.v1',
        JSON.stringify({
          version: 1,
          savedAt: '2026-12-25T00:00:00.000Z',
          state: {
            schemaVersion: 1,
            playerName: 'Juno',
            dogName: 'Scout',
            appearance: { outfit: 'rust', hatBadge: 'star' },
            location: loc,
            position: loc === 'canyon' ? { x: 192, y: 512 } : { x: 480, y: 600 },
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
          },
        }),
      );
    },
    [location, timeOfDay] as const,
  );
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
}

test('day is unchanged; choosing night in Pause lights the ranch at once and lifts the markers above it', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  expect(await lighting(page)).toMatchObject({ time: 'day', washAlpha: 0, markersLifted: false, glowBoost: 1 });

  await page.getByTestId('hud-pause-btn').click();
  await expect(page.getByTestId('setting-time-of-day')).toHaveValue('day');
  await page.getByTestId('setting-time-of-day').selectOption('night');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await lighting(page)).time).toBe('night');
  const night = await lighting(page);
  expect(night.washAlpha).toBeGreaterThan(0.5);
  expect(night.markersLifted).toBe(true);
  expect(night.glowBoost).toBeGreaterThan(1);
  // The HUD's own cues are untouched.
  await expect(page.getByTestId('hud-location')).toBeVisible();

  for (const t of ['dawn', 'sunset']) {
    await page.getByTestId('hud-pause-btn').click();
    await page.getByTestId('setting-time-of-day').selectOption(t);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await lighting(page)).time).toBe(t);
    expect((await lighting(page)).markersLifted).toBe(true);
  }

  // Back to day: no wash, and markers return to their places among the world.
  await page.getByTestId('hud-pause-btn').click();
  await page.getByTestId('setting-time-of-day').selectOption('day');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await lighting(page)).markersLifted).toBe(false);
  expect((await lighting(page)).washAlpha).toBe(0);
});

test('the Badlands share the time of day; the observatory stays lamp-lit indoors', async ({ page }) => {
  await seed(page, 'canyon', 'sunset');
  expect((await diag(page)).location).toBe('canyon');
  expect(await lighting(page)).toMatchObject({ time: 'sunset', markersLifted: true });

  await seed(page, 'observatory', 'night');
  expect((await diag(page)).location).toBe('observatory');
  expect(await lighting(page)).toMatchObject({ time: 'day', washAlpha: 0, markersLifted: false });
});
