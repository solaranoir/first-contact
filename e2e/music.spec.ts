import { expect, test, type Page } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/**
 * GUG-075: the music follows the title screen, the place and the pause state. What plays is read
 * from diagnostics (CI browsers have no audio device, so nothing is measured as sound here).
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

async function music(page: Page) {
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  if (!d) throw new Error('diagnostics unavailable');
  return d.audio.music;
}

async function travel(page: Page, to: keyof typeof NAMES) {
  await page.getByTestId('hud-map-btn').click();
  await page.getByTestId(`travel-${to}`).click();
  await expect(page.getByTestId('hud-location')).toHaveText(NAMES[to]);
  await waitForSceneReady(page);
}

// The title screen's theme is unit-tested (music.test.ts): diagnostics exist only once the game mounts.
test('each place has its arrangement, crossfading', async ({ page }) => {
  await seed(page, SAVE);
  await expect.poll(async () => (await music(page)).key).toBe('ranch');
  await expect.poll(async () => (await music(page)).tracks).toBe(1);

  await travel(page, 'canyon');
  await expect.poll(async () => (await music(page)).key).toBe('canyon');
  // The ranch arrangement is released after its crossfade, never piling up.
  await expect.poll(async () => (await music(page)).tracks, { timeout: 8000 }).toBe(1);

  await travel(page, 'observatory');
  await expect.poll(async () => (await music(page)).key).toBe('observatory-dark');
});

test('the decision brings in its ending', async ({ page }) => {
  await seed(page, { ...SAVE, step: 'return', power: { fuseInstalled: true, cableInstalled: true, switchClosed: true }, relaySolved: true, recordingDecoded: true, decision: 'isolate' });
  await expect.poll(async () => (await music(page)).key).toBe('ending-isolate');
});

test('pausing ducks the music without stopping it; resuming restores it', async ({ page }) => {
  await seed(page, SAVE);
  await expect.poll(async () => (await music(page)).key).toBe('ranch');
  await page.getByTestId('hud-pause-btn').click();
  await expect.poll(async () => (await music(page)).ducked).toBe(true);
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  expect(d?.audio.ambientLoop).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await music(page)).ducked).toBe(false);
});

test('the radio panel silences the music while it is open', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-radio').click();
  await page.getByTestId('dialogue-action-btn').click();
  await expect(page.getByTestId('radio-panel')).toBeVisible();
  await expect.poll(async () => (await music(page)).silenced).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('radio-panel')).toBeHidden();
  await expect.poll(async () => (await music(page)).silenced).toBe(false);
});
