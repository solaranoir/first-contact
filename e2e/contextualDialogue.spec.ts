import { expect, test } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/** GUG-063: dialogue with portraits and bubbles, its focus, and the session's conversation history. */
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startNewGame(page);
  await waitForSceneReady(page);
});

test('the arrival log shows the cowgirl speaking and Scout listening, with focus on the action', async ({ page }) => {
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-radio').click();
  const dialog = page.getByTestId('dialogue-ranch-radio-arrival');
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('dialogue-action-btn')).toBeFocused();

  const thread = page.getByTestId('dialogue-thread');
  await expect(thread.locator('[data-kind="speech"]')).toHaveCount(2);
  await expect(thread.locator('.dialogue-bubble').first()).toContainText('Forty-three years out of service.');
  // The portraits load and draw.
  for (const id of ['portrait-cowgirl-thinking', 'portrait-scout-alert']) {
    const img = thread.getByTestId(id);
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(dialog).toHaveAttribute('aria-describedby', (await thread.getAttribute('id'))!);
});

test('earlier conversations can be reread from the next one', async ({ page }) => {
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-greenhouse').click();
  await expect(page.getByTestId('dialogue-ranch-greenhouse')).toBeVisible();
  await expect(page.getByTestId('dialogue-history-toggle')).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-radio').click();
  const toggle = page.getByTestId('dialogue-history-toggle');
  await expect(toggle).toHaveText('Show earlier conversations (1)');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const history = page.getByTestId('dialogue-history');
  await expect(history.getByRole('region', { name: /Sun-Dome Greenhouse/ })).toBeVisible();
  await expect(history).toContainText('Prickly pear cuttings');
});
