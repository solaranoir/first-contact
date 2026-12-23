import { expect, test } from '@playwright/test';
import { startNewGame } from './helpers';

/** GUG-062: the Wayfarer's chart zooms and pans by wheel, drag, pinch-free keys and buttons. */
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await startNewGame(page);
  await page.getByTestId('hud-map-btn').click();
  await expect(page.getByTestId('galactic-chart')).toBeVisible();
});

const viewBox = async (page: import('@playwright/test').Page) =>
  (await page.getByTestId('chart-viewport').getAttribute('viewBox'))!.split(' ').map(Number);

test('the wheel zooms where the pointer is, and a drag pans', async ({ page }) => {
  const viewport = page.getByTestId('chart-viewport');
  const box = (await viewport.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.62); // over the ranch
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await viewBox(page))[2]!).toBeLessThan(1000);
  const [x0] = await viewBox(page);
  expect(x0).toBeLessThan(200); // zoomed towards the ranch, at the left

  const before = await viewBox(page);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  const after = await viewBox(page);
  expect(after[0]!).toBeGreaterThan(before[0]!); // dragged left: the window moved right
});

test('keyboard: zoom, pan, fit, and Tab through territories', async ({ page }) => {
  const viewport = page.getByTestId('chart-viewport');
  await viewport.focus();
  await page.keyboard.press('+');
  await expect(page.getByTestId('chart-zoom-level')).toHaveText('Zoom 150%');
  const before = await viewBox(page);
  await page.keyboard.press('ArrowRight');
  expect((await viewBox(page))[0]!).toBeGreaterThan(before[0]!);
  await page.keyboard.press('0');
  await expect(page.getByTestId('chart-zoom-level')).toHaveText('Zoom 100%');

  await page.keyboard.press('Tab');
  await expect(page.getByTestId('chart-marker-standing-wave')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('chart-marker-redshift-badlands')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('territory-card-redshift-badlands')).toHaveClass(/is-selected/);
});
