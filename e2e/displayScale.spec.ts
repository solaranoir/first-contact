import { expect, test, type Locator, type Page } from '@playwright/test';
import { startNewGame } from './helpers';

/** GUG-065: text and HUD sizes, kept across reloads and laid out at narrow and wide viewports. */

type Box = { x: number; y: number; width: number; height: number };

async function box(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox();
  expect(b, 'element has a box').not.toBeNull();
  return b!;
}

async function expectInsideViewport(page: Page, locator: Locator, label: string) {
  const vp = page.viewportSize()!;
  const b = await box(locator);
  expect(b.x, `${label} left`).toBeGreaterThanOrEqual(-0.5);
  expect(b.y, `${label} top`).toBeGreaterThanOrEqual(-0.5);
  expect(b.x + b.width, `${label} right`).toBeLessThanOrEqual(vp.width + 0.5);
  expect(b.y + b.height, `${label} bottom`).toBeLessThanOrEqual(vp.height + 0.5);
}

const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function expectNoSideScroll(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
}

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
];
const SIZES = [
  { textScale: 1.5, hudScale: 1.3 },
  { textScale: 1, hudScale: 0.85 },
];

for (const vp of VIEWPORTS) {
  for (const size of SIZES) {
    test(`${vp.width}×${vp.height} at text ${size.textScale * 100}% and HUD ${size.hudScale * 100}% stays on screen`, async ({ page }) => {
      await page.setViewportSize(vp);
      await startNewGame(page, size);
      const fontPx = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
      expect(fontPx).toBeCloseTo(16 * size.textScale, 1);

      const card = page.locator('.hud-mission-card');
      const rack = page.locator('.hud-tool-rack');
      await expectNoSideScroll(page);
      await expectInsideViewport(page, card, 'mission card');
      await expectInsideViewport(page, rack, 'tool rack');
      await expect(page.getByTestId('hud-objective')).toBeVisible();
      await expect(page.getByTestId('hud-companion')).toBeVisible();
      expect(overlaps(await box(card), await box(rack)), 'mission card and tool rack overlap').toBe(false);
      for (const id of ['hud-journal-btn', 'hud-map-btn', 'hud-inventory-btn', 'hud-pause-btn']) {
        const button = page.getByTestId(id);
        await expectInsideViewport(page, button, id);
        // Its label fits: nothing clipped.
        const fits = await button.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
        expect(fits, `${id} label is clipped`).toBe(true);
      }

      // A contextual panel and a modal both fit, with their close button reachable.
      await page.getByTestId('hud-journal-btn').click();
      const journal = page.getByTestId('journal-panel');
      await expectInsideViewport(page, journal, 'journal');
      expect(overlaps(await box(journal), await box(rack)), 'journal covers the tool rack').toBe(false);
      await expect(journal.getByRole('button', { name: /Close Frontier Field Journal/ })).toBeInViewport();
      await page.keyboard.press('Escape');
      await page.getByTestId('hud-pause-btn').click();
      const pause = page.getByTestId('pause-settings-panel');
      await expectInsideViewport(page, pause, 'pause');
      await expect(pause.getByRole('button', { name: /Resume Pause/ })).toBeInViewport();
      await expectNoSideScroll(page);
    });
  }
}

test('text and HUD sizes are chosen in Settings and kept after a reload', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await startNewGame(page);
  await page.getByTestId('hud-pause-btn').click();
  await page.getByTestId('setting-text-scale').selectOption('1.3');
  await page.getByTestId('setting-hud-scale').selectOption('1.15');
  const fontPx = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  await expect.poll(fontPx).toBeCloseTo(20.8, 1);

  await page.reload();
  await expect(page.getByTestId('new-game-btn')).toBeVisible();
  // Applied on the title screen too, before a game starts.
  await expect.poll(fontPx).toBeCloseTo(20.8, 1);
  const hud = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hud-scale').trim());
  expect(hud).toBe('1.15');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gug.settings.v1') ?? '{}'));
  expect(stored).toMatchObject({ textScale: 1.3, hudScale: 1.15 });
});
