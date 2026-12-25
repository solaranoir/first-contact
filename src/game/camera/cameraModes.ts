import type { Position } from '../../domain/index.ts';
import type { GameSettings } from '../../persistence/settingsRepository.ts';
import type { CameraProfile } from '../../world/index.ts';

/** Camera rules, Phaser-free (CameraDirector applies them). */

/** Same as Phaser.Math.Clamp. */
const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

/** Inspection maps (the ranch) keep her below centre so the top HUD never covers what is ahead. */
export const RANCH_BASE_FOLLOW_OFFSET_Y = 38;
const MIN_OVERVIEW_ZOOM = 0.45;
/** GUG-068: the closest the following camera ever gets, so sprites stay readable, not blurred blocks. */
export const MAX_FOLLOW_ZOOM = 2.5;

/**
 * GUG-068: the smallest zoom at which the view fits inside the map in both directions, so nothing
 * beyond the map's edge (no backdrop, no unpainted area) is ever shown while following the player.
 */
export function coverZoom(viewW: number, viewH: number, worldW: number, worldH: number): number {
  return Math.max(viewW / worldW, viewH / worldH);
}

/**
 * GUG-068: the following camera's zoom: the map's own zoom times the player's choice, capped at
 * MAX_FOLLOW_ZOOM. Zooming out stops at coverZoom, so the view never leaves the map, or at the
 * map's designed zoom where that is already wider (a map smaller than the window, such as the
 * observatory in a large window, keeps its authored framing; zoom never shows more than it does).
 */
export function followZoom(mapZoom: number, choice: number, viewW: number, viewH: number, worldW: number, worldH: number): number {
  const floor = Math.min(mapZoom, coverZoom(viewW, viewH, worldW, worldH));
  return Math.max(floor, Math.min(MAX_FOLLOW_ZOOM, mapZoom * choice));
}

/** GUG-068: the next zoom step in or out, staying at the ends. */
export function steppedZoom<T extends number>(steps: readonly T[], current: number, direction: 1 | -1): T {
  const i = steps.indexOf(current as T);
  const from = i === -1 ? steps.indexOf(1 as T) : i;
  return steps[Math.max(0, Math.min(steps.length - 1, from + direction))]!;
}

export type CameraMode = 'overview' | 'inspection' | 'exploration';

/** Overview exists where the map's camera profile offers it (the ranch and the canyon). */
export function overviewAvailable(camera: CameraProfile): boolean {
  return camera.overview;
}

/** HUD-safe fit zoom so every landmark stays unclipped in Overview. */
export function overviewZoom(viewW: number, viewH: number, worldW: number, worldH: number): number {
  const fitW = (viewW - 24) / worldW;
  const fitH = (viewH - 92) / worldH;
  return Math.max(MIN_OVERVIEW_ZOOM, Math.min(1, fitW, fitH));
}

/** Ranch Inspection: bias the follow offset a quarter of the way toward a nearby landmark. */
export function ranchFollowOffset(player: Position, nearby: Position | null): Position {
  return {
    x: nearby ? clamp((player.x - nearby.x) * 0.25, -48, 48) : 0,
    y: RANCH_BASE_FOLLOW_OFFSET_Y + (nearby ? clamp((player.y - nearby.y) * 0.25, -36, 36) : 0),
  };
}

/** What the diagnostics report: Overview, Inspection (near a landmark, where offered), or Exploration. */
export function cameraModeFor(camera: CameraProfile, settings: GameSettings, nearby: boolean): CameraMode {
  if (overviewAvailable(camera) && settings.cameraView === 'overview') return 'overview';
  return camera.inspection && nearby ? 'inspection' : 'exploration';
}
