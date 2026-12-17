import { expect, test } from '@playwright/test';
import path from 'node:path';
import { clickAndArrive, diag, settleCamera, startNewGame, waitForSceneReady } from './helpers.ts';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots');

test('V2/V3 Ranch: R2/R3 character art, 3-mode camera (Exploration/Inspection/Overview fit), and persistent labels', async ({
  page,
}) => {
  await startNewGame(page);
  await waitForSceneReady(page);

  // Default ranch framing is 1.5x Exploration with approved R2 Cowgirl & R3 Scout art loaded
  const initial = await diag(page);
  expect(initial.camera.zoom).toBeCloseTo(1.5, 2);
  expect(initial.cameraMode).toBe('exploration');
  expect(initial.playerTexture).toMatch(/^art\.cowgirl-/);
  expect(initial.dogTexture).toMatch(/^art\.scout-/);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11-ranch-v3-closeup.png') });

  // Walk into proximity of the Ranch Radio Console (outside pointer-select radius 36 so it does not auto-open)
  await clickAndArrive(page, 536, 344, { x: 536, y: 344 });
  await expect(page.getByTestId('hud-interact-prompt')).toContainText('Use Radio Console');
  const nearRadio = await diag(page);
  expect(nearRadio.cameraMode).toBe('inspection');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09-ranch-v2-proximity.png') });

  // Toggle full-ranch overview via V key: dynamic fitZoom keeps all 1280x960 landmarks unclipped in viewport
  await page.keyboard.press('KeyV');
  await settleCamera(page);
  const overview = await diag(page);
  expect(overview.cameraMode).toBe('overview');
  expect(overview.camera.zoom).toBeLessThan(1.0);
  expect(overview.camera.zoom).toBeGreaterThan(0.5);
  const left = overview.camera.worldViewX ?? 0;
  const top = overview.camera.worldViewY ?? 0;
  const right = left + (overview.camera.worldViewWidth ?? 0);
  const bottom = top + (overview.camera.worldViewHeight ?? 0);
  // Every landmark (Mast x=232, Wayfarer x=1214, Cabin y=85, South Gate y=922) fits strictly inside viewport
  expect(left).toBeLessThanOrEqual(0);
  expect(right).toBeGreaterThanOrEqual(1280);
  expect(top).toBeLessThanOrEqual(0);
  expect(bottom).toBeGreaterThanOrEqual(960);

  await expect(page.getByTestId('hud-camera-view-btn')).toHaveText('Close-up [V]');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-ranch-v2-overview.png') });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10-ranch-v3-overview.png') });

  // Toggle back to 1.5x Exploration via HUD button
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
