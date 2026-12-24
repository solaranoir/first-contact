import { expect, test, type Page } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/** GUG-072: the receiver's speaker follows the dial and gain, and the panel says what it plays. */

async function receiver(page: Page) {
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  if (!d) throw new Error('diagnostics unavailable');
  return d.audio.receiver;
}

test('tuning changes what the speaker plays, and closing the receiver silences it', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-radio').click();
  await page.getByTestId('dialogue-action-btn').click();
  await expect(page.getByTestId('radio-panel')).toBeVisible();

  // Off any carrier: static only.
  await expect.poll(async () => (await receiver(page)).open).toBe(true);
  expect(await receiver(page)).toMatchObject({ sounding: true, mix: { pattern: null } });
  await expect(page.getByTestId('radio-speaker')).toContainText('no tone');

  // On the beacon: the three-pulse tone over light static.
  await page.getByTestId('radio-numeric-input').fill('7113000');
  await page.getByTestId('radio-tune-btn').click();
  await expect.poll(async () => (await receiver(page)).mix?.pattern).toBe('three-pulse');
  await expect(page.getByTestId('radio-speaker')).toContainText('tone pulsing in threes');

  // Full gain overloads the front end.
  await page.getByTestId('radio-gain-up').click();
  await page.getByTestId('radio-gain-up').click();
  await expect.poll(async () => (await receiver(page)).mix?.overload).toBe(true);
  await expect(page.getByTestId('radio-speaker')).toContainText('overloaded');

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('radio-panel')).toBeHidden();
  expect(await receiver(page)).toEqual({ open: false, sounding: false, mix: null });
});
