import Phaser from 'phaser';
import type { MapInteractable } from '../../content/index.ts';
import type { Position } from '../../domain/index.ts';
import {
  PLAYER_FOOTPRINT,
  PROMPT_DEPTH,
  findNearestInteractable as findInteractableInRange,
  isPositionClear,
  selectApproachAnchor,
  type WorldGeometry,
} from '../../world/index.ts';
import { findNearestInteractable } from '../collision.ts';
import { pointerSelection } from './interactionRules.ts';

/**
 * What the player can interact with: the nearest interactable in range (reported to the HUD),
 * the compact world-space [E] badge above it, pointer selection, and the anchor rules for
 * direct landmark travel and interact-on-arrival. Running an interaction is the caller's job.
 */
export class InteractionController {
  nearby: MapInteractable | null = null;
  private promptContainer: Phaser.GameObjects.Container | null = null;
  private promptKeyText: Phaser.GameObjects.Text | null = null;
  private promptText: Phaser.GameObjects.Text | null = null;
  private promptBg: Phaser.GameObjects.Graphics | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly interactables: readonly MapInteractable[],
    private readonly onNearbyChange: (interactable: MapInteractable | null) => void,
  ) {}

  /** Compact world-space [E] indicator; the bottom HUD panel carries the full action label (Review §11). */
  createPrompt(): void {
    this.promptBg = this.scene.add.graphics();
    this.promptKeyText = this.scene.add
      .text(0, 0, 'E', {
        fontFamily: 'IBM Plex Mono, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#192A32',
      })
      .setOrigin(0.5, 0.5);
    this.promptText = this.scene.add
      .text(0, 0, '', {
        fontFamily: 'IBM Plex Sans, system-ui, sans-serif',
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: '#F4EAD6',
      })
      .setOrigin(0, 0.5)
      .setVisible(false);
    this.promptContainer = this.scene.add
      .container(0, 0, [this.promptBg, this.promptKeyText, this.promptText])
      .setDepth(PROMPT_DEPTH)
      .setVisible(false);
  }

  find(id: string | undefined): MapInteractable | undefined {
    return this.interactables.find((i) => i.id === id);
  }

  /** The interactable a pointer press selects, if it lands close enough to one. */
  selectAt(point: Position): MapInteractable | undefined {
    return pointerSelection(point, this.interactables);
  }

  /** On arrival, an interaction runs only if the target is still in range. */
  inRange(obj: MapInteractable, player: Position): boolean {
    return !!findInteractableInRange(player, [obj]);
  }

  /** Direct landmark travel: the cheapest clear approach anchor, or null if every anchor is blocked. */
  directAnchor(obj: MapInteractable, geometry: WorldGeometry, player: Position): Position | null {
    const clearAnchors = obj.anchors.filter((a) => isPositionClear(geometry, a, PLAYER_FOOTPRINT));
    if (clearAnchors.length === 0) return null;
    return selectApproachAnchor({ ...obj, anchors: clearAnchors }, player);
  }

  /** Re-evaluates the nearest interactable, tells the HUD when it changes, and draws the badge. */
  update(player: Position, interactCode: string): void {
    const next = findNearestInteractable(player, this.interactables);
    if (next?.id !== this.nearby?.id) {
      this.nearby = next;
      this.onNearbyChange(next);
    }

    const container = this.promptContainer;
    const bg = this.promptBg;
    const keyText = this.promptKeyText;
    if (!container || !bg || !keyText) return;
    if (!this.nearby) {
      container.setVisible(false);
      return;
    }

    keyText.setText(interactCode.replace('Key', ''));
    const keyBoxW = Math.max(20, keyText.width + 10);
    const totalW = keyBoxW + 8;
    const h = 24;
    const left = -totalW / 2;

    bg.clear();
    bg.fillStyle(0x192a32, 0.94);
    bg.fillRoundedRect(left, -h / 2, totalW, h, 6);
    bg.lineStyle(1.5, 0xd6a050, 0.95);
    bg.strokeRoundedRect(left, -h / 2, totalW, h, 6);
    bg.fillStyle(0xd6a050, 1);
    bg.fillRoundedRect(left + 4, -h / 2 + 4, keyBoxW, h - 8, 4);

    keyText.setPosition(0, 0);
    container.setPosition(this.nearby.x, this.nearby.y - 26);
    container.setVisible(true);
  }
}
