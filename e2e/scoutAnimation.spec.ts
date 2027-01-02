import { expect, test } from '@playwright/test';
import { clickAndArrive, diag, startNewGame, waitForSceneReady } from './helpers.ts';

/** GUG-043: Scout is drawn from his animation strips: idle, a trot, and the behaviours that follow standing still. */
test('Scout idles, trots when she walks, and settles into a sit when left alone', async ({ page }) => {
  test.setTimeout(90_000);
  await startNewGame(page, { reducedMotion: false });
  await waitForSceneReady(page);

  const first = (await diag(page)).scoutAnimation;
  expect(first?.animated).toBe(true);
  expect(['idle', 'sniff', 'walk']).toContain(first?.clip);

  // He trots behind her: the walk clip cycles its frames.
  await page.keyboard.down('KeyD');
  const walkFrames = new Set<number>();
  for (let i = 0; i < 80; i++) {
    const a = (await diag(page)).scoutAnimation;
    if (a?.clip === 'walk') walkFrames.add(a.frame);
    await page.waitForTimeout(30);
  }
  await page.keyboard.up('KeyD');
  expect(walkFrames.size).toBeGreaterThanOrEqual(3);
  // The static texture key still names his facing.
  expect((await diag(page)).dogTexture).toMatch(/^art\.scout-(front|right|back|left)$/);

  // Left standing, he sniffs and then sits.
  const clips = new Set<string>();
  await expect
    .poll(async () => {
      clips.add((await diag(page)).scoutAnimation?.clip ?? '');
      return clips.has('sit');
    }, { timeout: 40_000, intervals: [250] })
    .toBe(true);
  expect(clips.has('sniff')).toBe(true);
});

test('Reduce motion holds Scout on idle frame 0, standing and trotting', async ({ page }) => {
  await startNewGame(page, { reducedMotion: true });
  await waitForSceneReady(page);
  const seen = new Set<string>();
  const sample = async () => {
    const a = (await diag(page)).scoutAnimation;
    seen.add(`${a?.clip}:${a?.frame}`);
  };
  for (let i = 0; i < 10; i++) { await sample(); await page.waitForTimeout(150); }
  await page.keyboard.down('KeyD');
  for (let i = 0; i < 20; i++) { await sample(); await page.waitForTimeout(150); }
  await page.keyboard.up('KeyD');
  expect([...seen]).toEqual(['idle:0']);
});

test('Scout perks up when she uses the radio', async ({ page }) => {
  await startNewGame(page, { reducedMotion: false });
  await waitForSceneReady(page);
  const clips = new Set<string>();
  let done = false;
  const sampler = (async () => {
    while (!done) {
      const a = (await diag(page)).scoutAnimation;
      if (a) clips.add(a.clip);
      await page.waitForTimeout(30);
    }
  })();
  await clickAndArrive(page, 536, 304);
  // The radio opens a panel and pauses the world; he reacts once play resumes.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  done = true;
  await sampler;
  expect([...clips]).toContain('excited');
});
