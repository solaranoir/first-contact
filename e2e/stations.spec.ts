import { expect, test, type Page } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/**
 * GUG-076: the ranch radio's station is chosen in Pause, saved as a preference, plays at the ranch
 * in place of the ranch music, and is muted while the receiver panel is open. What plays is read
 * from diagnostics (CI browsers have no audio device).
 */

const SAVE = {
  schemaVersion: 1,
  playerName: 'Juno',
  dogName: 'Scout',
  appearance: { outfit: 'rust', hatBadge: 'star' },
  location: 'ranch',
  position: { x: 608, y: 544 },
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
const NAMES = { ranch: 'Standing Wave Ranch', canyon: 'Redshift Badlands', observatory: 'Redshift Observatory' } as const;

async function seed(page: Page, state: Record<string, unknown>) {
  await page.goto('/');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('gug.save.v1', JSON.stringify({ version: 1, savedAt: '2026-12-23T00:00:00.000Z', state: s }));
  }, state);
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
}

async function audio(page: Page) {
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  if (!d) throw new Error('diagnostics unavailable');
  return d.audio;
}

async function chooseStation(page: Page, id: string, name: RegExp) {
  await page.getByTestId('hud-pause-btn').click();
  await page.getByTestId('setting-station').selectOption(id);
  await expect(page.getByTestId('station-identity')).toContainText(name);
  await page.keyboard.press('Escape');
}

test('a station plays at the ranch instead of the ranch music, stops elsewhere, and is kept after a reload', async ({ page }) => {
  await seed(page, SAVE);
  await expect.poll(async () => (await audio(page)).music.key).toBe('ranch');
  expect((await audio(page)).station.id).toBeNull();

  await chooseStation(page, 'homestead', /Standing Wave tune/);
  await expect.poll(async () => (await audio(page)).station.id).toBe('homestead');
  expect((await audio(page)).music.key).toBeNull();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gug.settings.v1') ?? '{}').radioStation)).toBe('homestead');

  await page.getByTestId('hud-map-btn').click();
  await page.getByTestId('travel-canyon').click();
  await expect(page.getByTestId('hud-location')).toHaveText(NAMES.canyon);
  await waitForSceneReady(page);
  await expect.poll(async () => (await audio(page)).station.id).toBeNull();
  expect((await audio(page)).music.key).toBe('canyon');

  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
  await page.getByTestId('hud-pause-btn').click();
  await expect(page.getByTestId('setting-station')).toHaveValue('homestead');
});

test('the station is muted while the receiver panel is open', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  await chooseStation(page, 'nightsky', /night broadcast/);
  await expect.poll(async () => (await audio(page)).station.id).toBe('nightsky');
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-radio').click();
  await page.getByTestId('dialogue-action-btn').click();
  await expect(page.getByTestId('radio-panel')).toBeVisible();
  await expect.poll(async () => (await audio(page)).station.silenced).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('radio-panel')).toBeHidden();
  await expect.poll(async () => (await audio(page)).station.silenced).toBe(false);
});
