import Phaser from 'phaser';
import {
  COWGIRL_BOX,
  COWGIRL_DISPLAY,
  COWGIRL_ORIGIN,
  PLAYER_SOLE_OFFSET,
  cowgirlAssetId,
  type Outfit,
} from '../../content/assets/characterArt.ts';
import {
  ANIM_CELL,
  COWGIRL_CLIPS,
  INTERACTION_CLIP,
  cowgirlAnimAssetId,
  type CowgirlClip,
} from '../../content/assets/characterAnimation.ts';
import { gameStore, type GameState, type Position } from '../../domain/index.ts';
import type { InteractableKind } from '../../world/schemas.ts';
import { PROMPT_DEPTH, actorDepth } from '../../world/index.ts';
import { ensurePlayerTexture } from '../sprites.ts';
import { stepCowgirlMotion, type CowgirlClock } from './characterMotion.ts';
import { STANDING, stepCowgirlAnimation, type CowgirlAnimation } from './cowgirlAnimation.ts';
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
  /** GUG-042: frame animation, drawn from the chosen outfit's strips when they are loaded. */
  private outfit: Outfit = 'rust';
  private anim: CowgirlAnimation = STANDING;
  private animated = false;
  private lastPos: Position | null = null;
  private pendingClip: CowgirlClip | null = null;
  /** Moving frames a pending clip has waited through: the arrival frame still counts as moving. */
  private pendingWait = 0;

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

  /** The static sprite's key (art.cowgirl-<outfit>-<direction>), also while the animation strips draw it. */
  get textureKey(): string {
    if (this.animated) return cowgirlAssetId(this.outfit, this.facing);
    return this.sprite?.texture?.key ?? '';
  }

  /** What the animation is showing now (diagnostics and tests). */
  get animation(): { clip: CowgirlClip; frame: number; animated: boolean } {
    return { clip: this.anim.clip, frame: this.anim.frame, animated: this.animated };
  }

  /** GUG-042: she reaches or kneels as she interacts; the clip depends on what she interacts with. */
  playInteraction(kind: InteractableKind): void {
    this.pendingClip = INTERACTION_CLIP[kind];
    this.pendingWait = 0;
  }

  createShadow(pos: Position): void {
    this.shadow = this.scene.add
      .ellipse(pos.x + 2, pos.y + PLAYER_SOLE_OFFSET, 24, 8, SHADOW_COLOR, 0.3)
      .setDepth(actorDepth(pos.y) - 1);
  }

  /** GUG-040: R2 cowgirl in the chosen jacket (44x92 @2x -> 22x46 world units, soles on the v1.0 line). */
  createSprite(pos: Position, state: GameState): void {
    this.outfit = state.appearance?.outfit ?? 'rust';
    this.lastPos = pos;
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
    this.outfit = state.appearance?.outfit ?? 'rust';
    // The strips draw the sprite each frame; resetting it to the static image here would flash it.
    if (this.animated && this.scene.textures.exists(cowgirlAnimAssetId(this.outfit, 'idle', this.facing))) return;
    this.animated = false;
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
    this.lastPos = pos; // a jump is not a walk
    this.sprite?.setPosition(pos.x, pos.y).setDepth(actorDepth(pos.y));
    this.shadow?.setPosition(pos.x + 2, pos.y + PLAYER_SOLE_OFFSET).setDepth(actorDepth(pos.y) - 1);
  }

  /** Per-frame draw: walk bob and sway, or breathing at rest. */
  render(pos: Position, moved: boolean, dt: number, reducedMotion: boolean): void {
    if (!this.sprite || !this.shadow) return;
    const distance = this.lastPos ? Math.hypot(pos.x - this.lastPos.x, pos.y - this.lastPos.y) : 0;
    this.lastPos = pos;
    if (this.renderAnimated(pos, moved, distance, dt, reducedMotion)) return;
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

  /**
   * GUG-042: draws the current animation frame if the chosen outfit's strips are loaded. Returns
   * false when they aren't, and the static sprite with its procedural bob draws instead.
   */
  private renderAnimated(pos: Position, moved: boolean, distance: number, dt: number, reducedMotion: boolean): boolean {
    const sprite = this.sprite;
    if (!sprite || !this.shadow || !this.usingArtOrAnimated()) return false;
    const next = stepCowgirlAnimation(this.anim, { dt, moved, distance, reducedMotion, start: this.pendingClip });
    // The frame she arrives on still counts as moving; a gesture that waits longer than that is stale.
    if (!moved || ++this.pendingWait > 2) this.pendingClip = null;
    const key = cowgirlAnimAssetId(this.outfit, next.clip, this.facing);
    if (!this.scene.textures.exists(key)) {
      if (this.animated) this.refresh(gameStore.getSnapshot()); // strips went away (outfit changed): back to static
      return false;
    }
    this.anim = next;
    const texture = this.scene.textures.get(key);
    const frames = COWGIRL_CLIPS[next.clip].frames;
    for (let i = 0; i < frames; i++) if (!texture.has(`f${i}`)) texture.add(`f${i}`, 0, i * ANIM_CELL.width, 0, ANIM_CELL.width, ANIM_CELL.height);
    const frameName = `f${next.frame}`;
    if (sprite.texture.key !== key) sprite.setTexture(key, frameName);
    else if (sprite.frame.name !== frameName) sprite.setFrame(frameName);
    this.animated = true;
    // The cell is exactly 2× and the soles sit on its last row, as on the static sprite.
    sprite
      .setOrigin(0.5, COWGIRL_ORIGIN.y)
      .setScale(0.5, 0.5)
      .setRotation(0)
      .setPosition(pos.x, pos.y)
      .setDepth(actorDepth(pos.y));
    this.shadow.setPosition(pos.x + 2, pos.y + PLAYER_SOLE_OFFSET).setDepth(actorDepth(pos.y) - 1);
    return true;
  }

  /** While the world is paused: keeps an animation running in place (a gesture finishes behind a panel). */
  tickAnimation(pos: Position, dt: number, reducedMotion: boolean): void {
    if (this.animated) this.renderAnimated(pos, false, 0, dt, reducedMotion);
  }

  /** Animation only replaces real art, never the procedural fallback sprite. */
  private usingArtOrAnimated(): boolean {
    return this.usingArt || this.animated;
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
