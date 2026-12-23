import { expect, test, type Page } from '@playwright/test';
import { diag, settleCamera, waitForSceneReady } from './helpers';

/** GUG-015: measured runtime texture memory and lazy territory loading. Budgets: docs/ASSET_BUDGETS.md. */
const RESIDENT_BUDGET = 64 * 2 ** 20;

const POWER_STEP_SAVE = {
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

async function travel(page: Page, to: keyof typeof NAMES) {
  await page.getByTestId('hud-map-btn').click();
  await page.getByTestId(`travel-${to}`).click();
  await expect(page.getByTestId('hud-location')).toHaveText(NAMES[to]);
  await waitForSceneReady(page);
}

async function resident(page: Page) {
  const m = (await diag(page)).textureMemory;
  if (!m) throw new Error('texture memory missing from diagnostics');
  return m;
}

test('territories load lazily, one at a time, and texture memory stays within budget', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const art: string[] = [];
  page.on('request', (r) => {
    const m = /\/(?:src\/)?assets\/(?:art\/)?(?:(ranch|canyon|observatory)\/)?([a-z0-9-]+?)(?:-[A-Za-z0-9_-]{8})?\.png/.exec(r.url());
    if (m) art.push(r.url());
  });
  await page.goto('/');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('gug.save.v1', JSON.stringify({ version: 1, savedAt: '2026-12-22T00:00:00.000Z', state: s }));
  }, POWER_STEP_SAVE);
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await expect(page.getByTestId('hud-location')).toHaveText(NAMES.ranch);
  await waitForSceneReady(page);

  // Starting at the ranch fetches no Badlands or observatory art.
  const atStart = art.length;
  expect(atStart).toBeGreaterThan(0);
  expect(art.filter((u) => /canyon|obs-/.test(u))).toEqual([]);
  const ranch = await resident(page);
  expect(ranch.bytes).toBeLessThanOrEqual(RESIDENT_BUDGET);

  // Entering the Badlands fetches its art then; the ranch's own art is released.
  await travel(page, 'canyon');
  expect(art.slice(atStart).some((u) => /canyon/.test(u))).toBe(true);
  const canyon = await resident(page);
  expect(canyon.largest.map((t) => t.key)).not.toContain('art.ranch-cabin');
  expect(canyon.bytes).toBeLessThanOrEqual(RESIDENT_BUDGET);

  // Overview adds the wide backdrop while shown, still within budget, and releases it after.
  await page.keyboard.press('KeyV');
  await settleCamera(page);
  const overview = await resident(page);
  expect(overview.bytes).toBeGreaterThan(canyon.bytes);
  expect(overview.bytes).toBeLessThanOrEqual(RESIDENT_BUDGET);
  await page.getByTestId('hud-camera-view-btn').click();
  await settleCamera(page);
  await expect.poll(async () => (await resident(page)).bytes).toBe(canyon.bytes);

  // A full tour and a return never accumulates territories.
  await travel(page, 'observatory');
  expect((await resident(page)).bytes).toBeLessThanOrEqual(RESIDENT_BUDGET);
  await travel(page, 'ranch');
  await expect.poll(async () => (await resident(page)).bytes).toBe(ranch.bytes);
  await travel(page, 'canyon');
  await expect.poll(async () => (await resident(page)).bytes).toBe(canyon.bytes);
});
