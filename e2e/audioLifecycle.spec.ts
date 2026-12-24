import { expect, test, type Page } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/** GUG-074: the real Web Audio lifecycle in each browser. */

async function audio(page: Page) {
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  if (!d) throw new Error('diagnostics unavailable');
  return d.audio;
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((h) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

test('audio unlocks on a gesture, pauses with the game and the tab, and never doubles', async ({ page }) => {
  await startNewGame(page);
  await waitForSceneReady(page);
  // Pressing New Game was the gesture: one context, one loop, one listener.
  await expect.poll(async () => (await audio(page)).unlocked).toBe(true);
  expect(await audio(page)).toMatchObject({ ambientLoop: true, listeners: 1 });

  // A modal pauses the game; the music ducks rather than stopping (GUG-075), still one loop.
  await page.getByTestId('hud-pause-btn').click();
  await expect.poll(async () => (await audio(page)).music.ducked).toBe(true);
  expect((await audio(page)).ambientLoop).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await audio(page)).music.ducked).toBe(false);
  expect((await audio(page)).ambientLoop).toBe(true);

  // A hidden tab is silent; showing it resumes.
  await setHidden(page, true);
  await expect.poll(async () => (await audio(page)).context).toBe('suspended');
  expect((await audio(page)).ambientLoop).toBe(false);
  await setHidden(page, false);
  await expect.poll(async () => (await audio(page)).ambientLoop).toBe(true);

  // Many gestures later, still one listener, and voices are released as they end.
  for (let i = 0; i < 6; i += 1) await page.keyboard.press('Shift');
  const after = await audio(page);
  expect(after.listeners).toBe(1);
  expect(after.activeVoices).toBeLessThanOrEqual(32 + 3);
});
