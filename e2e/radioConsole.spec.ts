import { expect, test } from '@playwright/test';
import { startNewGame } from './helpers';

/** GUG-059: the receiver is playable by keyboard alone and by dragging its knobs. */
test.beforeEach(async ({ page }) => {
  await startNewGame(page);
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-radio').click();
  await page.getByTestId('dialogue-action-btn').click();
  await expect(page.getByTestId('radio-faceplate')).toBeVisible();
});

test('the fine-tuning knob finds and locks the beacon by keyboard alone', async ({ page }) => {
  const knob = page.getByRole('slider', { name: 'Fine Tuning' });
  await knob.focus();
  await expect(knob).toBeFocused();
  await knob.press('PageUp'); // 7.1080 → 7.1090
  for (let i = 0; i < 4; i++) await knob.press('PageUp');
  await expect(page.getByTestId('radio-freq-display')).toHaveText('7.1130 MHz');
  await expect(page.getByTestId('radio-lock-status')).toHaveText('● LOCK READY');
  await page.keyboard.press('Tab'); // focus moves on normally
  await expect(knob).not.toBeFocused();
});

test('dragging the gain knob turns it, and the readout follows', async ({ page }) => {
  const knob = page.getByTestId('radio-gain-knob');
  await knob.scrollIntoViewIfNeeded(); // the panel scrolls on short screens
  const box = (await knob.boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByTestId('radio-gain-display')).toHaveText('5 of 5');
  await expect(knob).toHaveAttribute('aria-valuetext', 'Gain 5 of 5');
});
