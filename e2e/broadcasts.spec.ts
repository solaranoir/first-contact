import { expect, test } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/**
 * GUG-077: playing a station at the ranch logs what it carries (volume doesn't matter), with a
 * notice and a transcript in the Journal; the log is kept per slot and cleared by a new game.
 */

test('a broadcast is heard by playing its station at the ranch, logged in the Journal, and kept across a reload', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);

  // Muted, so this can only depend on the station being chosen, never on hearing it.
  await page.getByTestId('hud-pause-btn').click();
  await page.getByTestId('setting-mute').check();
  await page.getByTestId('setting-station').selectOption('sonde');
  // Paused: nothing is heard while the world is frozen.
  await page.waitForTimeout(5000);
  await page.keyboard.press('Escape');
  await page.getByTestId('hud-journal-btn').click();
  await expect(page.getByTestId('journal-tab-broadcasts')).toContainText('Broadcasts (0)');
  await page.keyboard.press('Escape');

  await expect(page.getByTestId('hud-banner')).toContainText('Heard on Weather Sonde: Dust advisory', { timeout: 15_000 });
  await page.getByTestId('hud-journal-btn').click();
  const tab = page.getByTestId('journal-tab-broadcasts');
  await expect(tab).toContainText('Broadcasts (1) · 1 new');
  await tab.click();
  await expect(page.getByTestId('broadcast-sonde-dust-advisory')).toContainText('close greenhouse vents');
  await expect(page.getByTestId('broadcast-sonde-dust-advisory')).toContainText('NEW');
  await expect(page.getByTestId('broadcasts-hint')).toContainText('1 more broadcast is on air now');
  await page.keyboard.press('Escape');

  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
  await page.getByTestId('hud-journal-btn').click();
  await page.getByTestId('journal-tab-broadcasts').click();
  await expect(page.getByTestId('broadcast-sonde-dust-advisory')).toBeVisible();
  await expect(page.getByTestId('journal-broadcasts')).not.toContainText('NEW');
});
