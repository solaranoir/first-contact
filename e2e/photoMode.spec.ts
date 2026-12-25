import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/** GUG-067: photo mode hides the HUD, frames and saves a picture, and changes nothing in the save. */

test('photo mode hides the HUD, captures a postcard PNG, and leaves the save untouched', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  // Let the first autosave land, then remember the save exactly.
  await page.getByTestId('hud-pause-btn').click();
  await page.getByTestId('manual-save-btn').click();
  const before = await page.evaluate(() => localStorage.getItem('gug.save.v1'));
  expect(before).not.toBeNull();

  await page.getByTestId('open-photo-mode-btn').click();
  await expect(page.getByTestId('photo-mode')).toBeVisible();
  await expect(page.getByTestId('pause-settings-panel')).toHaveCount(0);
  // HUD and the world's interaction markers hidden by default; the toggle brings both back.
  const markersHidden = () => page.evaluate(() => window.__GUG_DIAGNOSTICS__?.()?.markersHidden);
  await expect(page.getByTestId('hud-location')).toHaveCount(0);
  await expect.poll(markersHidden).toBe(true);
  await page.getByTestId('photo-hide-hud').uncheck();
  await expect(page.getByTestId('hud-location')).toBeVisible();
  await expect.poll(markersHidden).toBe(false);
  await page.getByTestId('photo-hide-hud').check();
  await expect(page.getByTestId('hud-location')).toHaveCount(0);
  await expect.poll(markersHidden).toBe(true);

  await page.getByTestId('photo-guides-select').selectOption('thirds');
  await page.getByTestId('photo-style-select').selectOption('postcard');
  await page.getByTestId('photo-caption').fill('Howdy from the porch');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('photo-capture-btn').click()]);
  expect(download.suggestedFilename()).toBe('giddy-up-galaxy-standing-wave-ranch-01.png');
  const file = readFileSync((await download.path())!);
  // A real PNG, larger than the game canvas because of the postcard border.
  expect(file.subarray(1, 4).toString('latin1')).toBe('PNG');
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  const canvas = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    return { w: c?.width ?? 0, h: c?.height ?? 0 };
  });
  expect(width).toBeGreaterThan(canvas.w);
  expect(height).toBeGreaterThan(canvas.h);
  await expect(page.getByTestId('photo-status')).toContainText('Saved giddy-up-galaxy-standing-wave-ranch-01.png');

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('photo-mode')).toHaveCount(0);
  await expect(page.getByTestId('hud-location')).toBeVisible();
  await expect.poll(markersHidden).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('gug.save.v1'))).toBe(before);
});
