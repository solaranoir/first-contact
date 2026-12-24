import { expect, test, type Page } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/**
 * GUG-071: walking lands footsteps for the player and Scout; standing still lands none; Mute
 * silences them. Whether they *sound* depends on the browser actually running audio (CI machines
 * without an audio device never start the context), so that part is checked only when it runs.
 */

async function audio(page: Page) {
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  if (!d) throw new Error('diagnostics unavailable');
  return d.audio;
}

async function walk(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

test('footsteps follow walking, for the player and Scout, and Mute silences them', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  await expect.poll(async () => (await audio(page)).unlocked).toBe(true);

  const still = await audio(page);
  await page.waitForTimeout(600);
  expect((await audio(page)).footsteps).toEqual(still.footsteps);

  await walk(page, 'KeyD', 1200);
  const walked = await audio(page);
  expect(walked.footsteps.player).toBeGreaterThan(still.footsteps.player + 1);
  await expect.poll(async () => (await audio(page)).footsteps.scout).toBeGreaterThan(still.footsteps.scout);
  const running = walked.context === 'running';
  if (running) expect(walked.footstepsPlayed.player).toBeGreaterThan(still.footstepsPlayed.player);

  // Muted: feet still land, but nothing sounds.
  await page.getByTestId('hud-pause-btn').click();
  await page.getByTestId('setting-mute').check();
  await page.keyboard.press('Escape');
  const muted = await audio(page);
  await walk(page, 'KeyA', 1000);
  const after = await audio(page);
  expect(after.footsteps.player).toBeGreaterThan(muted.footsteps.player);
  expect(after.footstepsPlayed.player).toBe(muted.footstepsPlayed.player);
});
