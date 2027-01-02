import { expect, type Page } from '@playwright/test';

/** Shared e2e helpers for driving the Phaser world through the diagnostics bridge. */

export type Diagnostics = {
  location: string;
  player: { x: number; y: number };
  camera: {
    scrollX: number;
    scrollY: number;
    zoom: number;
    worldViewX?: number;
    worldViewY?: number;
    worldViewWidth?: number;
    worldViewHeight?: number;
  };
  navigationPhase: string;
  cameraMode?: string;
  playerTexture?: string;
  /** GUG-042: the cowgirl's clip and frame, and whether the animation strips are drawing her. */
  playerAnimation?: { clip: string; frame: number; animated: boolean };
  dogTexture?: string;
  /** GUG-043: Scout's clip and frame, and whether the animation strips are drawing him. */
  scoutAnimation?: { clip: string; frame: number; animated: boolean };
  /** Scout's position and follow mode (GUG-011). */
  scout?: { x: number; y: number; mode: string };
  frame: number;
  /** GUG-053: time-of-day lighting. */
  lighting?: { time: string; washColor?: number; washAlpha?: number; markersLifted?: boolean; glowBoost?: number };
  /** GUG-052: atmospheric animation counts. */
  atmosphere?: { glows: number; glowsShown: number; machinery: string[]; spins: number; sway: number; motes: number; wisps: number; still: boolean; moteSample: { x: number; y: number } | null };
  /** GUG-015: decoded texture memory held now. */
  textureMemory?: {
    bytes: number;
    textures: number;
    canvasBytes: number;
    largest: { key: string; kind: 'image' | 'canvas'; width: number; height: number; bytes: number }[];
  };
};

export async function diag(page: Page): Promise<Diagnostics> {
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  if (!d) throw new Error('diagnostics unavailable');
  return d;
}

/** Frames the camera must hold still before it counts as settled. */
const SETTLE_FRAMES = 3;

/**
 * Waits for the follow camera to settle, so world→screen conversion is stable. Stillness is
 * measured in rendered frames, not wall time: CI WebKit runs at a few frames per second, so four
 * identical readings over 150 ms could all fall inside one frame while the camera was still
 * catching up, and the click then landed ~5 units off (PR #115 trace). Easing in at that frame
 * rate can take several seconds, hence the 15 s budget.
 */
export async function settleCamera(page: Page) {
  let prev = await diag(page);
  for (let i = 0; i < 250; i++) {
    await page.waitForTimeout(60);
    const next = await diag(page);
    const same =
      next.camera.scrollX === prev.camera.scrollX &&
      next.camera.scrollY === prev.camera.scrollY &&
      Math.abs(next.camera.zoom - prev.camera.zoom) < 0.001;
    if (!same) {
      prev = next;
      continue;
    }
    if (next.frame - prev.frame >= SETTLE_FRAMES) return;
    // Unchanged, but too few frames drawn to tell: keep the earlier sample and wait longer.
  }
  // As before, give up quietly (after ~15 s); the click's own arrival check reports any miss.
}

export async function clickWorld(page: Page, x: number, y: number) {
  await settleCamera(page);
  const { camera } = await diag(page);
  const box = await page.locator('.phaser-host canvas').boundingBox();
  if (!box) throw new Error('canvas not found');
  const vx = camera.worldViewX ?? camera.scrollX;
  const vy = camera.worldViewY ?? camera.scrollY;
  const sx = box.x + (x - vx) * camera.zoom;
  const sy = box.y + (y - vy) * camera.zoom;
  // A world point off-screen or under the HUD would click something else; fail loudly instead.
  const onCanvas = await page.evaluate(([px, py]) => document.elementFromPoint(px!, py!)?.tagName === 'CANVAS', [sx, sy]);
  if (!onCanvas) throw new Error(`world point (${x}, ${y}) is not clickable on screen (${Math.round(sx)}, ${Math.round(sy)}); walk closer first`);
  await page.mouse.click(sx, sy);
}

export async function waitForPhase(page: Page, phase: string, timeout = 15_000) {
  await expect.poll(async () => (await diag(page)).navigationPhase, { timeout }).toBe(phase);
}

export async function startNewGame(page: Page, settings?: Record<string, unknown>) {
  await page.goto('/');
  await page.evaluate((s) => {
    localStorage.clear();
    if (s) localStorage.setItem('gug.settings.v1', JSON.stringify(s));
  }, settings ?? null);
  await page.reload();
  await page.getByTestId('new-game-btn').click();
  await page.getByTestId('begin-expedition-btn').click();
  await expect(page.getByTestId('hud-location')).toHaveText('Standing Wave Ranch');
}

/**
 * GUG-054: story moments pop up on their own as a playthrough reaches them. Long journeys that
 * aren't about the story dismiss each one as it appears (the story specs assert on them instead).
 */
export async function autoDismissStoryPanels(page: Page) {
  await page.addLocatorHandler(page.getByTestId('story-panel'), async () => {
    await page.getByTestId('story-continue-btn').click();
  });
}

/** Waits until the scene has placed the player and built its sprite (diagnostics report (0, 0) and no texture until then), and the camera settles. */
export async function waitForSceneReady(page: Page) {
  // The scene sets the player position in init(), before create() builds the sprites. Wait for the
  // sprite too: on slow WebKit a check right after a scene (re)start otherwise reads no texture.
  await expect
    .poll(async () => {
      const { player, playerTexture } = await diag(page);
      return (player.x !== 0 || player.y !== 0) && !!playerTexture;
    })
    .toBe(true);
  await settleCamera(page);
}

/**
 * Clicks a world point and waits for the route *it* starts to arrive. A bare
 * waitForPhase('arrived') can read the previous route's 'arrived' when the click is processed a
 * frame late (seen on WebKit), so this also requires the player to have moved since the click,
 * and, when `target` is given, to be standing on it.
 */
export async function clickAndArrive(page: Page, x: number, y: number, target?: { x: number; y: number }, timeout = 20_000) {
  const start = (await diag(page)).player;
  await clickWorld(page, x, y);
  let last = '';
  try {
    await expect
      .poll(
        async () => {
          const d = await diag(page);
          const moved = d.player.x !== start.x || d.player.y !== start.y;
          const onTarget = !target || Math.hypot(d.player.x - target.x, d.player.y - target.y) < 2;
          last = `phase=${d.navigationPhase} player=(${d.player.x.toFixed(1)},${d.player.y.toFixed(1)}) start=(${start.x},${start.y}) camera=(${d.camera.scrollX.toFixed(1)},${d.camera.scrollY.toFixed(1)})`;
          return d.navigationPhase === 'arrived' && moved && onTarget;
        },
        { timeout },
      )
      .toBe(true);
  } catch (e) {
    // Say what the world looked like, so a CI log alone explains the failure.
    const banner = await page.getByTestId('hud-banner').textContent().catch(() => null);
    throw new Error(`clickAndArrive(${x}, ${y}${target ? `, target ${target.x},${target.y}` : ''}) never arrived: ${last}; banner=${JSON.stringify(banner)}`, { cause: e });
  }
}
