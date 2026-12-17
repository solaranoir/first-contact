import { expect, test } from '@playwright/test';
import path from 'node:path';
import { clickAndArrive, diag, settleCamera, startNewGame, waitForSceneReady } from './helpers.ts';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots');

test('V2 Ranch: 1.5x default framing, Overview toggle, proximity prompt, and persistent labels setting', async ({
  page,
}) => {
  await startNewGame(page);
  await waitForSceneReady(page);

  // Default ranch camera framing is 1.5x close-up
  const initial = await diag(page);
  expect(initial.camera.zoom).toBeCloseTo(1.5, 2);

  // Walk into proximity of the Ranch Radio Console (outside pointer-select radius 36 so it does not auto-open)
  await clickAndArrive(page, 536, 344, { x: 536, y: 344 });
  await expect(page.getByTestId('hud-interact-prompt')).toContainText('Use Radio Console');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09-ranch-v2-proximity.png') });

  // Toggle full-ranch overview (1.0x) via V key and capture full-composition screenshot
  await page.keyboard.press('KeyV');
  await settleCamera(page);
  const overview = await diag(page);
  expect(overview.camera.zoom).toBeCloseTo(1.0, 2);
  await expect(page.getByTestId('hud-camera-view-btn')).toHaveText('Close-up [V]');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-ranch-v2-overview.png') });

  // Toggle back to 1.5x close-up via HUD button
  await page.getByTestId('hud-camera-view-btn').click();
  await settleCamera(page);
  expect((await diag(page)).camera.zoom).toBeCloseTo(1.5, 2);

  // Persistent landmark labels accessibility preference persists across reload
  await page.getByTestId('hud-pause-btn').click();
  await page.getByTestId('setting-persistent-labels').check();
  await page.keyboard.press('Escape');

  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await page.getByTestId('hud-pause-btn').click();
  await expect(page.getByTestId('setting-persistent-labels')).toBeChecked();
});
