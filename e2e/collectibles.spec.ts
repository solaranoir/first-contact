import { expect, test, type Page } from '@playwright/test';
import { waitForSceneReady } from './helpers';

/**
 * GUG-055: patches, discovery stamps and postcards earned by the journey show in the Journal's
 * Collection tab, with their art loaded; they persist with the save.
 */

const SAVE = {
  schemaVersion: 1,
  playerName: 'Juno',
  dogName: 'Scout',
  appearance: { outfit: 'rust', hatBadge: 'star' },
  location: 'ranch',
  position: { x: 608, y: 544 },
  step: 'depart',
  inventory: { 'repair-kit': 1, 'spare-fuse': 1 },
  collectedSources: ['ranch-locker-kit', 'ranch-locker-fuse'],
  surveyPosts: [],
  radioIdentified: true,
  cableFound: false,
  power: { fuseInstalled: false, cableInstalled: false, switchClosed: false },
  relaySolved: false,
  recordingDecoded: false,
  decision: null,
  upgradeInstalled: false,
  pennant: 'rust',
  badges: [],
  discoveries: ['ranch-radio-log', 'signal-7113'],
};

async function openCollection(page: Page) {
  await page.getByTestId('hud-journal-btn').click();
  await page.getByTestId('journal-tab-collection').click();
  await expect(page.getByTestId('journal-collection')).toBeVisible();
}

async function seedAndContinue(page: Page) {
  await page.goto('/');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('gug.save.v1', JSON.stringify({ version: 1, savedAt: '2027-01-01T00:00:00.000Z', state: s }));
  }, SAVE);
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
}

test('earned pieces show their art in the Collection tab, locked ones only how to earn them, and a reload keeps them', async ({ page }) => {
  await seedAndContinue(page);
  await openCollection(page);
  // The first signal and the beacon: one patch, two stamps, two postcards.
  await expect(page.getByTestId('journal-tab-collection')).toContainText('Collection (5/24)');

  const earned = page.getByTestId('collectible-patch-standing-wave-homestead');
  await expect(earned).toHaveAttribute('data-earned', 'true');
  const loaded = await earned.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth === 192 && img.naturalHeight === 192);
  expect(loaded).toBe(true);

  // A locked piece has no picture, so nothing is given away.
  const locked = page.getByTestId('collectible-postcard-three-lamps');
  await expect(locked).toHaveAttribute('data-earned', 'false');
  await expect(locked.locator('img')).toHaveCount(0);

  // A postcard turns over to its back, and back.
  const card = page.getByTestId('collectible-postcard-standing-wave-dusk');
  await card.getByRole('button', { name: 'Turn over' }).click();
  await expect(card.locator('img')).toHaveAttribute('alt', /back of the postcard/i);
  await card.getByRole('button', { name: 'Show the picture' }).click();
  await expect(card.locator('img')).toHaveAttribute('alt', /ranch cabin/i);

  await page.keyboard.press('Escape');
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
  await openCollection(page);
  await expect(page.getByTestId('journal-tab-collection')).toContainText('Collection (5/24)');
});

test('the Collection is reachable by keyboard and the tab is announced', async ({ page }) => {
  await seedAndContinue(page);
  await page.getByTestId('hud-journal-btn').click();
  const tab = page.getByTestId('journal-tab-collection');
  await tab.focus();
  await page.keyboard.press('Enter');
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'Collection' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Patches \(1\/7\)/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Stamps \(2\/10\)/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Postcards \(2\/7\)/ })).toBeVisible();
});
