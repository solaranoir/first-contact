import { expect, test } from '@playwright/test';
import { diag, waitForSceneReady } from './helpers.ts';

/** GUG-040: the title screen's jacket choice reaches the sprite, she turns with input, and the Pack shows her look. */
test('the chosen jacket and hat badge carry into the cowgirl sprite and the ranger card', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByTestId('new-game-btn').click();
  await page.locator('#outfit-select').selectOption('sage');
  await page.locator('#hat-badge-select').selectOption('crescent');
  await page.getByTestId('begin-expedition-btn').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');
  await waitForSceneReady(page);

  expect((await diag(page)).playerTexture).toBe('art.cowgirl-sage-south');

  // A short press to the right turns her east.
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await diag(page)).playerTexture).toBe('art.cowgirl-sage-east');
  await page.keyboard.up('KeyD');

  await page.getByTestId('hud-inventory-btn').click();
  const card = page.getByTestId('ranger-card');
  await expect(card).toContainText('Desert Moon');
  await expect(card).toContainText('Desert Sage');
});
