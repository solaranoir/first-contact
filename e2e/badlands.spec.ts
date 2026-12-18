import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { clickAndArrive, diag, settleCamera, waitForSceneReady } from './helpers.ts';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots');

async function seedCanyonSave(page: Page, overrides: Record<string, unknown> = {}) {
  const envelope = {
    version: 1,
    savedAt: '2026-12-17T00:00:00.000Z',
    state: {
      schemaVersion: 1,
      playerName: 'Juno',
      dogName: 'Scout',
      appearance: { outfit: 'rust', hatBadge: 'star' },
      location: 'canyon',
      position: { x: 192, y: 512 },
      step: 'survey',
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
      ...overrides,
    },
  };
  await page.goto('/');
  await page.evaluate((payload) => {
    localStorage.clear();
    localStorage.setItem('gug.save.v1', JSON.stringify(payload));
  }, envelope);
  await page.reload();
  await page.getByTestId('continue-game-btn').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Badlands');
  await waitForSceneReady(page);
}

test('Redshift Badlands: production art, R2/R3 characters, full-canyon Overview fit, and live state swaps', async ({
  page,
}) => {
  await seedCanyonSave(page);

  // Default canyon exploration framing with approved R2 Cowgirl & R3 Scout art loaded
  const initial = await diag(page);
  expect(initial.camera.zoom).toBeCloseTo(1.0, 2);
  expect(initial.playerTexture).toMatch(/^art\.cowgirl-/);
  expect(initial.dogTexture).toMatch(/^art\.scout-/);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '13-badlands-exploration.png') });

  // Toggle Overview [V]: dynamic fitZoom fits entire 1536x1024 Badlands with zero landmark clipping
  await page.keyboard.press('KeyV');
  await settleCamera(page);
  const overview = await diag(page);
  expect(overview.cameraMode).toBe('overview');
  expect(overview.camera.zoom).toBeLessThan(0.85);
  expect(overview.camera.zoom).toBeGreaterThan(0.45);
  const left = overview.camera.worldViewX ?? 0;
  const top = overview.camera.worldViewY ?? 0;
  const right = left + (overview.camera.worldViewWidth ?? 0);
  const bottom = top + (overview.camera.worldViewHeight ?? 0);
  expect(left).toBeLessThanOrEqual(0);
  expect(right).toBeGreaterThanOrEqual(1536);
  expect(top).toBeLessThanOrEqual(0);
  expect(bottom).toBeGreaterThanOrEqual(1024);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '12-badlands-overview.png') });

  // Return to Exploration, walk to North Spire Survey Station (auto-opens on arrival), sample it, and verify sampled state
  await page.getByTestId('hud-camera-view-btn').click();
  await settleCamera(page);
  await clickAndArrive(page, 464, 256, { x: 464, y: 256 });
  await expect(page.getByTestId('survey-panel')).toBeVisible();
  await page.getByTestId('sample-survey-post-north').click();
  await page.keyboard.press('Escape');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '14-badlands-survey-sampled.png') });

  // Load companion step near northeast conduit, uncover conduit, and capture exposed conduit + glowing pass
  await seedCanyonSave(page, {
    position: { x: 1056, y: 224 },
    step: 'companion',
    surveyPosts: ['survey-post-north', 'survey-post-ridge', 'survey-post-basin'],
    discoveries: ['ranch-radio-log', 'signal-7113', 'observatory-bearing'],
  });
  await expect(page.getByTestId('hud-interact-prompt')).toContainText('Investigate Buried Cable');
  await page.getByTestId('hud-interact-btn').click();
  await expect(page.getByTestId('dialogue-buried-cable-investigate')).toBeVisible();
  await page.getByTestId('dialogue-action-btn').click();
  await expect(page.getByTestId('hud-objective')).toContainText('Observatory');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '15-badlands-conduit-pass.png') });
});
