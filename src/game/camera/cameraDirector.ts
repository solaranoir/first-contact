import Phaser from 'phaser';
import type { Location, Position } from '../../domain/index.ts';
import type { GameSettings } from '../../persistence/settingsRepository.ts';
import type { WorldMapDefinition } from '../../world/index.ts';
import { RANCH_BASE_FOLLOW_OFFSET_Y, followZoom, overviewAvailable, overviewZoom, ranchFollowOffset } from './cameraModes.ts';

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
    if (this.overviewActive) {
      this.apply(true);
      return;
    }
    // GUG-068: a larger window may need a closer zoom so the view still fits inside the map.
    this.targetZoom = this.desiredZoom();
    this.scene.cameras?.main?.setZoom(this.targetZoom);
  };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: CameraDirectorHost,
  ) {
    this.targetZoom = this.desiredZoom();
  }

  get overviewActive(): boolean {
    return overviewAvailable(this.host.world.camera) && this.host.settings().cameraView === 'overview';
  }

  /** Starts following the player, sets the backdrop colour and listens for resizes. */
  attach(followTarget: Phaser.GameObjects.GameObject): void {
    this.followTarget = followTarget;
    // The map's backdrop beyond its edge (sand at the ranch, terracotta past the Badlands rim), else its cliff colour.
    const { world } = this.host;
    this.scene.cameras.main.setBackgroundColor(world.camera.backdrop ?? world.terrain.palette.cliff);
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
    } else if (worldW * this.targetZoom <= cam.width && worldH * this.targetZoom <= cam.height) {
      // A map that fits the window whole (the Wayfarer's cabin): centred, not followed, and the
      // backdrop fills the rest. Phaser would pin it to the top-left corner.
      cam.stopFollow();
      cam.removeBounds();
      cam.centerOn(worldW / 2, worldH / 2);
      if (instant || reducedMotion) cam.setZoom(this.targetZoom);
    } else {
      cam.setBounds(0, 0, worldW, worldH);
      if (this.followTarget) cam.startFollow(this.followTarget, true, 0.11, 0.11);
      cam.setFollowOffset(0, this.host.world.camera.inspection ? RANCH_BASE_FOLLOW_OFFSET_Y : 0);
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
    } else if (this.host.world.camera.inspection) {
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
    const camera = this.host.world.camera;
    if (this.host.settings().cameraView === 'overview' && overviewAvailable(camera)) {
      const cam = this.scene.cameras?.main;
      const { width, height } = this.host.world.bounds;
      return overviewZoom(cam?.width ?? 1280, cam?.height ?? 720, width, height);
    }
    const cam = this.scene.cameras?.main;
    const { width, height } = this.host.world.bounds;
    return followZoom(camera.explorationZoom, this.host.settings().cameraZoom, cam?.width ?? 1280, cam?.height ?? 720, width, height);
  }

  /** GUG-068: the zoom the camera is easing toward. */
  get zoomTarget(): number {
    return this.targetZoom;
  }
}
