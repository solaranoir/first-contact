import { expect, test, type Page } from '@playwright/test';

/**
 * GUG-002: a save whose position is inside a collider or outside the map is restored to a
 * safe spawn, the player is told, progress is kept, and the corrected save is persisted.
 */

const BASE_STATE = {
  schemaVersion: 1,
  playerName: 'Clara',
  dogName: 'Scout',
  location: 'ranch',
  step: 'prepare',
  inventory: {},
  collectedSources: [],
  surveyPosts: [],
  radioIdentified: true,
  cableFound: false,
  power: { fuseInstalled: false, cableInstalled: false, switchClosed: false },
  relaySolved: false,
  recordingDecoded: false,
  decision: null,
  upgradeInstalled: false,
  badges: [],
  discoveries: [],
  pennant: 'sage',
};

async function seedAndContinue(page: Page, state: Record<string, unknown>) {
  await page.goto('/');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('gug.save.v1', JSON.stringify({ version: 1, savedAt: '2026-12-16T12:00:00.000Z', state: s }));
  }, { ...BASE_STATE, ...state });
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
}

async function player(page: Page) {
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  if (!d) throw new Error('diagnostics unavailable');
  return d.player;
}

test('a save inside the ranch cabin restores to the yard spawn with an explanation', async ({ page }) => {
  await seedAndContinue(page, { position: { x: 608, y: 200 } });
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');
  await expect(page.getByTestId('hud-banner')).toContainText("Your saved position at Standing Wave Ranch wasn't safe to stand on");
  await expect.poll(() => player(page)).toEqual({ x: 608, y: 544 });

  // Progress is kept and the player can move freely from the safe spawn.
  await expect(page.getByTestId('hud-objective')).toBeVisible();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyD');
  expect((await player(page)).x).toBeGreaterThan(608);

  // The corrected position was written back, so the next Continue does not repeat the notice.
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gug.save.v1') ?? '{}').state);
  expect(stored.step).toBe('prepare');
  expect(stored.position.y).toBe(544);
});

test('a save outside the canyon bounds restores to the canyon spawn', async ({ page }) => {
  await seedAndContinue(page, { location: 'canyon', step: 'survey', position: { x: -400, y: 5000 } });
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Badlands');
  await expect(page.getByTestId('hud-banner')).toContainText('arrival point');
  await expect.poll(() => player(page)).toEqual({ x: 192, y: 512 });
});

test('a valid saved position is restored exactly, with no notice', async ({ page }) => {
  await seedAndContinue(page, { position: { x: 640, y: 560 } });
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');
  await expect.poll(() => player(page)).toEqual({ x: 640, y: 560 });
  await expect(page.getByTestId('hud-banner')).toHaveCount(0);
});
