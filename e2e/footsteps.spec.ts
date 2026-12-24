import { expect, test, type Page } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/** GUG-071: walking makes footsteps for the player and Scout; standing still and Mute make none. */

async function steps(page: Page) {
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  if (!d) throw new Error('diagnostics unavailable');
  return d.audio.footsteps;
}

test('footsteps follow walking, for the player and Scout, and stop with Mute', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  await expect.poll(async () => (await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.()))?.audio.unlocked).toBe(true);

  const still = await steps(page);
  await page.waitForTimeout(600);
  expect(await steps(page)).toEqual(still);

  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyD');
  const walked = await steps(page);
  expect(walked.player).toBeGreaterThan(still.player + 1);
  await expect.poll(async () => (await steps(page)).scout).toBeGreaterThan(still.scout);

  // Muted: no footsteps are made at all.
  await page.getByTestId('hud-pause-btn').click();
  await page.getByTestId('setting-mute').check();
  await page.keyboard.press('Escape');
  const muted = await steps(page);
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(1000);
  await page.keyboard.up('KeyA');
  expect((await steps(page)).player).toBe(muted.player);
});
