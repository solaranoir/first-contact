import { expect, test, type Page } from '@playwright/test';
import { diag, settleCamera, startNewGame, waitForSceneReady } from './helpers.ts';

/** GUG-068: bounded camera zoom by keys and Pause, never showing beyond the map. */

const RANCH = { width: 1280, height: 960 };
const OBSERVATORY = { width: 960, height: 768 };

async function expectInsideMap(page: Page, bounds: { width: number; height: number }) {
  const c = (await diag(page)).camera;
  expect(c.worldViewX!).toBeGreaterThanOrEqual(-0.5);
  expect(c.worldViewY!).toBeGreaterThanOrEqual(-0.5);
  expect(c.worldViewX! + c.worldViewWidth!).toBeLessThanOrEqual(bounds.width + 0.5);
  expect(c.worldViewY! + c.worldViewHeight!).toBeLessThanOrEqual(bounds.height + 0.5);
}

test('- and + step the zoom with a notice, Pause shows the choice, and the view stays inside the ranch', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  expect((await diag(page)).camera.zoom).toBeCloseTo(1.5, 2);

  await page.keyboard.press('=');
  await expect(page.getByTestId('hud-banner')).toContainText('Zoom: Closer (115%)');
  await settleCamera(page);
  expect((await diag(page)).camera.zoom).toBeCloseTo(1.725, 2);
  await expectInsideMap(page, RANCH);

  // Zooming out is held where the window would show beyond the map: 1280 / 1280 wide.
  for (let i = 0; i < 6; i++) await page.keyboard.press('-');
  await expect(page.getByTestId('hud-banner')).toContainText('Zoom is already wider (80%)');
  await settleCamera(page);
  const canvasW = await page.evaluate(() => document.querySelector('canvas')!.width);
  expect((await diag(page)).camera.zoom).toBeCloseTo(Math.max(1.2, canvasW / RANCH.width), 2);
  await expectInsideMap(page, RANCH);

  await page.getByTestId('hud-pause-btn').click();
  await expect(page.getByTestId('setting-camera-zoom')).toHaveValue('0.8');
  await page.getByTestId('setting-camera-zoom').selectOption('1');
  await page.keyboard.press('Escape');
  await settleCamera(page);
  expect((await diag(page)).camera.zoom).toBeCloseTo(1.5, 2);

  // Kept after a reload.
  await page.keyboard.press('=');
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
  expect((await diag(page)).camera.zoom).toBeCloseTo(1.725, 2);
});

test('the observatory keeps its designed framing when zooming out, and zooms in on request', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem(
      'gug.save.v1',
      JSON.stringify({
        version: 1,
        savedAt: '2026-12-24T00:00:00.000Z',
        state: {
          schemaVersion: 1,
          playerName: 'Juno',
          dogName: 'Scout',
          appearance: { outfit: 'rust', hatBadge: 'star' },
          location: 'observatory',
          position: { x: 480, y: 640 },
          step: 'power',
          inventory: { 'repair-kit': 1, 'spare-fuse': 1, 'insulated-cable': 1 },
          collectedSources: ['ranch-locker-kit', 'ranch-locker-fuse', 'canyon-cable'],
          surveyPosts: ['survey-post-a', 'survey-post-b', 'survey-post-c'],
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
        },
      }),
    );
  });
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
  expect((await diag(page)).location).toBe('observatory');
  await settleCamera(page);
  const designed = (await diag(page)).camera;
  expect(designed.zoom).toBeCloseTo(1, 2);
  // Zooming out never shows more than the designed framing.
  for (let i = 0; i < 3; i++) await page.keyboard.press('-');
  await settleCamera(page);
  expect((await diag(page)).camera.zoom).toBeCloseTo(1, 2);
  expect((await diag(page)).camera.worldViewWidth!).toBeLessThanOrEqual(designed.worldViewWidth! + 0.5);
  // Zooming in fills the window, and the view stays inside the room.
  for (let i = 0; i < 6; i++) await page.keyboard.press('=');
  await settleCamera(page);
  expect((await diag(page)).camera.zoom).toBeCloseTo(1.5, 2);
  await expectInsideMap(page, OBSERVATORY);
});
