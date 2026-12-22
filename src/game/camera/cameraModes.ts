import type { Position } from '../../domain/index.ts';
import type { GameSettings } from '../../persistence/settingsRepository.ts';
import type { CameraProfile } from '../../world/index.ts';

/** Camera rules, Phaser-free (CameraDirector applies them). */

/** Same as Phaser.Math.Clamp. */
const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

/** Inspection maps (the ranch) keep her below centre so the top HUD never covers what is ahead. */
export const RANCH_BASE_FOLLOW_OFFSET_Y = 38;
const MIN_OVERVIEW_ZOOM = 0.45;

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
