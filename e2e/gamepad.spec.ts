import { expect, test, type Page } from '@playwright/test';
import { diag, startNewGame, waitForSceneReady } from './helpers';

/** GUG-066: a simulated standard-mapping controller drives the real game. */

declare global {
  interface Window {
    __pad: { buttons: boolean[]; axes: number[] };
  }
}

async function installPad(page: Page) {
  await page.addInitScript(() => {
    window.__pad = { buttons: Array.from({ length: 17 }, () => false), axes: [0, 0, 0, 0] };
    const make = () => ({
      id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: performance.now(),
      buttons: window.__pad.buttons.map((p) => ({ pressed: p, touched: p, value: p ? 1 : 0 })),
      axes: window.__pad.axes.slice(),
    });
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [make(), null, null, null] });
  });
}

async function connect(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
}

/**
 * Waits for the page to draw two frames. The game polls the controller once per animation frame,
 * so two frames guarantee at least one poll. CI WebKit draws only a few frames a second: a press
 * timed by the wall clock could start and end between two polls and never be seen.
 */
async function frames(page: Page) {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

/** Holds a button until the game has polled it, then releases it until the release is polled. */
async function press(page: Page, button: number) {
  await page.evaluate((b) => (window.__pad.buttons[b] = true), button);
  await frames(page);
  await page.evaluate((b) => (window.__pad.buttons[b] = false), button);
  await frames(page);
}

test('a controller walks, opens and closes panels, navigates menus, and prompts follow it', async ({ page }) => {
  await installPad(page);
  await startNewGame(page);
  await waitForSceneReady(page);
  await connect(page);

  // The left stick walks.
  const start = (await diag(page)).player;
  await page.evaluate(() => (window.__pad.axes[0] = 1));
  await expect.poll(async () => (await diag(page)).player.x, { timeout: 5000 }).toBeGreaterThan(start.x + 10);
  await page.evaluate(() => (window.__pad.axes[0] = 0));

  // Prompts switch to controller buttons.
  await expect(page.getByTestId('hud-inventory-btn')).toContainText('[Y]');
  await expect(page.getByTestId('hud-pause-btn')).toContainText('[Menu]');

  // Y opens the satchel and B closes it.
  await press(page, 3);
  await expect(page.getByTestId('inventory-panel')).toBeVisible();
  await press(page, 1);
  await expect(page.getByTestId('inventory-panel')).toBeHidden();

  // Menu opens Pause; the D-pad moves focus; the controller table is listed; B closes.
  await press(page, 9);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('controller-defaults')).toContainText('Left stick or D-pad');
  const before = await page.evaluate(() => document.activeElement?.outerHTML);
  await press(page, 13);
  expect(await page.evaluate(() => document.activeElement?.outerHTML)).not.toBe(before);
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
  await press(page, 1);
  await expect(dialog).toBeHidden();

  // A real key press returns the prompts to the keyboard.
  await page.keyboard.press('Shift');
  await expect(page.getByTestId('hud-inventory-btn')).toContainText('[I]');
});
