import { expect, test } from '@playwright/test';

/** GUG-014: named expeditions in independent slots. */
test('two named expeditions live side by side: play, rename and delete each independently', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // First expedition, in slot 1 (the original save keys).
  await page.getByTestId('new-game-btn').click();
  await expect(page.getByTestId('setup-slot')).toHaveCount(0); // no slots in use yet: no slot talk
  await page.getByTestId('expedition-name-input').fill('Mesa Run');
  await page.getByTestId('begin-expedition-btn').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gug.save.v1') ?? '{}').name)).toBe('Mesa Run');

  // Second expedition goes to the first empty slot; slot 1 is untouched.
  await page.reload();
  await expect(page.getByTestId('slot-name-slot-1')).toHaveText('Slot 1 · Mesa Run');
  await page.getByTestId('new-game-btn').click();
  await expect(page.getByTestId('setup-slot')).toHaveText('New expedition in slot 2');
  await page.getByTestId('expedition-name-input').fill('Dust Devils');
  await page.locator('#player-name-input').fill('Ines');
  await page.getByTestId('begin-expedition-btn').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');
  const keys = await page.evaluate(() => ({
    slot1: JSON.parse(localStorage.getItem('gug.save.v1') ?? '{}'),
    slot2: JSON.parse(localStorage.getItem('gug.save.slot-2') ?? '{}'),
    active: localStorage.getItem('gug.save.active'),
  }));
  expect(keys.slot1).toMatchObject({ name: 'Mesa Run', state: { playerName: 'Juno' } });
  expect(keys.slot2).toMatchObject({ name: 'Dust Devils', state: { playerName: 'Ines' } });
  expect(keys.active).toBe('slot-2');

  // Continue picks the last played slot; Play picks any other.
  await page.reload();
  await expect(page.getByTestId('active-expedition-name')).toContainText('Dust Devils (Slot 2)');
  await page.getByTestId('slot-play-slot-1').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');
  await page.reload();
  await expect(page.getByTestId('active-expedition-name')).toContainText('Mesa Run (Slot 1)');

  // Rename slot 2.
  await page.getByTestId('slot-rename-slot-2').click();
  await page.getByTestId('slot-rename-input-slot-2').fill('Canyon Kids');
  await page.getByTestId('slot-rename-save-slot-2').click();
  await expect(page.getByTestId('slot-name-slot-2')).toHaveText('Slot 2 · Canyon Kids');

  // Delete slot 2, after confirming; slot 1 is unaffected.
  await page.getByTestId('slot-delete-slot-2').click();
  await page.getByRole('button', { name: 'Keep It' }).click();
  await expect(page.getByTestId('slot-name-slot-2')).toHaveText('Slot 2 · Canyon Kids');
  await page.getByTestId('slot-delete-slot-2').click();
  await page.getByTestId('slot-delete-confirm-slot-2').click();
  await expect(page.getByTestId('slot-name-slot-2')).toHaveText('Slot 2 · Empty');
  expect(await page.evaluate(() => localStorage.getItem('gug.save.slot-2'))).toBeNull();
  await expect(page.getByTestId('slot-name-slot-1')).toHaveText('Slot 1 · Mesa Run');
});
