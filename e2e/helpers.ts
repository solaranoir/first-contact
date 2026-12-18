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
  dogTexture?: string;
};

export async function diag(page: Page): Promise<Diagnostics> {
  const d = await page.evaluate(() => window.__GUG_DIAGNOSTICS__?.());
  if (!d) throw new Error('diagnostics unavailable');
  return d;
}

/** Waits for the follow camera to settle, so world→screen conversion is stable. */
export async function settleCamera(page: Page) {
  let prev = await diag(page);
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(120);
    const next = await diag(page);
    if (
      next.camera.scrollX === prev.camera.scrollX &&
      next.camera.scrollY === prev.camera.scrollY &&
      Math.abs(next.camera.zoom - prev.camera.zoom) < 0.001
    ) {
      return;
    }
    prev = next;
  }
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

/** Waits until the scene has placed the player (diagnostics report (0, 0) until then) and the camera settles. */
export async function waitForSceneReady(page: Page) {
  await expect
    .poll(async () => {
      const { player } = await diag(page);
      return player.x !== 0 || player.y !== 0;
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
