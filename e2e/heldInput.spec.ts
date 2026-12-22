import { expect, test, type Page } from '@playwright/test';
import { diag, settleCamera, startNewGame, waitForSceneReady } from './helpers';

/**
 * GUG-013: held input is dropped on pause, resume, blur, a hidden page and scene changes, so
 * nothing moves the player afterwards without a fresh press.
 */

const STILL_MS = 600;

async function expectStill(page: Page) {
  const before = (await diag(page)).player;
  const startFrame = (await diag(page)).frame;
  await page.waitForTimeout(STILL_MS);
  // Wait for enough rendered frames that movement would have shown (slow CI WebKit).
  await expect.poll(async () => (await diag(page)).frame - startFrame, { timeout: 15_000 }).toBeGreaterThan(10);
  const after = (await diag(page)).player;
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(0.5);
}

async function expectMoving(page: Page) {
  const before = (await diag(page)).player;
  await expect
    .poll(async () => {
      const p = (await diag(page)).player;
      return Math.hypot(p.x - before.x, p.y - before.y);
    }, { timeout: 15_000 })
    .toBeGreaterThan(4);
}

async function dpadCentre(page: Page, label: string) {
  const box = await page.getByTestId('touch-dpad').getByRole('button', { name: label }).boundingBox();
  if (!box) throw new Error(`${label} not visible`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function pause(page: Page) {
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
}

async function resume(page: Page) {
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test.describe('held input reset (GUG-013)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await startNewGame(page, { touchControls: 'always' });
    await waitForSceneReady(page);
  });

  test('a d-pad press held through a pause does not move the player on resume', async ({ page }) => {
    const right = await dpadCentre(page, 'Move Right');
    await page.mouse.move(right.x, right.y);
    await page.mouse.down();
    await expectMoving(page);
    // Pause with the finger still down; its pointer-up never reaches the d-pad.
    await pause(page);
    await resume(page);
    await expectStill(page);
    await page.mouse.up();
  });

  test('a d-pad press made while paused is ignored on resume', async ({ page }) => {
    await pause(page);
    await page.getByTestId('touch-dpad').getByRole('button', { name: 'Move Right' }).dispatchEvent('pointerdown');
    await resume(page);
    await expectStill(page);
  });

  test('a key held through a pause needs a fresh press: auto-repeat does not restart movement', async ({ page }) => {
    await page.keyboard.down('ArrowRight');
    await expectMoving(page);
    await pause(page);
    await resume(page);
    // The OS keeps sending auto-repeat key-downs for the key still held.
    const repeat = setInterval(() => {
      void page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', repeat: true }))).catch(() => {});
    }, 50);
    try {
      await expectStill(page);
    } finally {
      clearInterval(repeat);
    }
    await page.keyboard.up('ArrowRight');
    // A fresh press moves again.
    await page.keyboard.down('ArrowRight');
    await expectMoving(page);
    await page.keyboard.up('ArrowRight');
  });

  test('held input is dropped when the window loses focus', async ({ page }) => {
    const right = await dpadCentre(page, 'Move Right');
    await page.mouse.move(right.x, right.y);
    await page.mouse.down();
    await page.keyboard.down('ArrowDown');
    await expectMoving(page);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expectStill(page);
    await page.keyboard.up('ArrowDown');
    await page.mouse.up();
  });
});

test('a d-pad press held while leaving by the Wayfarer does not carry into the next map (GUG-013)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const state = {
    schemaVersion: 1, playerName: 'Juno', dogName: 'Scout', appearance: { outfit: 'rust', hatBadge: 'star' },
    location: 'observatory', position: { x: 480, y: 648 }, step: 'power', inventory: {},
    collectedSources: ['ranch-locker-kit', 'ranch-locker-fuse'], surveyPosts: ['north-ridge', 'ridge-west', 'basin-south'],
    radioIdentified: true, cableFound: true, power: { fuseInstalled: false, cableInstalled: false, switchClosed: false },
    relaySolved: false, recordingDecoded: false, decision: null, upgradeInstalled: false, pennant: 'rust', badges: [],
    discoveries: ['ranch-radio-log', 'signal-7113'],
  };
  await page.goto('/');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('gug.settings.v1', JSON.stringify({ touchControls: 'always' }));
    localStorage.setItem('gug.save.v1', JSON.stringify({ version: 1, savedAt: '2026-12-22T00:00:00.000Z', state: s }));
  }, state);
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Observatory');
  await waitForSceneReady(page);
  await page.getByTestId('hud-banner').getByRole('button').click().catch(() => {});

  // Hold Down against the airlock wall, so the player stays at the exit, then use the exit and
  // fly on. The finger stays down throughout: its pointer-up never reaches the d-pad.
  const down = await dpadCentre(page, 'Move Down');
  await page.mouse.move(down.x, down.y);
  await page.mouse.down();
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE');
  // Keyboard activation: a click would move the mouse off the d-pad and release it legitimately.
  await page.getByRole('button', { name: /Fly to Redshift/ }).press('Enter');
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Badlands');
  await waitForSceneReady(page);
  await settleCamera(page);
  await expectStill(page);
  await page.mouse.up();
});
