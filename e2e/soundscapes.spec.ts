import { expect, test, type Page } from '@playwright/test';
import { waitForSceneReady } from './helpers';

/** GUG-070: each territory plays its own soundscape, and the observatory changes with its power. */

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

async function ambience(page: Page) {
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  if (!d) throw new Error('diagnostics unavailable');
  return d.audio.ambience;
}

async function travel(page: Page, to: keyof typeof NAMES) {
  await page.getByTestId('hud-map-btn').click();
  await page.getByTestId(`travel-${to}`).click();
  await expect(page.getByTestId('hud-location')).toHaveText(NAMES[to]);
  await waitForSceneReady(page);
}

test('the soundscape follows the player from ranch to Badlands to observatory', async ({ page }) => {
  await seed(page, SAVE);
  await expect.poll(async () => (await ambience(page)).key).toBe('ranch');
  await expect.poll(async () => (await ambience(page)).beds).toBeGreaterThanOrEqual(1);
  expect((await ambience(page)).timers).toBe(3);

  await travel(page, 'canyon');
  await expect.poll(async () => (await ambience(page)).key).toBe('canyon');
  // The ranch bed fades out and is released: one bed, the Badlands' two spot timers.
  await expect.poll(async () => (await ambience(page)).beds, { timeout: 8000 }).toBe(1);
  expect((await ambience(page)).timers).toBe(2);

  await travel(page, 'observatory');
  await expect.poll(async () => (await ambience(page)).key).toBe('observatory-dark');
});

test('the powered observatory has its own soundscape', async ({ page }) => {
  await seed(page, {
    ...SAVE,
    location: 'observatory',
    position: { x: 10, y: 10 },
    step: 'relay',
    power: { fuseInstalled: true, cableInstalled: true, switchClosed: true },
  });
  await expect.poll(async () => (await ambience(page)).key).toBe('observatory-powered');
});
