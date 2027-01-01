import { expect, test } from '@playwright/test';
import { autoDismissStoryPanels, startNewGame } from './helpers';

/** GUG-061: the satchel shows what's carried and is fully keyboard-navigable. */
test('pockets, quantities and descriptions, by keyboard', async ({ page }) => {
  await autoDismissStoryPanels(page);
  await startNewGame(page);
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-radio').click();
  await page.getByTestId('dialogue-action-btn').click();
  await page.getByTestId('radio-numeric-input').fill('7113000');
  await page.getByTestId('radio-tune-btn').click();
  await page.getByTestId('radio-identify-btn').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('radio-panel')).toBeHidden();
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-locker').click();
  await page.getByTestId('collect-ranch-locker-kit').click();
  await page.getByTestId('collect-ranch-locker-fuse').click();
  await page.keyboard.press('Escape');

  await page.keyboard.press('KeyI');
  const satchel = page.getByRole('listbox', { name: 'Satchel pockets' });
  await expect(satchel).toBeVisible();
  await expect(page.getByTestId('satchel-count')).toHaveText('2 items carried');
  await expect(page.getByRole('option')).toHaveCount(2);

  // Tab reaches the satchel as one stop, on the chosen pocket.
  const kit = page.getByRole('option', { name: 'Frontier Repair Kit, quantity 1' });
  const fuse = page.getByRole('option', { name: '30A Meridian Cartridge Fuse, quantity 1' });
  for (let i = 0; i < 6 && !(await kit.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(kit).toBeFocused();
  await expect(page.getByTestId('satchel-detail')).toContainText('Canvas roll holding insulated drivers');

  await page.keyboard.press('ArrowRight');
  await expect(fuse).toBeFocused();
  await expect(fuse).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('satchel-detail-use')).toContainText('Used up when fitted');
  // Both pockets share a row, so Down has nowhere to go.
  await page.keyboard.press('ArrowDown');
  await expect(fuse).toBeFocused();
  await page.keyboard.press('Home');
  await expect(kit).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('inventory-panel')).toBeHidden();
});
