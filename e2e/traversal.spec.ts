import { expect, test, type Page } from '@playwright/test';
import { autoDismissStoryPanels, clickAndArrive, clickWorld, diag, startNewGame, waitForSceneReady } from './helpers.ts';

/**
 * GUG-004: both endings played through all three maps with normal movement only.
 *
 * - Movement is keyboard walking or click-to-move (GUG-001). The landmark directory and the
 *   HUD map are never used; map changes go through the in-world Wayfarer, canyon gate and
 *   observatory exit.
 * - A recorder samples the player position on every animation frame. Outside a map change,
 *   no sample may move further than two frames of walking (PLAYER_SPEED 190 px/s with the
 *   scene's 50 ms delta cap = 9.5 px per frame, so 24 px with slack). Any teleport fails.
 * - A click listener counts presses of the HUD shortcuts, which must stay at zero.
 * - GUG-011: the same recorder samples Scout. He must keep up on every map (rarely far from the
 *   player, few relocations) and end the journey at her side.
 */

type Sample = { x: number; y: number; loc: string; scenes: number; sx: number; sy: number };
type Recorder = { samples: Sample[]; shortcutClicks: string[]; errors: string[] };
declare global {
  interface Window {
    __TRAVERSAL__?: Recorder;
  }
}

const MAX_STEP_PX = 24;
const SHORTCUTS = ['hud-landmarks-btn', 'hud-map-btn'];

async function installRecorder(page: Page) {
  await page.addInitScript((shortcuts: string[]) => {
    const rec: Recorder = { samples: [], shortcutClicks: [], errors: [] };
    window.__TRAVERSAL__ = rec;
    const tick = () => {
      requestAnimationFrame(tick);
      try {
        const d = window.__GUG_DIAGNOSTICS__?.();
        if (d) rec.samples.push({ x: d.player.x, y: d.player.y, loc: d.location, scenes: d.sceneTransitions, sx: d.scout?.x ?? 0, sy: d.scout?.y ?? 0 });
      } catch (e) {
        rec.errors.push(String(e));
      }
    };
    requestAnimationFrame(tick);
    document.addEventListener(
      'click',
      (e) => {
        const hit = (e.target as Element | null)?.closest('[data-testid]');
        const id = hit?.getAttribute('data-testid');
        if (id && shortcuts.includes(id)) rec.shortcutClicks.push(id);
      },
      true,
    );
  }, SHORTCUTS);
}

type ScoutReport = { frames: number; far: number; relocations: number };
type MovementReport = {
  jumps: string[];
  walked: Record<string, number>;
  /** Per map: sampled frames, frames with Scout over SCOUT_FAR_PX away, and Scout relocations. */
  scout: Record<string, ScoutReport>;
  shortcutClicks: string[];
  errors: string[];
};

const SCOUT_FAR_PX = 200;
/** Scout's catch-up speed (205 px/s) over a 50 ms frame is ~10 px; a bigger step is a relocation. */
const SCOUT_RELOCATION_PX = 40;

/** Reads and clears the recording: teleport-sized jumps, distance walked per map, shortcut clicks. */
async function readMovement(page: Page): Promise<MovementReport> {
  // Let the recorder sample the latest frames before reading.
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  const rec = await page.evaluate(() => {
    const r = window.__TRAVERSAL__!;
    const copy = { samples: r.samples.slice(), shortcutClicks: r.shortcutClicks.slice(), errors: r.errors.slice() };
    r.samples.length = 0;
    r.shortcutClicks.length = 0;
    r.errors.length = 0;
    return copy;
  });
  const walked: Record<string, number> = {};
  const jumps: string[] = [];
  const scout: Record<string, ScoutReport> = {};
  let lastChange = -Infinity;
  for (let i = 1; i < rec.samples.length; i++) {
    const a = rec.samples[i - 1]!;
    const b = rec.samples[i]!;
    // Location (store) and scene restart (Phaser) can land a frame or two apart.
    if (a.loc !== b.loc || a.scenes !== b.scenes) lastChange = i;
    // (0, 0) is the diagnostics default before the scene places the player; every map is
    // walled at its edges, so it is never a real position.
    if (a.x === 0 && a.y === 0) lastChange = i;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (i - lastChange <= 5) continue;
    if (d > MAX_STEP_PX) jumps.push(`${b.loc}: (${a.x},${a.y}) → (${b.x},${b.y}) = ${d.toFixed(1)} px`);
    walked[b.loc] = (walked[b.loc] ?? 0) + d;
    const sc = (scout[b.loc] ??= { frames: 0, far: 0, relocations: 0 });
    sc.frames++;
    if (Math.hypot(b.sx - b.x, b.sy - b.y) > SCOUT_FAR_PX) sc.far++;
    if (Math.hypot(b.sx - a.sx, b.sy - a.sy) > SCOUT_RELOCATION_PX) sc.relocations++;
  }
  return { jumps, walked, scout, shortcutClicks: rec.shortcutClicks, errors: rec.errors };
}

/** Holds a movement key until the player passes a coordinate (or stops moving against a wall). */
async function holdKeyUntil(page: Page, key: string, reached: (p: { x: number; y: number }) => boolean) {
  await page.keyboard.down(key);
  try {
    const start = (await diag(page)).player;
    let prev = start;
    let still = 0;
    for (let i = 0; i < 200 && !reached(prev); i++) {
      await page.waitForTimeout(50);
      const p = (await diag(page)).player;
      still = p.x === prev.x && p.y === prev.y ? still + 1 : 0;
      prev = p;
      // Stop once the player has moved and then stalled against a wall.
      if (still >= 4 && (p.x !== start.x || p.y !== start.y)) break;
    }
    expect(prev, `holding ${key} did not move the player`).not.toEqual(start);
  } finally {
    await page.keyboard.up(key);
  }
}

/** Click-to-move onto open ground, wait for arrival, then interact with the E key. */
async function walkToAndInteract(page: Page, x: number, y: number) {
  await clickAndArrive(page, x, y, { x, y });
  await page.keyboard.press('KeyE');
}

/** Click an object: the player walks to its approach point and interacts on arrival (GUG-001). */
async function clickObject(page: Page, x: number, y: number) {
  await clickAndArrive(page, x, y);
}

async function closePanel(page: Page) {
  await page.keyboard.press('Escape');
}

async function travelFromNavigationPanel(page: Page, destination: 'canyon' | 'observatory' | 'ranch', name: string) {
  await expect(page.getByTestId(`travel-${destination}`)).toBeEnabled();
  const before = (await diag(page)).player;
  await page.getByTestId(`travel-${destination}`).click();
  await expect(page.getByTestId('hud-location')).toHaveText(name);
  // The HUD updates before Phaser restarts the scene. Clicking in that gap converts world points
  // with the previous map's camera (seen on Linux WebKit), so wait until the new scene has placed
  // the player at its arrival point, then for its camera to settle.
  await expect
    .poll(async () => {
      const { player } = await diag(page);
      return player.x !== before.x || player.y !== before.y;
    })
    .toBe(true);
  await waitForSceneReady(page);
}

async function playRanchToCanyon(page: Page) {
  // Beat 1: keyboard walk from the yard spawn (608, 544) to the radio approach (536, 336).
  await holdKeyUntil(page, 'KeyA', (p) => p.x <= 536);
  await holdKeyUntil(page, 'KeyW', (p) => p.y <= 336);
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('dialogue-ranch-radio-arrival')).toBeVisible();
  await page.getByTestId('dialogue-action-btn').click();

  // Beat 2: tune and identify the beacon.
  await expect(page.getByTestId('radio-panel')).toBeVisible();
  await page.getByTestId('radio-numeric-input').fill('7113000');
  await page.getByTestId('radio-tune-btn').click();
  await page.getByTestId('radio-identify-btn').click();
  await expect(page.getByTestId('radio-feedback')).toContainText('Signal identified');
  await closePanel(page);

  // Beat 3: click the locker; the player walks over and it opens on arrival.
  await clickObject(page, 684, 304);
  await expect(page.getByTestId('locker-panel')).toBeVisible();
  await page.getByTestId('collect-ranch-locker-kit').click();
  await page.getByTestId('collect-ranch-locker-fuse').click();
  await closePanel(page);

  // Beat 4: walk down-east from the porch (bringing the ramp into the 1.5x view without clicking the bottom HUD prompt), then board with E.
  await clickAndArrive(page, 820, 440, { x: 820, y: 440 });
  await walkToAndInteract(page, 1002, 628);
  await travelFromNavigationPanel(page, 'canyon', 'Redshift Badlands');
}

async function playCanyonToObservatory(page: Page) {
  // Beat 5: the three survey posts, reached on foot around the mesas.
  const posts: [string, number, number][] = [
    ['survey-post-north', 464, 224],
    ['survey-post-ridge', 848, 504],
    ['survey-post-basin', 632, 800],
  ];
  for (const [postId, x, y] of posts) {
    await clickObject(page, x, y);
    await expect(page.getByTestId('survey-panel')).toBeVisible();
    await page.getByTestId(`sample-${postId}`).click();
    await closePanel(page);
  }

  // Beat 6: the buried cable, out of view from the basin, so walk north of the Iron Wall first.
  await clickAndArrive(page, 1000, 400, { x: 1000, y: 400 });
  await clickObject(page, 1088, 224);
  await expect(page.getByTestId('dialogue-buried-cable-investigate')).toBeVisible();
  await page.getByTestId('dialogue-action-btn').click();

  // The observatory gate at the far east of the canyon leads inside. Using it changes map at
  // once, and the scene restart resets navigation, so wait for the new location, not 'arrived'.
  await clickWorld(page, 1360, 224);
  await expect(page.getByTestId('hud-location')).toHaveText('Redshift Observatory', { timeout: 20_000 });
}

async function playObservatoryToDecision(page: Page) {
  // Beat 7: power junction (fails without parts), salvage crate, then repair.
  await walkToAndInteract(page, 184, 496);
  await expect(page.getByTestId('power-panel')).toBeVisible();
  await page.getByTestId('close-switch-btn').click();
  await expect(page.getByTestId('power-feedback')).toContainText('Breaker tripped');
  await closePanel(page);

  await walkToAndInteract(page, 184, 368);
  await expect(page.getByTestId('hud-banner')).toContainText('replacement cable');

  await walkToAndInteract(page, 184, 496);
  await page.getByTestId('install-fuse-btn').click();
  await page.getByTestId('install-cable-btn').click();
  await page.getByTestId('close-switch-btn').click();
  await expect(page.getByTestId('power-feedback')).toContainText('Main breaker closed');
  await closePanel(page);

  // Beat 8: relay rack.
  await walkToAndInteract(page, 760, 416);
  await expect(page.getByTestId('relay-panel')).toBeVisible();
  await page.getByTestId('inspect-channel-B').click();
  await page.getByTestId('relay-confirm-btn').click();
  await expect(page.getByTestId('relay-feedback')).toContainText('Channel B');
  await closePanel(page);

  // Beat 9: telemetry console.
  await clickObject(page, 480, 304);
  await expect(page.getByTestId('observatory-console-panel')).toBeVisible();
  await page.getByTestId('frag-1-up').click();
  await page.getByTestId('frag-1-up').click();
  await page.getByTestId('decode-confirm-btn').click();
}

async function returnHomeAndFinish(page: Page) {
  // Walk back to the observatory exit and fly home.
  await clickObject(page, 480, 680);
  await travelFromNavigationPanel(page, 'ranch', 'Standing Wave Ranch');

  // Beat 11: walk down the southern trail toward the workshop and install the upgrade.
  await clickAndArrive(page, 540, 660);
  await walkToAndInteract(page, 456, 752);
  await expect(page.getByTestId('workshop-panel')).toBeVisible();
  await page.getByTestId('install-upgrade-btn').click();
  await expect(page.getByTestId('ending-panel')).toBeVisible();
}

for (const decision of ['reconnect', 'isolate'] as const) {
  test(`physical traversal: ${decision} ending through all three maps without shortcuts`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await installRecorder(page);
    await autoDismissStoryPanels(page);
    await startNewGame(page);
    await waitForSceneReady(page);

    await playRanchToCanyon(page);
    await playCanyonToObservatory(page);
    await playObservatoryToDecision(page);

    await page.getByTestId(`decision-${decision}-btn`).click();
    await expect(page.getByTestId('decision-committed')).toContainText(
      decision === 'reconnect' ? 'Meridian Line Reconnected' : 'Station Isolated',
    );
    await closePanel(page);
    await returnHomeAndFinish(page);

    await expect(page.getByTestId('ending-panel')).toContainText(
      decision === 'reconnect' ? 'COPPER MERIDIAN: ONLINE' : 'LOCAL RECORDING PRESERVED',
    );
    const { jumps, walked, scout, shortcutClicks, errors: recorderErrors } = await readMovement(page);
    expect(recorderErrors).toEqual([]);
    expect(shortcutClicks, 'HUD travel shortcuts were used').toEqual([]);
    expect(jumps, 'player position jumped without walking').toEqual([]);
    console.log(`[GUG-004] ${decision}: walked ${JSON.stringify(Object.fromEntries(Object.entries(walked).map(([k, v]) => [k, Math.round(v)])))} px`);
    // Every map was crossed on foot, not just entered.
    expect(walked.ranch ?? 0).toBeGreaterThan(800);
    expect(walked.canyon ?? 0).toBeGreaterThan(2000);
    expect(walked.observatory ?? 0).toBeGreaterThan(1200);

    // GUG-011: Scout kept up on foot on every map.
    console.log(`[GUG-011] ${decision}: Scout ${JSON.stringify(scout)}`);
    for (const map of ['ranch', 'canyon', 'observatory']) {
      const s = scout[map]!;
      expect(s.far / s.frames, `${map}: share of frames Scout was over ${SCOUT_FAR_PX} px away`).toBeLessThan(0.1);
      expect(s.relocations, `${map}: Scout relocations`).toBeLessThanOrEqual(3);
    }

    const final = await diag(page);
    expect(final.location).toBe('ranch');
    expect(final.scout, 'Scout diagnostics').toBeDefined();
    expect(Math.hypot(final.scout!.x - final.player.x, final.scout!.y - final.player.y), 'Scout ends at her side').toBeLessThan(80);
    expect(errors).toEqual([]);
  });
}

test('control: the movement monitor detects a landmark teleport and a HUD shortcut', async ({ page }) => {
  await installRecorder(page);
  await startNewGame(page); // landmark travel defaults to Direct, the teleport this suite forbids
  await waitForSceneReady(page);
  await page.getByTestId('hud-landmarks-btn').click();
  await page.getByTestId('landmark-go-ranch-locker').click();
  await expect(page.getByTestId('locker-panel')).toBeVisible();
  const { jumps, shortcutClicks } = await readMovement(page);
  expect(shortcutClicks).toEqual(['hud-landmarks-btn']);
  expect(jumps).toHaveLength(1);
  expect(jumps[0]).toMatch(/^ranch: \(608,544\) → \(684,336\)/);
});
