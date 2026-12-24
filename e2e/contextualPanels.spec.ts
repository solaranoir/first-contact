import { expect, test, type Page } from '@playwright/test';
import { diag, startNewGame, waitForSceneReady } from './helpers';

/** GUG-064: ordinary panels sit beside the running world; tasks and decisions stay modal. */

async function distanceMoved(page: Page, key: string, ms: number): Promise<number> {
  const before = (await diag(page)).player;
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
  const after = (await diag(page)).player;
  return Math.hypot(after.x - before.x, after.y - before.y);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startNewGame(page);
  await waitForSceneReady(page);
});

test('the journal docks beside the world and the player can walk with it open', async ({ page }) => {
  await page.keyboard.press('KeyJ');
  const journal = page.getByTestId('journal-panel');
  await expect(journal).toBeVisible();
  await expect(journal).toHaveAttribute('data-presentation', 'contextual');
  await expect(journal).not.toHaveAttribute('aria-modal', 'true');
  await expect(page.locator('.modal-backdrop')).toHaveCount(0);

  // Focus starts in the journal; a plain button there doesn't use arrow keys, so they walk.
  await expect.poll(() => distanceMoved(page, 'ArrowDown', 700), { timeout: 15_000 }).toBeGreaterThan(4);
  await expect(journal).toBeVisible();

  // J again closes it; Esc then opens Pause, which is still a modal.
  await page.keyboard.press('KeyJ');
  await expect(journal).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: /pause|settings/i })).toHaveAttribute('aria-modal', 'true');
});

test('Esc closes a contextual panel before it opens Pause', async ({ page }) => {
  await page.keyboard.press('KeyI');
  await expect(page.getByTestId('inventory-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('inventory-panel')).toBeHidden();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('walking away from the locker closes it', async ({ page }) => {
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-locker').click();
  const locker = page.getByTestId('locker-panel');
  await expect(locker).toBeVisible();
  await expect(locker).toHaveAttribute('data-presentation', 'contextual');

  // Walk until out of the locker's reach; try other directions if a wall is in the way.
  for (const key of ['ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp']) {
    if (!(await locker.isVisible())) break;
    await distanceMoved(page, key, 1500);
  }
  await expect(locker).toBeHidden();
});

test('the radio console stays modal and holds the world still', async ({ page }) => {
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-radio').click();
  // The arrival note is contextual; its action opens the receiver, a modal.
  await expect(page.getByTestId('dialogue-ranch-radio-arrival')).toHaveAttribute('data-presentation', 'contextual');
  await page.getByTestId('dialogue-action-btn').click();
  const radio = page.getByTestId('radio-panel');
  await expect(radio).toHaveAttribute('aria-modal', 'true');
  await expect(page.locator('.modal-backdrop')).toHaveCount(1);
  await page.locator('body').focus();
  expect(await distanceMoved(page, 'ArrowDown', 700)).toBeLessThan(0.5);
});
