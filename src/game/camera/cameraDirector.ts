import Phaser from 'phaser';
import type { Location, Position } from '../../domain/index.ts';
import type { GameSettings } from '../../persistence/settingsRepository.ts';
import type { WorldMapDefinition } from '../../world/index.ts';
import { EXPLORATION_ZOOM, RANCH_BASE_FOLLOW_OFFSET_Y, overviewAvailable, overviewZoom, ranchFollowOffset } from './cameraModes.ts';

export interface CameraDirectorHost {
  readonly location: Location;
  readonly world: WorldMapDefinition;
  settings(): GameSettings;
  /** Shows the backdrop drawn beyond the map edge in Overview. */
  setOverviewBackdrop(visible: boolean): void;
}

/**
 * The three-mode camera: Exploration (follow), ranch Inspection (follow biased toward a nearby
 * landmark) and Overview (whole map, fitted to the viewport). Eases between them, or snaps with
 * reduced motion.
 */
export class CameraDirector {
  private targetZoom: number;
  private overviewTargetScroll = { x: 0, y: 0 };
  private followTarget: Phaser.GameObjects.GameObject | null = null;
  private listening = false;
  private readonly onResize = (): void => {
    if (this.overviewActive) this.apply(true);
  };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: CameraDirectorHost,
  ) {
    this.targetZoom = this.desiredZoom();
  }

  get overviewActive(): boolean {
    return overviewAvailable(this.host.location) && this.host.settings().cameraView === 'overview';
  }

  /** Starts following the player, sets the backdrop colour and listens for resizes. */
  attach(followTarget: Phaser.GameObjects.GameObject): void {
    this.followTarget = followTarget;
    // Warm outer desert sand outside the ranch perimeter and muted terracotta beyond the Badlands rim.
    const { location, world } = this.host;
    this.scene.cameras.main.setBackgroundColor(location === 'ranch' ? '#C7A579' : location === 'canyon' ? '#BC7C5E' : world.terrain.palette.cliff);
    this.apply(true);
    this.scene.scale.on(Phaser.Scale.Events.RESIZE, this.onResize);
    this.listening = true;
  }

  /** Safe to call twice (scene shutdown, then destroy). */
  detach(): void {
    if (!this.listening) return;
    this.listening = false;
    this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.onResize);
    this.followTarget = null;
  }

  /** Applies the current camera view setting; `instant` (or reduced motion) skips the easing. */
  apply(instant: boolean): void {
    const cam = this.scene.cameras?.main;
    if (!cam) return;
    const { width: worldW, height: worldH } = this.host.world.bounds;
    const reducedMotion = this.host.settings().reducedMotion;
    this.targetZoom = this.desiredZoom();
    const overview = this.overviewActive;
    this.host.setOverviewBackdrop(overview);

    if (overview) {
      cam.stopFollow();
      cam.removeBounds();
      // Centre the full map slightly below the compact top HUD bar so no landmark overlaps or clips.
      this.overviewTargetScroll = {
        x: worldW * 0.5 - cam.width * 0.5,
        y: worldH * 0.5 - 28 - cam.height * 0.5,
      };
      if (instant || reducedMotion) {
        cam.setZoom(this.targetZoom);
        cam.setScroll(this.overviewTargetScroll.x, this.overviewTargetScroll.y);
      }
    } else {
      cam.setBounds(0, 0, worldW, worldH);
      if (this.followTarget) cam.startFollow(this.followTarget, true, 0.11, 0.11);
      cam.setFollowOffset(0, this.host.location === 'ranch' ? RANCH_BASE_FOLLOW_OFFSET_Y : 0);
      if (instant || reducedMotion) cam.setZoom(this.targetZoom);
    }
  }

  /** Per-frame easing toward the target zoom, the Overview scroll or the ranch follow offset. */
  update(dt: number, reducedMotion: boolean, player: Position, nearby: Position | null): void {
    const cam = this.scene.cameras.main;
    const lerp = Math.min(1, dt * 8);
    if (Math.abs(cam.zoom - this.targetZoom) > 0.002) {
      cam.setZoom(reducedMotion ? this.targetZoom : Phaser.Math.Linear(cam.zoom, this.targetZoom, lerp));
    } else if (cam.zoom !== this.targetZoom) {
      cam.setZoom(this.targetZoom);
    }

    if (this.overviewActive) {
      const target = this.overviewTargetScroll;
      const dx = Math.abs(cam.scrollX - target.x);
      const dy = Math.abs(cam.scrollY - target.y);
      if (reducedMotion || (dx < 0.25 && dy < 0.25)) {
        cam.setScroll(target.x, target.y);
      } else {
        cam.setScroll(Phaser.Math.Linear(cam.scrollX, target.x, lerp), Phaser.Math.Linear(cam.scrollY, target.y, lerp));
      }
    } else if (this.host.location === 'ranch') {
      const target = ranchFollowOffset(player, nearby);
      const ox = Math.abs(cam.followOffset.x - target.x);
      const oy = Math.abs(cam.followOffset.y - target.y);
      if (reducedMotion || (ox < 0.15 && oy < 0.15)) {
        cam.setFollowOffset(target.x, target.y);
      } else {
        const t = Math.min(1, dt * 6);
        cam.setFollowOffset(Phaser.Math.Linear(cam.followOffset.x, target.x, t), Phaser.Math.Linear(cam.followOffset.y, target.y, t));
      }
    }
  }

  private desiredZoom(): number {
    const location = this.host.location;
    if (this.host.settings().cameraView === 'overview' && overviewAvailable(location)) {
      const cam = this.scene.cameras?.main;
      const { width, height } = this.host.world.bounds;
      return overviewZoom(cam?.width ?? 1280, cam?.height ?? 720, width, height);
    }
    return EXPLORATION_ZOOM[location] ?? 1;
  }
}
