import { expect, test, type Page } from '@playwright/test';
import { waitForSceneReady } from './helpers';

/**
 * GUG-092: letters from the radio correspondents arrive as the story moves on, with a notice naming
 * the writer, and read in full in Journal → Letters. Letters already there when a journey loads
 * arrive quietly; ones that arrive while playing are announced and marked new.
 */

const SAVE = {
  schemaVersion: 1,
  playerName: 'Juno',
  dogName: 'Scout',
  appearance: { outfit: 'rust', hatBadge: 'star' },
  location: 'ranch',
  position: { x: 608, y: 544 },
  step: 'power',
  inventory: {},
  collectedSources: ['ranch-locker-kit', 'ranch-locker-fuse'],
  surveyPosts: ['north-ridge', 'ridge-west', 'basin-south'],
  radioIdentified: true,
  cableFound: true,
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
    localStorage.setItem('gug.save.v1', JSON.stringify({ version: 1, savedAt: '2026-12-23T00:00:00.000Z', state: s }));
  }, state);
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await waitForSceneReady(page);
}

const RETURNING = {
  ...SAVE,
  step: 'return',
  cableFound: true,
  power: { fuseInstalled: true, cableInstalled: true, switchClosed: true },
  relaySolved: true,
  recordingDecoded: true,
  decision: 'isolate',
};

async function openLetters(page: Page) {
  await page.getByTestId('hud-journal-btn').click();
  await page.getByTestId('journal-tab-letters').click();
  return page.getByTestId('journal-letters');
}

test('letters wait for the story, follow the decision, and new ones are announced', async ({ page }) => {
  await seed(page, RETURNING);
  // Loaded quietly: no notice for letters that were already there.
  await expect(page.getByTestId('hud-banner')).toHaveCount(0);
  let letters = await openLetters(page);
  await expect(letters.locator('article')).toHaveCount(4);
  await expect(page.getByTestId('letter-mara-after-isolate')).toContainText('off the public grid');
  await expect(page.getByTestId('letter-mara-after-reconnect')).toHaveCount(0);
  await expect(page.getByTestId('letter-kit-pre-amp')).toHaveCount(0);
  await expect(letters).not.toContainText('NEW');
  await page.keyboard.press('Escape');

  // Installing the pre-amp brings two more, announced as they arrive.
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-workshop').click();
  await page.getByTestId('install-upgrade-btn').click();
  await expect(page.getByTestId('ending-panel')).toBeVisible();
  await expect(page.getByTestId('hud-banner')).toContainText(/Incoming packet from (Kit Rook|Inez Vale)/);
  await page.getByTestId('continue-postgame-btn').click();

  letters = await openLetters(page);
  await expect(letters.locator('article')).toHaveCount(6);
  await expect(page.getByTestId('letter-kit-pre-amp')).toContainText('NEW');
  await expect(page.getByTestId('letter-inez-beans')).toContainText('NEW');
  await expect(page.getByTestId('letter-inez-greenhouse-care')).toContainText('Scout');
});
