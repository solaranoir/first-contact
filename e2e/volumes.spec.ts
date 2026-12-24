import { expect, test } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/** GUG-078: each volume is set on its own, saved, and kept after a reload. Routing is unit-tested (volumeBuses.test.ts). */

const SLIDERS = [
  ['setting-master-vol', 'masterVolume', '0.8', /Master Volume \(80%\)/],
  ['setting-ambience-vol', 'ambienceVolume', '0.2', /Soundscape Volume \(20%\)/],
  ['setting-radio-vol', 'radioVolume', '0.95', /Radio & Dialogue Volume \(95%\)/],
] as const;

test('Master, Soundscape and Radio & Dialogue volumes are saved independently and kept after a reload', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  await page.getByTestId('hud-pause-btn').click();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('gug.settings.v1') ?? '{}'));
  for (const [id, , value, label] of SLIDERS) {
    await page.getByTestId(id).fill(value);
    await expect(page.getByText(label)).toBeVisible();
  }
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gug.settings.v1') ?? '{}'));
  expect(stored).toMatchObject({ masterVolume: 0.8, ambienceVolume: 0.2, radioVolume: 0.95 });
  // The others are untouched.
  expect(stored.musicVolume).toBe(before.musicVolume ?? 0.45);
  expect(stored.sfxVolume).toBe(before.sfxVolume ?? 0.7);

  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
  await page.getByTestId('hud-pause-btn').click();
  for (const [id, , value] of SLIDERS) await expect(page.getByTestId(id)).toHaveValue(value);
});
