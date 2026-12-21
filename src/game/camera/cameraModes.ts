import type { Location, Position } from '../../domain/index.ts';
import type { GameSettings } from '../../persistence/settingsRepository.ts';

/** Camera rules, Phaser-free (CameraDirector applies them). */

/** Same as Phaser.Math.Clamp. */
const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

/** Ranch Exploration keeps her below centre so the top HUD never covers what is ahead. */
export const RANCH_BASE_FOLLOW_OFFSET_Y = 38;
export const EXPLORATION_ZOOM: Partial<Record<Location, number>> = { ranch: 1.5, canyon: 1 };
const MIN_OVERVIEW_ZOOM = 0.45;

export type CameraMode = 'overview' | 'inspection' | 'exploration';

/** Overview exists on the ranch and in the canyon. */
export function overviewAvailable(location: Location): boolean {
  return location === 'ranch' || location === 'canyon';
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

/** What the diagnostics report: Overview, ranch Inspection (near a landmark), or Exploration. */
export function cameraModeFor(location: Location, settings: GameSettings, nearby: boolean): CameraMode {
  if (overviewAvailable(location) && settings.cameraView === 'overview') return 'overview';
  return location === 'ranch' && nearby ? 'inspection' : 'exploration';
}
