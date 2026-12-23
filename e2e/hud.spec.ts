import { expect, test, type Page } from '@playwright/test';
import { startNewGame, waitForSceneReady } from './helpers';

/**
 * GUG-057: the HUD leaves the world viewport clear while keeping the objective, every tool and
 * Scout's status. Coverage is the share of the viewport under HUD boxes (their union).
 */
async function hudCoverage(page: Page) {
  return page.evaluate(() => {
    const W = innerWidth;
    const H = innerHeight;
    const cell = 4;
    const cols = Math.ceil(W / cell);
    const grid = new Uint8Array(cols * Math.ceil(H / cell));
    for (const el of document.querySelectorAll('.hud-mission-card, .hud-tool-rack, .hud-bottom > *')) {
      const b = el.getBoundingClientRect();
      for (let x = Math.max(0, b.left); x < Math.min(W, b.right); x += cell) {
        for (let y = Math.max(0, b.top); y < Math.min(H, b.bottom); y += cell) grid[Math.floor(y / cell) * cols + Math.floor(x / cell)] = 1;
      }
    }
    let covered = 0;
    for (const g of grid) covered += g;
    return covered / grid.length;
  });
}

for (const { w, h, budget } of [
  { w: 1280, h: 720, budget: 0.12 },
  { w: 360, h: 800, budget: 0.27 },
]) {
  test(`HUD at ${w}×${h} stays under ${budget * 100}% of the viewport and keeps its essentials`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await startNewGame(page);
    await waitForSceneReady(page);
    expect(await hudCoverage(page)).toBeLessThanOrEqual(budget);

    await expect(page.getByTestId('hud-objective')).toBeVisible();
    await expect(page.getByTestId('hud-companion')).toHaveText('Scout · At your side');
    const tools = ['hud-landmarks-btn', 'hud-journal-btn', 'hud-map-btn', 'hud-inventory-btn', 'hud-pause-btn'];
    for (const id of tools) await expect(page.getByTestId(id)).toBeVisible();

    if (w <= 760) {
      // One row of touch-sized tools, without keyboard shortcuts.
      const boxes = await Promise.all(tools.map((id) => page.getByTestId(id).boundingBox()));
      const tops = new Set(boxes.map((b) => Math.round(b!.y)));
      expect(tops.size).toBe(1);
      for (const b of boxes) expect(b!.height).toBeGreaterThanOrEqual(44);
      await expect(page.getByTestId('hud-journal-btn')).toHaveText('Journal [J]'); // accessible name keeps it
      await expect(page.getByTestId('hud-journal-btn').locator('.hud-key-hint')).toBeHidden();
      // The objective's font stays readable.
      const size = await page.getByTestId('hud-objective').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(size).toBeGreaterThanOrEqual(12);
    }
  });
}

test('Scout’s status follows him: following while the player walks off, at her side again after', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await startNewGame(page);
  await waitForSceneReady(page);
  await expect(page.getByTestId('hud-companion-status')).toHaveText('At your side');
  await page.keyboard.down('KeyD');
  await expect(page.getByTestId('hud-companion-status')).toHaveText('Following', { timeout: 5000 });
  await page.keyboard.up('KeyD');
  await expect(page.getByTestId('hud-companion-status')).toHaveText('At your side', { timeout: 8000 });
});
