import Phaser from 'phaser';
import {
  COWGIRL_BOX,
  COWGIRL_DISPLAY,
  COWGIRL_ORIGIN,
  PLAYER_SOLE_OFFSET,
  cowgirlAssetId,
} from '../../content/assets/characterArt.ts';
import { gameStore, type GameState, type Position } from '../../domain/index.ts';
import { PROMPT_DEPTH, actorDepth } from '../../world/index.ts';
import { ensurePlayerTexture } from '../sprites.ts';
import { stepCowgirlMotion, type CowgirlClock } from './characterMotion.ts';
import type { Facing } from './facing.ts';

/** S-9 contact shadow: Midnight #192A32, offset down-right. */
const SHADOW_COLOR = 0x192a32;
/** Overview locator ring centred on the drawn cowgirl. */
const RING_OFFSET_Y = COWGIRL_BOX.top + COWGIRL_BOX.height / 2;
/** Procedural v1.0 sprite origin (missing-artwork fallback). */
const FALLBACK_ORIGIN_Y = 0.78;

/**
 * Draws the player: R2 cowgirl sprite in the chosen jacket and facing (procedural v1.0 sprite if
 * the art is missing), contact shadow, Overview locator ring and restrained motion. Holds no
 * game state: position and facing come from PlayerMovement.
 */
export class PlayerView {
  private sprite: Phaser.GameObjects.Image | null = null;
  private shadow: Phaser.GameObjects.Ellipse | null = null;
  private locator: Phaser.GameObjects.Arc | null = null;
  private facing: Facing;
  private usingArt = false;
  private clock: CowgirlClock = { walk: 0, idle: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    facing: Facing,
  ) {
    this.facing = facing;
  }

  /** The camera follows this. Only valid after createSprite. */
  get followTarget(): Phaser.GameObjects.Image {
    if (!this.sprite) throw new Error('PlayerView: sprite not created');
    return this.sprite;
  }

  get textureKey(): string {
    return this.sprite?.texture?.key ?? '';
  }

  createShadow(pos: Position): void {
    this.shadow = this.scene.add
      .ellipse(pos.x + 2, pos.y + PLAYER_SOLE_OFFSET, 24, 8, SHADOW_COLOR, 0.3)
      .setDepth(actorDepth(pos.y) - 1);
  }

  /** GUG-040: R2 cowgirl in the chosen jacket (44x92 @2x -> 22x46 world units, soles on the v1.0 line). */
  createSprite(pos: Position, state: GameState): void {
    const tex = this.resolveTexture(state);
    this.usingArt = tex.isArt;
    this.sprite = this.scene.add
      .image(pos.x, pos.y, tex.key)
      .setDepth(actorDepth(pos.y))
      .setOrigin(0.5, tex.isArt ? COWGIRL_ORIGIN.y : FALLBACK_ORIGIN_Y);
    if (tex.isArt) this.sprite.setDisplaySize(COWGIRL_DISPLAY.width, COWGIRL_DISPLAY.height);
  }

  /** Overview-only locator ring, so she is easy to find without enlarging the sprite (Review §11). */
  createLocator(pos: Position): void {
    this.locator = this.scene.add
      .circle(pos.x, pos.y + RING_OFFSET_Y, 26, 0xf4ead6, 0.12)
      .setStrokeStyle(2.5, 0xf4ead6, 0.92)
      .setDepth(PROMPT_DEPTH - 2)
      .setVisible(false);
  }

  /** Turns to a facing; swaps the texture only when it changed. */
  face(facing: Facing): void {
    if (facing === this.facing) return;
    this.facing = facing;
    this.refresh(gameStore.getSnapshot());
  }

  /** Re-resolves the texture for the current facing and appearance (store sync). */
  refresh(state: GameState): void {
    if (!this.sprite) return;
    const tex = this.resolveTexture(state);
    this.usingArt = tex.isArt;
    if (this.sprite.texture.key !== tex.key) {
      this.sprite.setTexture(tex.key);
      this.sprite.setOrigin(0.5, tex.isArt ? COWGIRL_ORIGIN.y : FALLBACK_ORIGIN_Y);
      if (tex.isArt) this.sprite.setDisplaySize(COWGIRL_DISPLAY.width, COWGIRL_DISPLAY.height);
      else this.sprite.setScale(1, 1);
    }
  }

  /** Puts her at a position at rest (direct landmark travel), without advancing motion. */
  place(pos: Position): void {
    this.sprite?.setPosition(pos.x, pos.y).setDepth(actorDepth(pos.y));
    this.shadow?.setPosition(pos.x + 2, pos.y + PLAYER_SOLE_OFFSET).setDepth(actorDepth(pos.y) - 1);
  }

  /** Per-frame draw: walk bob and sway, or breathing at rest. */
  render(pos: Position, moved: boolean, dt: number, reducedMotion: boolean): void {
    if (!this.sprite || !this.shadow) return;
    // Art is exactly 2x (S-5), so it draws at half scale.
    const baseScale = this.usingArt ? 0.5 : 1;
    const { clock, pose } = stepCowgirlMotion(this.clock, dt, moved, reducedMotion);
    this.clock = clock;
    this.sprite
      .setPosition(pos.x, pos.y + pose.offsetY)
      .setScale(baseScale, baseScale * pose.scaleY)
      .setRotation(pose.rotation)
      .setDepth(actorDepth(pos.y));
    this.shadow.setPosition(pos.x + 2, pos.y + PLAYER_SOLE_OFFSET).setDepth(actorDepth(pos.y) - 1);
  }

  updateLocator(pos: Position, visible: boolean, pulseTime: number, reducedMotion: boolean): void {
    this.locator
      ?.setVisible(visible)
      .setPosition(pos.x, pos.y + RING_OFFSET_Y)
      .setScale(reducedMotion ? 1 : 0.96 + Math.sin(pulseTime * 0.9) * 0.08);
  }

  private resolveTexture(state: GameState): { key: string; isArt: boolean } {
    const artKey = cowgirlAssetId(state.appearance?.outfit ?? 'rust', this.facing);
    if (this.scene.textures.exists(artKey)) return { key: artKey, isArt: true };
    return { key: ensurePlayerTexture(this.scene, state.appearance ?? { outfit: 'rust', hatBadge: 'star' }), isArt: false };
  }
}
