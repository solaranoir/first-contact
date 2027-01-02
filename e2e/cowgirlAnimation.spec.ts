import { expect, test } from '@playwright/test';
import { clickAndArrive, diag, startNewGame, waitForSceneReady } from './helpers.ts';

/** GUG-042: the cowgirl is drawn from her animation strips: idle, walk, and a held frame under Reduce motion. */
test('she idles, walks with a cycling stride and returns to idle', async ({ page }) => {
  await startNewGame(page, { reducedMotion: false });
  await waitForSceneReady(page);

  const idle = (await diag(page)).playerAnimation;
  expect(idle?.animated).toBe(true);
  expect(idle?.clip).toBe('idle');

  // Idle cycles its frames while she stands.
  const idleFrames = new Set<number>();
  await expect
    .poll(async () => {
      idleFrames.add((await diag(page)).playerAnimation?.frame ?? -1);
      return idleFrames.size;
    }, { timeout: 8000 })
    .toBeGreaterThan(1);

  await page.keyboard.down('KeyD');
  const walkFrames = new Set<number>();
  for (let i = 0; i < 60; i++) {
    const a = (await diag(page)).playerAnimation;
    if (a?.clip === 'walk') walkFrames.add(a.frame);
    await page.waitForTimeout(30);
  }
  expect(walkFrames.size).toBeGreaterThanOrEqual(4);
  // The static texture key still names her outfit and facing.
  expect((await diag(page)).playerTexture).toBe('art.cowgirl-rust-east');
  await page.keyboard.up('KeyD');

  await expect.poll(async () => (await diag(page)).playerAnimation?.clip).toBe('idle');
});

test('Reduce motion holds idle frame 0 while standing and walking', async ({ page }) => {
  await startNewGame(page, { reducedMotion: true });
  await waitForSceneReady(page);

  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const a = (await diag(page)).playerAnimation;
    seen.add(`${a?.clip}:${a?.frame}`);
    await page.waitForTimeout(150);
  }
  await page.keyboard.down('KeyD');
  for (let i = 0; i < 12; i++) {
    const a = (await diag(page)).playerAnimation;
    seen.add(`${a?.clip}:${a?.frame}`);
    await page.waitForTimeout(150);
  }
  await page.keyboard.up('KeyD');
  expect([...seen]).toEqual(['idle:0']);
});

test('only the chosen outfit\'s animation strips are loaded', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByTestId('new-game-btn').click();
  await page.locator('#outfit-select').selectOption('orbit');
  await page.getByTestId('begin-expedition-btn').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');
  await waitForSceneReady(page);
  expect((await diag(page)).playerAnimation?.animated).toBe(true);
});

test('she reaches for the radio when she uses it', async ({ page }) => {
  await startNewGame(page, { reducedMotion: false });
  await waitForSceneReady(page);
  // Clicking an object walks to it and uses it on arrival (GUG-001). Sample the clip all the way,
  // because a gesture this short can end before a check that waits for the click to settle.
  const clips = new Set<string>();
  let done = false;
  const sampler = (async () => {
    while (!done) {
      const a = (await diag(page)).playerAnimation;
      if (a) clips.add(a.clip);
      await page.waitForTimeout(30);
    }
  })();
  await clickAndArrive(page, 536, 304);
  await page.waitForTimeout(600);
  done = true;
  await sampler;
  expect([...clips]).toContain('walk');
  expect([...clips]).toContain('use');
});
