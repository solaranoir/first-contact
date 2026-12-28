import { expect, test, type Page } from '@playwright/test';
import { waitForSceneReady } from './helpers';

/**
 * GUG-054: story moments show once as the journey reaches them, never replay on load, and stay in
 * the Journal's Story tab; every picture has its caption.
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

async function seed(page: Page, state: Record<string, unknown>) {
  await page.goto('/');
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('gug.save.v1', JSON.stringify({ version: 1, savedAt: '2026-12-28T00:00:00.000Z', state: s }));
  }, state);
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
}

test('a moment shows once when reached, pauses the world, and is kept in the Journal; reloading does not replay it', async ({ page }) => {
  await seed(page, SAVE);
  // Already reached when the journey loaded: quiet.
  await expect(page.getByTestId('story-panel')).toHaveCount(0);
  await page.getByTestId('hud-journal-btn').click();
  await expect(page.getByTestId('journal-tab-story')).toContainText('Story (1)');
  await page.keyboard.press('Escape');

  await page.getByTestId('hud-map-btn').click();
  await page.getByTestId('travel-canyon').click();
  const panel = page.getByTestId('story-panel');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Into the Redshift Badlands');
  await expect(page.getByTestId('story-caption-into-the-badlands')).toContainText('Juno and Scout follow the survey trail');
  // The picture is there, with alt text naming the profile's characters, and it has loaded.
  const art = page.getByTestId('story-art-into-the-badlands');
  await expect(art).toHaveAttribute('alt', /Juno and Scout walk a dusty trail/);
  await expect.poll(() => art.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(1672);
  await expect(page.getByTestId('story-continue-btn')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Badlands');

  await page.getByTestId('hud-journal-btn').click();
  await page.getByTestId('journal-tab-story').click();
  await expect(page.getByTestId('journal-tab-story')).toContainText('Story (2)');
  await expect(page.getByTestId('story-into-the-badlands')).toContainText('relay poles the Meridian Line lost');
  await expect(page.getByTestId('story-ghost-carrier')).toBeVisible();
  await page.keyboard.press('Escape');

  // Continue brings the journey back; nothing replays.
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
  await expect(page.getByTestId('story-panel')).toHaveCount(0);
});

test('the Journal keeps the chosen ending and not the other, with text for each picture', async ({ page }) => {
  await seed(page, {
    ...SAVE,
    location: 'ranch',
    step: 'complete',
    cableFound: true,
    surveyPosts: ['north-ridge', 'ridge-west', 'basin-south'],
    power: { fuseInstalled: true, cableInstalled: true, switchClosed: true },
    relaySolved: true,
    recordingDecoded: true,
    decision: 'isolate',
    upgradeInstalled: true,
    badges: [],
  });
  await page.getByTestId('hud-journal-btn').click();
  await page.getByTestId('journal-tab-story').click();
  await expect(page.getByTestId('journal-tab-story')).toContainText('Story (5)');
  await expect(page.getByTestId('story-ending-isolate')).toContainText('The observatory on the crest stays dark');
  await expect(page.getByTestId('story-ending-reconnect')).toHaveCount(0);
  // Every shown picture has a caption beside it.
  const figures = page.locator('[data-testid^="story-figure-"]');
  for (const figure of await figures.all()) await expect(figure.locator('figcaption')).not.toBeEmpty();
});
