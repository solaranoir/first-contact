import { expect, test, type Page } from '@playwright/test';
import { clickAndArrive, clickWorld, diag, settleCamera, startNewGame, waitForSceneReady } from './helpers.ts';

/** Walks down-east to bring the pad into view, then walks to the boarding ramp and boards with E. */
async function boardTheWayfarer(page: Page) {
  await clickAndArrive(page, 820, 440, { x: 820, y: 440 });
  await clickAndArrive(page, 1002, 628, { x: 1002, y: 628 });
  // The ramp is a few steps east of the navigation approach: walk there with the keyboard and board with E.
  // Arriving at the approach opens the navigation panel; close it, then step east to the ramp.
  if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.down('KeyD');
  const prompt = page.getByText('Board the Wayfarer');
  for (let i = 0; i < 200 && !(await prompt.isVisible()); i++) await page.waitForTimeout(30);
  await page.keyboard.up('KeyD');
  await expect(prompt).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('hud-location')).toHaveText('The Wayfarer');
  await waitForSceneReady(page);
}

/** GUG-044: the boarding ramp on the ranch pad leads into the Wayfarer's cabin, and the hatch leads back. */
test('boarding the Wayfarer opens its cabin, and the hatch returns to the ranch', async ({ page }) => {
  await startNewGame(page, { reducedMotion: false });
  await waitForSceneReady(page);

  await boardTheWayfarer(page);
  await settleCamera(page);
  const inside = await diag(page);
  // She arrives just inside the hatch, in the cabin.
  expect(inside.player.x).toBeGreaterThan(48);
  expect(inside.player.x).toBeLessThan(336);
  expect(inside.player.y).toBeLessThan(240);
  await page.screenshot({ path: test.info().outputPath('wayfarer-cabin.png') });

  // Walk up to the bunk's side and look at it: a notice, not a panel, and nothing in the story changes.
  await clickAndArrive(page, 144, 198);
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('hud-banner')).toContainText(/bunk/i);

  // Step off through the hatch at the stern.
  await clickWorld(page, 192, 214);
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');
});

test('the helm opens the same navigation as the landing pad', async ({ page }) => {
  await startNewGame(page, { reducedMotion: false });
  await waitForSceneReady(page);
  await boardTheWayfarer(page);
  // Clicking the console itself walks to the helm's approach and uses it.
  await clickWorld(page, 192, 112);
  await expect(page.getByRole('dialog')).toBeVisible();
});
