import { expect, test, type Page } from '@playwright/test';
import { clickWorld, diag, settleCamera, startNewGame, waitForPhase, waitForSceneReady } from './helpers.ts';

/**
 * GUG-001 physical traversal: click-to-move around real obstacles, interaction on arrival,
 * blocked destinations, guided landmark travel and its cancellation, in the shipped maps.
 */

/** Continues from a seeded save so later maps can be traversed without replaying the story. */
async function continueFrom(page: Page, state: Record<string, unknown>, settings?: Record<string, unknown>) {
  await page.goto('/');
  await page.evaluate(
    ({ state, settings }) => {
      localStorage.clear();
      const base = {
        schemaVersion: 1,
        playerName: 'Clara',
        dogName: 'Scout',
        inventory: {},
        collectedSources: [],
        surveyPosts: [],
        radioIdentified: true,
        cableFound: false,
        power: { fuseInstalled: false, cableInstalled: false, switchClosed: false },
        relaySolved: false,
        recordingDecoded: false,
        decision: null,
        upgradeInstalled: false,
        badges: [],
        discoveries: [],
        pennant: 'sage',
      };
      localStorage.setItem('gug.save.v1', JSON.stringify({ version: 1, savedAt: '2026-12-15T12:00:00.000Z', state: { ...base, ...state } }));
      if (settings) localStorage.setItem('gug.settings.v1', JSON.stringify(settings));
    },
    { state, settings: settings ?? null },
  );
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
}

/** Consistent progress (GUG-003) for a canyon save at `survey`. */
const CANYON_SURVEY = {
  location: 'canyon',
  position: { x: 192, y: 512 },
  step: 'survey',
  collectedSources: ['ranch-locker-kit', 'ranch-locker-fuse'],
  inventory: { 'repair-kit': 1, 'spare-fuse': 1 },
  discoveries: ['ranch-radio-log', 'signal-7113'],
};

/** Consistent progress (GUG-003) for an observatory save at `power`. */
const OBSERVATORY_POWER = {
  ...CANYON_SURVEY,
  location: 'observatory',
  position: { x: 480, y: 640 },
  step: 'power',
  surveyPosts: ['survey-post-north', 'survey-post-ridge', 'survey-post-basin'],
  cableFound: true,
  badges: ['signal-wrangler'],
  discoveries: ['ranch-radio-log', 'signal-7113', 'observatory-bearing', 'buried-conduit'],
};

async function guidedTo(page: Page, interactableId: string) {
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId(`landmark-go-${interactableId}`).click();
}

test('click-to-move walks around the ranch greenhouse and stops at the destination', async ({ page }) => {
  await startNewGame(page);
  // At 1.5x default ranch framing, switch to full-ranch overview so far-west (96, 488) is in view.
  await page.getByTestId('hud-camera-view-btn').click();
  // From the yard spawn (608, 544) the straight line to (96, 488) runs through the greenhouse.
  await clickWorld(page, 96, 488);
  await waitForPhase(page, 'arrived');
  const { player } = await diag(page);
  expect(Math.abs(player.x - 96)).toBeLessThan(2);
  expect(Math.abs(player.y - 488)).toBeLessThan(2);
});

test('clicking ranch equipment walks to its approach point and interacts only on arrival', async ({ page }) => {
  await startNewGame(page);
  // A click before the scene has built its player is ignored, so wait for it (flaked under load).
  await waitForSceneReady(page);
  await clickWorld(page, 684, 304); // Supply Locker on the cabin porch
  await expect(page.getByTestId('locker-panel')).toBeVisible();
  const { player } = await diag(page);
  expect(player).toEqual({ x: 684, y: 336 }); // its approach anchor, never inside the cabin
});

test('a blocked destination gives feedback and leaves manual movement available', async ({ page }) => {
  await startNewGame(page);
  await settleCamera(page);
  const before = (await diag(page)).player;
  expect(before).toEqual({ x: 608, y: 544 });
  await clickWorld(page, 200, 488); // middle of the greenhouse: no open ground within reach
  await expect(page.getByTestId('hud-banner')).toContainText('Try approaching from another direction.');
  expect((await diag(page)).player).toEqual(before);
  expect((await diag(page)).navigationPhase).toBe('failed');

  // Hold until she has moved, not for a fixed time: CI WebKit draws only a few frames a second.
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await diag(page)).player.x, { timeout: 10_000 }).toBeGreaterThan(before.x + 20);
  await page.keyboard.up('KeyD');
});

test('guided landmark travel walks there, can be interrupted, and persists as a preference', async ({ page }) => {
  await startNewGame(page);

  // Choose guided travel in Settings (keyboard-operable select).
  await page.getByTestId('hud-pause-btn').click();
  await page.getByTestId('setting-landmark-travel').selectOption('guided');
  await page.keyboard.press('Escape');

  // Guided walk to the radio: the HUD shows travel status, then the interaction opens on arrival.
  await guidedTo(page, 'ranch-radio');
  await expect(page.getByTestId('hud-guided-travel')).toContainText('Walking to Ranch Radio Console');
  await expect(page.getByTestId('dialogue-ranch-radio-arrival')).toBeVisible({ timeout: 15_000 });
  expect((await diag(page)).player).toEqual({ x: 536, y: 336 });
  await page.keyboard.press('Escape');

  // Manual input interrupts guided travel.
  await guidedTo(page, 'ranch-workshop');
  await expect(page.getByTestId('hud-guided-travel')).toBeVisible();
  await page.waitForTimeout(300);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(150);
  await page.keyboard.up('KeyD');
  await expect(page.getByTestId('hud-banner')).toContainText('Guided travel cancelled.');
  await expect(page.getByTestId('hud-guided-travel')).toBeHidden();
  expect((await diag(page)).navigationPhase).toBe('cancelled');

  // The explicit Stop control also ends it.
  await guidedTo(page, 'ranch-workshop');
  await page.getByTestId('hud-cancel-travel-btn').click();
  await expect(page.getByTestId('hud-guided-travel')).toBeHidden();
  expect((await diag(page)).navigationPhase).toBe('cancelled');

  // Direct access is still one button away, and teleports to a valid anchor.
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-direct-ranch-locker').click();
  await expect(page.getByTestId('locker-panel')).toBeVisible();
  expect((await diag(page)).player).toEqual({ x: 684, y: 336 });
  await page.keyboard.press('Escape');

  // Preference survives a reload; navigation restarts idle.
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  expect((await diag(page)).navigationPhase).toBe('idle');
  await page.getByTestId('hud-landmarks-btn').click();
  await expect(page.getByTestId('landmark-travel-mode')).toContainText('Guided walk');
});

test('guided travel crosses the Redshift Badlands around the mesas', async ({ page }) => {
  await continueFrom(page, CANYON_SURVEY, { landmarkTravel: 'guided' });
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Badlands');

  await guidedTo(page, 'survey-post-ridge');
  await expect(page.getByTestId('survey-panel')).toBeVisible({ timeout: 15_000 });
  expect((await diag(page)).player).toEqual({ x: 816, y: 504 });
  await page.keyboard.press('Escape');

  await guidedTo(page, 'canyon-buried-cable');
  await expect(page.getByTestId('dialogue-buried-cable-early')).toBeVisible({ timeout: 15_000 });
  expect((await diag(page)).player).toEqual({ x: 1056, y: 224 });
});

test('the observatory interaction points are reached on valid routes', async ({ page }) => {
  await continueFrom(page, OBSERVATORY_POWER, { landmarkTravel: 'guided' });
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Observatory');

  await guidedTo(page, 'observatory-relay');
  await expect(page.getByTestId('relay-panel')).toBeVisible({ timeout: 15_000 });
  expect((await diag(page)).player).toEqual({ x: 760, y: 416 });
  await page.keyboard.press('Escape');

  // Click-to-move to the console from the far side of the desk.
  await clickWorld(page, 480, 304);
  await expect(page.getByTestId('observatory-console-panel')).toBeVisible({ timeout: 15_000 });
  expect((await diag(page)).player).toEqual({ x: 480, y: 336 });
});
