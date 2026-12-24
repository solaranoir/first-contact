import { expect, test } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/** GUG-073: the Companion Volume setting is shown with its value, saved, and kept after a reload. Its routing to the audio engine is unit-tested (scoutSounds.test.ts). */

test('Companion Volume is shown, saved and kept after a reload', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  await page.getByTestId('hud-pause-btn').click();
  const slider = page.getByTestId('setting-companion-volume');
  await expect(slider).toBeVisible();
  await slider.fill('0.3');
  await expect(page.getByText(/Companion \(.+\) Volume \(30%\)/)).toBeVisible();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gug.settings.v1') ?? '{}').companionVolume);
  expect(stored).toBe(0.3);

  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
  await page.getByTestId('hud-pause-btn').click();
  await expect(page.getByTestId('setting-companion-volume')).toHaveValue('0.3');
});
