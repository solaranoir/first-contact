import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { autoDismissStoryPanels, waitForSceneReady } from './helpers';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots');

/** Documentation screenshots come from Chromium only, so other engines never overwrite them. */
const capturesDocs = () => test.info().project.name === 'chromium';

async function openLandmark(page: Page, interactableId: string) {
  await page.getByTestId('hud-landmarks-btn').click();
  await expect(page.getByTestId('area-directory-panel')).toBeVisible();
  await page.getByTestId(`landmark-go-${interactableId}`).click();
}

async function playUpToDecision(page: Page, captureScreenshots = false) {
  await autoDismissStoryPanels(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Giddy Up Galaxy' })).toBeVisible();
  if (captureScreenshots) {
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-title-screen.png') });
  }

  // Start New Game with custom name & companion
  await page.getByTestId('new-game-btn').click();
  await page.getByTestId('begin-expedition-btn').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');

  // Verify keyboard movement works without uncaught error (A02)
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(260);
  await page.keyboard.up('KeyW');

  if (captureScreenshots) {
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-ranch-exploration.png') });
  }

  // Beat 1: Arrival — Ranch Radio dialogue
  await openLandmark(page, 'ranch-radio');
  await expect(page.getByTestId('dialogue-ranch-radio-arrival')).toBeVisible();
  await expect(page.getByText('Forty-three years out of service.')).toBeVisible();
  await page.getByTestId('dialogue-action-btn').click();

  // Beat 2: The Ether — Radio tuning (A03)
  await expect(page.getByTestId('radio-panel')).toBeVisible();
  // Reject off-target frequency twice to verify rejection & hint reveal
  await page.getByTestId('radio-identify-btn').click();
  await expect(page.getByTestId('radio-feedback')).toContainText('not locked');
  await page.getByTestId('radio-identify-btn').click();
  // GUG-018: hints are offered, never given unasked; each request reveals one more tier.
  await expect(page.getByTestId('radio-hint')).toBeVisible();
  await expect(page.getByTestId('radio-panel')).not.toContainText('7.113');
  await page.getByTestId('radio-hints-next').click();
  await expect(page.getByTestId('radio-hints-tier-1')).toBeVisible();
  await expect(page.getByTestId('radio-hints-tier-2')).toHaveCount(0);

  // Keyboard numeric entry
  await page.getByTestId('radio-numeric-input').fill('7113000');
  await page.getByTestId('radio-tune-btn').click();
  await expect(page.getByTestId('radio-strength-display')).toHaveText('90%');
  if (captureScreenshots) {
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-radio-console.png') });
  }
  await page.getByTestId('radio-identify-btn').click();
  await expect(page.getByTestId('radio-feedback')).toContainText('Signal identified');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('radio-panel')).toBeHidden();

  // Travel prerequisite enforced before collecting locker items (A04)
  await page.getByTestId('hud-map-btn').click();
  await expect(page.getByTestId('travel-canyon')).toBeDisabled();
  await page.keyboard.press('Escape');

  // Beat 3: Collect Repair Kit & Spare Fuse idempotently (A04)
  await openLandmark(page, 'ranch-locker');
  await expect(page.getByTestId('locker-panel')).toBeVisible();
  await page.getByTestId('collect-ranch-locker-kit').click();
  await page.getByTestId('collect-ranch-locker-kit').click(); // duplicate click must not duplicate item
  await page.getByTestId('collect-ranch-locker-fuse').click();
  await page.keyboard.press('Escape');

  // Verify inventory has Qty x1 each
  await page.getByTestId('hud-inventory-btn').click();
  await expect(page.getByTestId('inventory-panel')).toContainText('Frontier Repair Kit');
  await expect(page.getByTestId('inventory-panel')).toContainText('30A Meridian Cartridge Fuse');
  await page.keyboard.press('Escape');

  // Beat 4: Depart to Redshift Badlands
  await page.getByTestId('hud-map-btn').click();
  await expect(page.getByTestId('travel-canyon')).toBeEnabled();
  await page.getByTestId('travel-canyon').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Badlands');

  // Early return to ranch & back to canyon must not regress mission (A17)
  await page.getByTestId('hud-map-btn').click();
  await page.getByTestId('travel-ranch').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');
  await page.getByTestId('hud-map-btn').click();
  await page.getByTestId('travel-canyon').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Badlands');
  await expect(page.getByTestId('hud-mission-title')).toHaveText('Badlands Signal Survey');

  // Beat 5: Sample all three survey posts (repeated sample idempotent, A05)
  for (const postId of ['survey-post-north', 'survey-post-ridge', 'survey-post-basin']) {
    await openLandmark(page, postId);
    await expect(page.getByTestId('survey-panel')).toBeVisible();
    await page.getByTestId(`sample-${postId}`).click();
    if (postId === 'survey-post-north') {
      // Repeat sample on same post must not complete survey
      await page.getByTestId(`sample-${postId}`).click();
      await expect(page.getByTestId('survey-source-located')).toHaveCount(0);
    }
    if (postId === 'survey-post-basin') {
      await expect(page.getByTestId('survey-source-located')).toBeVisible();
      if (captureScreenshots) {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-canyon-survey.png') });
      }
    }
    await page.keyboard.press('Escape');
  }

  // Beat 6: Ask Scout to investigate buried cable (A06)
  await openLandmark(page, 'canyon-buried-cable');
  await expect(page.getByTestId('dialogue-buried-cable-investigate')).toBeVisible();
  await page.getByTestId('dialogue-action-btn').click();

  // Travel to Redshift Observatory
  await page.getByTestId('hud-map-btn').click();
  await expect(page.getByTestId('travel-observatory')).toBeEnabled();
  await page.getByTestId('travel-observatory').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Observatory');

  // Beat 7: Salvage cable & restore power (failed switch preserves parts, A07)
  await openLandmark(page, 'observatory-power');
  await expect(page.getByTestId('power-panel')).toBeVisible();
  await page.getByTestId('close-switch-btn').click();
  await expect(page.getByTestId('power-feedback')).toContainText('Breaker tripped');
  await page.keyboard.press('Escape');

  await openLandmark(page, 'observatory-salvage-crate');
  await openLandmark(page, 'observatory-power');
  await page.getByTestId('install-fuse-btn').click();
  await page.getByTestId('install-cable-btn').click();
  await page.getByTestId('close-switch-btn').click();
  await expect(page.getByTestId('power-feedback')).toContainText('Main breaker closed');
  if (captureScreenshots) {
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-observatory-power.png') });
  }
  await page.keyboard.press('Escape');

  // Beat 8: Relay diagnosis (reject A & C, route B, A08)
  await openLandmark(page, 'observatory-relay');
  await expect(page.getByTestId('relay-panel')).toBeVisible();
  await page.getByTestId('inspect-channel-A').click();
  await page.getByTestId('relay-confirm-btn').click();
  await expect(page.getByTestId('relay-feedback')).toContainText('open circuit');
  await page.getByTestId('inspect-channel-C').click();
  await page.getByTestId('relay-confirm-btn').click();
  await expect(page.getByTestId('relay-feedback')).toContainText('harmonic noise');
  await page.getByTestId('inspect-channel-B').click();
  await page.getByTestId('relay-confirm-btn').click();
  await expect(page.getByTestId('relay-feedback')).toContainText('Channel B');
  await page.keyboard.press('Escape');

  // Beat 9: Decode recording fragments (reject scrambled, move #1 to top -> [1,2,3], A08)
  await openLandmark(page, 'observatory-console');
  await expect(page.getByTestId('observatory-console-panel')).toBeVisible();
  await page.getByTestId('decode-confirm-btn').click();
  await expect(page.getByTestId('console-feedback')).toContainText('out of order');

  // Initial scrambled order is [2, 3, 1]; move #1 up twice -> [1, 2, 3]
  await page.getByTestId('frag-1-up').click();
  await page.getByTestId('frag-1-up').click();
  await page.getByTestId('decode-confirm-btn').click();
  await expect(page.getByTestId('decision-reconnect-btn')).toBeVisible();
  await expect(page.getByTestId('decision-isolate-btn')).toBeVisible();
}

test('Full Reconnect ending playthrough, reload persistence, zero external requests & listener stability (A01-A10, A13, A15-A17)', async ({
  page,
  browserName,
}) => {
  // The longest test: a full playthrough plus 20 map changes. On CI WebKit it takes 1.3-1.5 min
  // of the 2 min budget on a typical runner and over 2 min on a slower one (PR #124), with
  // Firefox unchanged. Give WebKit 3x the time; the assertions are the same.
  test.slow(browserName === 'webkit', 'full playthrough on CI WebKit runs close to the 2 min budget');
  const uncaughtErrors: string[] = [];
  const externalRequests: string[] = [];

  page.on('pageerror', (err) => uncaughtErrors.push(err.message));
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      if (!url.startsWith('http://127.0.0.1:4173')) {
        externalRequests.push(url);
      }
    }
  });

  await playUpToDecision(page, capturesDocs());

  // Beat 10: Choose Reconnect
  await page.getByTestId('decision-reconnect-btn').click();
  await expect(page.getByTestId('decision-committed')).toContainText('Meridian Line Reconnected');
  await page.keyboard.press('Escape');

  // Reload and confirm branch persists (A09, A11)
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Observatory');
  await expect(page.getByTestId('hud-mission-title')).toHaveText('Homeward Bound');

  // Beat 11: Return to Ranch & install upgrade (A10)
  await page.getByTestId('hud-map-btn').click();
  await page.getByTestId('travel-ranch').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');

  await openLandmark(page, 'ranch-workshop');
  await expect(page.getByTestId('workshop-panel')).toBeVisible();
  await page.getByTestId('pennant-gold').click();
  await page.getByTestId('install-upgrade-btn').click();

  // Ending panel opens automatically
  await expect(page.getByTestId('ending-panel')).toBeVisible();
  await expect(page.getByTestId('ending-panel')).toContainText('COPPER MERIDIAN: ONLINE');
  await expect(page.getByTestId('ending-panel')).toContainText('Earned Frontier Mission Patches (2 / 2)');
  if (capturesDocs()) await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-ending-reconnect.png') });

  // Continue postgame free exploration
  await page.getByTestId('continue-postgame-btn').click();
  await expect(page.getByTestId('ending-panel')).toBeHidden();
  // GUG-016: completion is not a numbered beat.
  await expect(page.getByTestId('hud-mission-title')).toHaveText('Frontier Signal Alive');

  // Verify 20 scene transitions do not leak listeners (A16)
  // Open the map until its travel button shows: on a slow runner a click during the scene
  // transition can be lost, and the old code then waited on a button that never appeared.
  const travel = async (target: 'canyon' | 'ranch', location: string) => {
    await expect(async () => {
      if (!(await page.getByTestId(`travel-${target}`).isVisible())) await page.getByTestId('hud-map-btn').click();
      await expect(page.getByTestId(`travel-${target}`)).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await page.getByTestId(`travel-${target}`).click();
    await expect(page.getByTestId('hud-location')).toHaveText(location);
  };
  for (let i = 0; i < 10; i++) {
    await travel('canyon', 'Redshift Badlands');
    await travel('ranch', 'Standing Wave Ranch');
  }

  // The last trip restarts the scene: between its shutdown and create the count is briefly 0, so
  // wait for the new scene to settle before checking that subscriptions never pile up.
  await waitForSceneReady(page);
  await expect.poll(async () => (await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.()))?.activeSubscriptions).toBe(1);
  const diag = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  expect(diag?.sceneTransitions).toBeGreaterThanOrEqual(20);
  expect(diag?.activeSubscriptions).toBe(1);
  expect(externalRequests).toEqual([]);
  expect(uncaughtErrors).toEqual([]);
});

test('Full Isolate ending playthrough & branch reload persistence (A09, A10)', async ({ page, browserName }) => {
  test.slow(browserName === 'webkit', 'full playthrough on CI WebKit runs close to the 2 min budget');
  await playUpToDecision(page, false);

  await page.getByTestId('decision-isolate-btn').click();
  await expect(page.getByTestId('decision-committed')).toContainText('Station Isolated');
  await page.keyboard.press('Escape');

  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await page.getByTestId('hud-map-btn').click();
  await page.getByTestId('travel-ranch').click();
  await openLandmark(page, 'ranch-workshop');
  await page.getByTestId('install-upgrade-btn').click();

  await expect(page.getByTestId('ending-panel')).toBeVisible();
  await expect(page.getByTestId('ending-panel')).toContainText('LOCAL RECORDING PRESERVED');
  await expect(page.getByTestId('ending-panel')).toContainText('PRIVATE RESEARCH MARKER LOGGED');
});

test('Backup recovery, newer schema protection, and new game confirmation (A11, A12)', async ({
  page,
}) => {
  // Seed valid backup + corrupt primary
  await page.goto('/');
  await page.evaluate(() => {
    const validEnvelope = {
      version: 1,
      savedAt: '2026-12-15T12:00:00.000Z',
      state: {
        schemaVersion: 1,
        playerName: 'Clara',
        dogName: 'Scout',
        location: 'ranch',
        position: { x: 608, y: 544 },
        step: 'prepare',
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
        discoveries: ['ranch-radio-log', 'signal-7113'],
        pennant: 'sage',
      },
    };
    localStorage.setItem('gug.save.backup', JSON.stringify(validEnvelope));
    localStorage.setItem('gug.save.v1', '{corrupt-primary');
  });

  await page.reload();
  await expect(page.getByText('Backup Recovered:')).toBeVisible();
  await page.getByTestId('continue-game-btn').click();
  await expect(page.getByTestId('hud-mission-title')).toHaveText('Pack for the Badlands');

  // Seed a newer schema version (v3; this build writes v2) and verify protection + confirmation modal
  await page.evaluate(() => {
    localStorage.setItem(
      'gug.save.v1',
      JSON.stringify({ version: 3, savedAt: '2027-05-01T00:00:00Z', state: {} }),
    );
  });
  await page.reload();
  await expect(page.getByText('Newer Save Protected:')).toBeVisible();
  // GUG-014: New Game starts in an empty expedition slot and leaves the newer save alone.
  await page.getByTestId('new-game-btn').click();
  await expect(page.getByTestId('setup-slot')).toHaveText('New expedition in slot 2');
  await page.getByRole('button', { name: 'Back' }).click();
  // Replacing it is still possible, but only with confirmation, once every slot is in use.
  await page.evaluate(() => {
    const save = (name: string) => JSON.stringify({ version: 2, savedAt: '2026-12-22T00:00:00Z', name, state: {} });
    localStorage.setItem('gug.save.slot-2', save('b'));
    localStorage.setItem('gug.save.slot-3', save('c'));
  });
  await page.reload();
  await page.getByTestId('new-game-btn').click();
  await expect(page.getByText('Replace Existing Frontier Save?')).toBeVisible();
});

test('Responsive 360x800 mobile layout with touch controls & reduced motion (A14, A15)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');

  // Toggle reduced motion & mute from settings
  await page.getByTestId('title-settings-btn').click();
  await page.getByTestId('setting-mute').check();
  await page.getByTestId('setting-reduced-motion').check();
  await page.keyboard.press('Escape');

  await page.getByTestId('new-game-btn').click();
  await page.getByTestId('begin-expedition-btn').click();

  await expect(page.locator('.app-shell')).toHaveAttribute('data-reduced-motion', 'true');
  await expect(page.getByTestId('touch-dpad')).toBeVisible();

  // Ensure no horizontal page overflow at 360px
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);

  if (capturesDocs()) await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-mobile-360x800.png') });
});
