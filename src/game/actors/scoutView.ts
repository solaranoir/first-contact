import Phaser from 'phaser';
import type { Position } from '../../domain/index.ts';
import { PROMPT_DEPTH, actorDepth } from '../../world/index.ts';
import {
  SCOUT_CELL,
  SCOUT_ANIM_ORIGIN_Y,
  clipDirection,
  scoutAnimAssetId,
  scoutClipFrames,
  type ScoutClip,
} from '../../content/assets/scoutAnimation.ts';
import { stepScoutMotion } from './characterMotion.ts';
import { SCOUT_STANDING, stepScoutAnimation, type ScoutAnimation } from './scoutAnimation.ts';
import type { Facing } from './facing.ts';

/** Approved R3 Scout Brittany spaniel (72x56 @2x -> 36x28 world units). */
const SCOUT_DISPLAY = { width: 36, height: 28 } as const;
const ART_ORIGIN_Y = 0.92;
const FALLBACK_ORIGIN_Y = 0.7;
/** Procedural fallback texture (src/game/sprites.ts). */
const FALLBACK_KEY = 'dog-scout';
/** Cross-fade when he is relocated after getting stuck or separated (GUG-011). */
const RELOCATE_FADE_MS = 220;

/** Scout's R3 files still use view names (GUG-041 owns their rename). */
const SCOUT_VIEW: Record<Facing, string> = { south: 'front', east: 'right', north: 'back', west: 'left' };

/** Every Scout texture id, for the scene's preload. */
export const SCOUT_ASSET_IDS: readonly string[] = ['art.scout-front', 'art.scout-right', 'art.scout-back', 'art.scout-left'];

/**
 * Draws Scout: R3 sprite for his facing (procedural sprite if the art is missing), contact
 * shadow, Overview locator ring and restrained motion. Behaviour is in companion/scoutCompanion.ts and scoutFollower.ts.
 */
export class ScoutView {
  private sprite: Phaser.GameObjects.Image | null = null;
  private shadow: Phaser.GameObjects.Ellipse | null = null;
  private locator: Phaser.GameObjects.Arc | null = null;
  private facing: Facing;
  private usingArt = false;
  private clock = 0;
  /** GUG-043: frame animation, drawn from the strips when they are loaded. */
  private anim: ScoutAnimation = SCOUT_STANDING;
  private animated = false;
  private lastPos: Position | null = null;
  private pendingExcite = false;

  constructor(
    private readonly scene: Phaser.Scene,
    facing: Facing,
  ) {
    this.facing = facing;
  }

  /** The static sprite's key (art.scout-<view>), also while the animation strips draw him. */
  get textureKey(): string {
    if (this.animated) return `art.scout-${SCOUT_VIEW[this.facing]}`;
    return this.sprite?.texture?.key ?? '';
  }

  /** What the animation is showing now (diagnostics and tests). */
  get animation(): { clip: ScoutClip; frame: number; animated: boolean } {
    return { clip: this.anim.clip, frame: this.anim.frame, animated: this.animated };
  }

  /** GUG-043: the player used something nearby; he gets excited the next time he is standing. */
  excite(): void {
    this.pendingExcite = true;
  }

  createShadow(pos: Position): void {
    this.shadow = this.scene.add.ellipse(pos.x + 2, pos.y + 1, 24, 7, 0x1c1712, 0.22).setDepth(actorDepth(pos.y) - 1);
  }

  createSprite(pos: Position): void {
    this.lastPos = pos;
    const tex = this.resolveTexture();
    this.usingArt = tex.isArt;
    this.sprite = this.scene.add
      .image(pos.x, pos.y, tex.key)
      .setDepth(actorDepth(pos.y))
      .setOrigin(0.5, tex.isArt ? ART_ORIGIN_Y : FALLBACK_ORIGIN_Y);
    if (tex.isArt) this.sprite.setDisplaySize(SCOUT_DISPLAY.width, SCOUT_DISPLAY.height);
  }

  createLocator(pos: Position): void {
    this.locator = this.scene.add
      .circle(pos.x, pos.y - 10, 15, 0xd6a050, 0.14)
      .setStrokeStyle(2, 0xe6b86e, 0.85)
      .setDepth(PROMPT_DEPTH - 2)
      .setVisible(false);
  }

  /** Turns to a facing; swaps the texture only when it changed. */
  face(facing: Facing): void {
    if (facing === this.facing) return;
    this.facing = facing;
    if (!this.sprite) return;
    if (this.animated) return; // the strips choose the view each frame
    const tex = this.resolveTexture();
    this.usingArt = tex.isArt;
    if (this.sprite.texture.key !== tex.key) {
      this.sprite.setTexture(tex.key);
      this.sprite.setOrigin(0.5, tex.isArt ? ART_ORIGIN_Y : FALLBACK_ORIGIN_Y);
      if (tex.isArt) this.sprite.setDisplaySize(SCOUT_DISPLAY.width, SCOUT_DISPLAY.height);
      else this.sprite.setScale(1, 1);
    }
  }

  /** Puts him at a position at rest (direct landmark travel), without advancing motion. */
  place(pos: Position): void {
    this.lastPos = pos; // a jump is not a trot
    this.sprite?.setPosition(pos.x, pos.y).setDepth(actorDepth(pos.y));
    this.shadow?.setPosition(pos.x + 2, pos.y + 1).setDepth(actorDepth(pos.y) - 1);
  }

  /** Per-frame draw. The procedural fallback has one side view, mirrored toward the player. */
  render(pos: Position, moved: boolean, player: Position, dt: number, reducedMotion: boolean): void {
    if (!this.sprite || !this.shadow) return;
    const distance = this.lastPos ? Math.hypot(pos.x - this.lastPos.x, pos.y - this.lastPos.y) : 0;
    this.lastPos = pos;
    if (this.renderAnimated(pos, moved, distance, dt, reducedMotion)) return;
    const baseScale = this.usingArt ? 0.5 : 1;
    const { clock, pose } = stepScoutMotion(this.clock, dt, moved, reducedMotion);
    this.clock = clock;
    this.sprite
      .setPosition(pos.x, pos.y + pose.offsetY)
      .setScale(baseScale, baseScale * pose.scaleY)
      .setRotation(pose.rotation)
      .setDepth(actorDepth(pos.y));
    this.shadow.setPosition(pos.x + 2, pos.y + 1).setDepth(actorDepth(pos.y) - 1);

    if (!this.usingArt) {
      if (player.x < pos.x - 4) this.sprite.setFlipX(true);
      else if (player.x > pos.x + 4) this.sprite.setFlipX(false);
    } else {
      this.sprite.setFlipX(false);
    }
  }

  /**
   * GUG-043: draws the current animation frame if the strips are loaded. Returns false when they
   * aren't (or he is on the procedural fallback), and the static sprite with its bob draws instead.
   */
  private renderAnimated(pos: Position, moved: boolean, distance: number, dt: number, reducedMotion: boolean): boolean {
    const sprite = this.sprite;
    if (!sprite || !this.shadow || !(this.usingArt || this.animated)) return false;
    const excite = this.pendingExcite && !moved;
    if (!moved || excite) this.pendingExcite = false;
    const next = stepScoutAnimation(this.anim, { dt, moved, distance, reducedMotion, excite });
    const direction = clipDirection(next.clip, this.facing);
    const key = scoutAnimAssetId(next.clip, direction);
    if (!this.scene.textures.exists(key)) {
      if (this.animated) this.restoreStatic();
      return false;
    }
    this.anim = next;
    const texture = this.scene.textures.get(key);
    const frames = scoutClipFrames(next.clip, direction);
    for (let i = 0; i < frames; i++) if (!texture.has(`f${i}`)) texture.add(`f${i}`, 0, i * SCOUT_CELL.width, 0, SCOUT_CELL.width, SCOUT_CELL.height);
    const frameName = `f${Math.min(next.frame, frames - 1)}`;
    if (sprite.texture.key !== key) sprite.setTexture(key, frameName);
    else if (sprite.frame.name !== frameName) sprite.setFrame(frameName);
    this.animated = true;
    // The cell is exactly 2x and the paws sit on the static sprite's ground line.
    sprite.setOrigin(0.5, SCOUT_ANIM_ORIGIN_Y).setScale(0.5, 0.5).setRotation(0).setFlipX(false).setPosition(pos.x, pos.y).setDepth(actorDepth(pos.y));
    this.shadow.setPosition(pos.x + 2, pos.y + 1).setDepth(actorDepth(pos.y) - 1);
    return true;
  }

  /** The strips went away: back to the static sprite for the current facing. */
  private restoreStatic(): void {
    this.animated = false;
    this.anim = SCOUT_STANDING;
    const tex = this.resolveTexture();
    this.usingArt = tex.isArt;
    this.sprite?.setTexture(tex.key).setOrigin(0.5, tex.isArt ? ART_ORIGIN_Y : FALLBACK_ORIGIN_Y);
    if (tex.isArt) this.sprite?.setDisplaySize(SCOUT_DISPLAY.width, SCOUT_DISPLAY.height);
  }

  /**
   * GUG-011 recovery: he was moved to a safe spot near the player. A copy fades out where he was
   * while he fades in at the new spot (call before render). With reduced motion the move is instant.
   */
  relocate(reducedMotion: boolean): void {
    if (reducedMotion || !this.sprite || !this.shadow) return;
    const ghost = this.scene.add
      .image(this.sprite.x, this.sprite.y, this.sprite.texture.key, this.sprite.frame.name)
      .setOrigin(this.sprite.originX, this.sprite.originY)
      .setDisplaySize(this.sprite.displayWidth, this.sprite.displayHeight)
      .setFlipX(this.sprite.flipX)
      .setDepth(this.sprite.depth);
    this.scene.tweens.add({ targets: ghost, alpha: 0, duration: RELOCATE_FADE_MS, onComplete: () => ghost.destroy() });
    this.sprite.setAlpha(0);
    this.shadow.setAlpha(0);
    this.scene.tweens.add({ targets: this.sprite, alpha: 1, duration: RELOCATE_FADE_MS, delay: RELOCATE_FADE_MS / 2 });
    this.scene.tweens.add({ targets: this.shadow, alpha: 1, duration: RELOCATE_FADE_MS, delay: RELOCATE_FADE_MS / 2 });
  }

  updateLocator(pos: Position, visible: boolean, pulseTime: number, reducedMotion: boolean): void {
    this.locator
      ?.setVisible(visible)
      .setPosition(pos.x, pos.y - 10)
      .setScale(reducedMotion ? 1 : 0.96 + Math.cos(pulseTime * 0.9) * 0.06);
  }

  private resolveTexture(): { key: string; isArt: boolean } {
    const artKey = `art.scout-${SCOUT_VIEW[this.facing]}`;
    if (this.scene.textures.exists(artKey)) return { key: artKey, isArt: true };
    return { key: FALLBACK_KEY, isArt: false };
  }
}
