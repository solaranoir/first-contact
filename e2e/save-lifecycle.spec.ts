import { expect, test, type Page } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/**
 * GUG-012: a tab that is hidden or closed saves the player's position at once, and two tabs on the
 * same save never silently overwrite each other. Pages in one context share localStorage and
 * receive real `storage` events from each other.
 */

const savedPosition = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('gug.save.v1') ?? '{}') as { state?: { position?: unknown } }).state?.position);

async function walkRight(page: Page, ms = 450) {
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(ms);
  await page.keyboard.up('KeyD');
}

test('closing the tab saves the latest position immediately', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  const before = await savedPosition(page);
  await walkRight(page);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect.poll(() => savedPosition(page)).not.toEqual(before);
  const live = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.().player);
  const saved = (await savedPosition(page)) as { x: number; y: number };
  expect(Math.abs(saved.x - (live?.x ?? 0))).toBeLessThan(4);
});

test('a second tab is stopped from overwriting newer progress and offered a choice', async ({ page, context }) => {
  await startNewGame(page);
  await waitForSceneReady(page);

  const other = await context.newPage();
  await other.goto('/');
  await other.getByTestId('continue-game-btn').click();
  await waitForSceneReady(other);

  // The first tab moves on and saves (opening Pause checkpoints the position).
  await walkRight(page);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-settings-panel')).toBeVisible();
  const newer = await savedPosition(page);

  // The second tab hears about it, pauses autosave and asks.
  await expect(other.getByTestId('save-conflict-panel')).toBeVisible();
  expect(await savedPosition(other)).toEqual(newer);

  // Decide later, then save from Pause: still refused.
  await other.getByRole('button', { name: 'Decide later' }).click();
  await other.keyboard.press('Escape');
  await expect(other.getByTestId('autosave-paused-note')).toBeVisible();
  await other.getByTestId('manual-save-btn').click();
  expect(await savedPosition(other)).toEqual(newer);

  // Keep this tab's progress: it writes, and now the first tab is the stale one.
  await other.getByRole('button', { name: 'Choose Which Progress to Keep' }).click();
  await other.getByTestId('save-conflict-keep').click();
  await expect(other.getByTestId('save-conflict-panel')).toBeHidden();
  const kept = await savedPosition(other);
  expect(kept).not.toEqual(newer);
  await expect(page.getByTestId('save-conflict-panel')).toBeVisible();

  // The first tab loads the newer save and lands where the second tab is.
  await page.getByTestId('save-conflict-load').click();
  await expect(page.getByTestId('save-conflict-panel')).toBeHidden();
  await waitForSceneReady(page);
  await expect.poll(async () => (await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.().player))).toEqual(kept);
  expect(await savedPosition(page)).toEqual(kept);
});
