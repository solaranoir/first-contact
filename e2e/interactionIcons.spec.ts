import { expect, test } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/** GUG-051: the interact prompt and landmark directory name the action, with its icon. */
test('the interact prompt shows the action with its icon', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startNewGame(page);
  await waitForSceneReady(page);

  await page.getByTestId('hud-landmarks-btn').click();
  await expect(page.getByTestId('landmark-action-ranch-wayfarer')).toHaveText('Travel');
  await expect(page.getByTestId('landmark-action-ranch-workshop')).toHaveText('Repair');
  await page.getByTestId('landmark-go-ranch-locker').click();
  await page.keyboard.press('Escape');

  const action = page.getByTestId('hud-interact-action');
  await expect(action).toHaveText('Collect');
  await expect(action.getByTestId('interaction-icon-collect')).toBeVisible();
});
