import Phaser from 'phaser';
import { MAPS, type MapDefinition, type MapInteractable } from '../content/index.ts';
import {
  TILE_SIZE,
  gameStore,
  isPowerRestored,
  type GameState,
  type Location,
  type Position,
} from '../domain/index.ts';
import type { GameSettings } from '../persistence/settingsRepository.ts';
import {
  findNearestInteractable,
  resolveMovement,
  stepCompanionFollow,
} from './collision.ts';
import { drawAntennaTexture, ensurePlayerTexture, ensureSharedSprites } from './sprites.ts';
import type { GameBridgeCallbacks, VirtualInputVector } from './bridge.ts';

export interface FrontierSceneRuntime {
  callbacks: GameBridgeCallbacks;
  settings: GameSettings;
  paused: boolean;
  virtualInput: VirtualInputVector;
  sceneTransitions: number;
  activeSubscriptions: number;
}

export class FrontierScene extends Phaser.Scene {
  private runtime!: FrontierSceneRuntime;
  private location: Location = 'ranch';
  private map!: MapDefinition;

  private playerSprite!: Phaser.GameObjects.Image;
  private dogSprite!: Phaser.GameObjects.Image;
  private antennaSprite: Phaser.GameObjects.Image | null = null;
  private promptContainer!: Phaser.GameObjects.Container;
  private promptText!: Phaser.GameObjects.Text;
  private promptBg!: Phaser.GameObjects.Graphics;

  private interactableBadges = new Map<string, Phaser.GameObjects.Arc>();
  private observatoryGateOverlay: Phaser.GameObjects.Graphics | null = null;
  private powerLight: Phaser.GameObjects.Arc | null = null;

  private playerPos: Position = { x: 608, y: 544 };
  private dogPos: Position = { x: 580, y: 562 };
  private moveTarget: { x: number; y: number; autoInteractId?: string } | null = null;
  private nearby: MapInteractable | null = null;

  private keysDown = new Set<string>();
  private unsubscribeStore: (() => void) | null = null;
  private checkpointAccumulatorMs = 0;
  private lastCheckpointed: Position = { x: 0, y: 0 };
  private walkAnimTime = 0;
  private pulseTime = 0;

  private boundKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private boundKeyUp: ((e: KeyboardEvent) => void) | null = null;
  private boundBlur: (() => void) | null = null;

  constructor() {
    super({ key: 'FrontierScene' });
  }

  init(data: { runtime: FrontierSceneRuntime; location?: Location }): void {
    this.runtime = data.runtime;
    const snap = gameStore.getSnapshot();
    this.location = data.location ?? snap.location;
    this.map = MAPS[this.location];
    this.playerPos = { ...snap.position };
    this.dogPos = { x: snap.position.x - 28, y: snap.position.y + 18 };
    this.lastCheckpointed = { ...snap.position };
    this.moveTarget = null;
    this.nearby = null;
    this.antennaSprite = null;
    this.observatoryGateOverlay = null;
    this.powerLight = null;
    this.interactableBadges.clear();
  }

  create(): void {
    const state = gameStore.getSnapshot();
    ensureSharedSprites(this);

    const worldW = this.map.cols * TILE_SIZE;
    const worldH = this.map.rows * TILE_SIZE;

    this.drawEnvironment(state, worldW, worldH);
    this.drawInteractables(state);
    this.drawProps();

    // Dog companion sprite (renders just behind player)
    this.dogSprite = this.add
      .image(this.dogPos.x, this.dogPos.y, 'dog-scout')
      .setDepth(18)
      .setOrigin(0.5, 0.7);

    // Player cowgirl sprite
    const playerKey = ensurePlayerTexture(
      this,
      state.appearance ?? { outfit: 'rust', hatBadge: 'star' },
    );
    this.playerSprite = this.add
      .image(this.playerPos.x, this.playerPos.y, playerKey)
      .setDepth(20)
      .setOrigin(0.5, 0.78);

    // Floating in-world interaction prompt
    this.promptBg = this.add.graphics();
    this.promptText = this.add
      .text(0, 0, '', {
        fontFamily: 'IBM Plex Sans, system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#EADCC3',
      })
      .setOrigin(0.5, 0.5);
    this.promptContainer = this.add
      .container(0, 0, [this.promptBg, this.promptText])
      .setDepth(40)
      .setVisible(false);

    // Camera follow & clamp to map bounds
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.playerSprite, true, 0.14, 0.14);
    this.cameras.main.setBackgroundColor(this.map.palette.cliff);

    // Click-to-move pointer listener
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.runtime.paused) return;
      const worldX = pointer.worldX;
      const worldY = pointer.worldY;

      // Check if clicking directly on an interactable
      for (const obj of this.map.interactables) {
        if (Math.hypot(worldX - obj.x, worldY - obj.y) <= 36) {
          this.moveTarget = {
            x: obj.approachX,
            y: obj.approachY,
            autoInteractId: obj.id,
          };
          return;
        }
      }
      this.moveTarget = { x: worldX, y: worldY };
    });

    // Keyboard listeners with explicit cleanup on shutdown
    this.boundKeyDown = (event: KeyboardEvent) => {
      if (this.runtime.paused) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      this.keysDown.add(event.code);
      const interactCode = this.runtime.settings.keyBindings.interact;
      if (event.code === interactCode) {
        event.preventDefault();
        this.triggerInteract();
      }
    };

    this.boundKeyUp = (event: KeyboardEvent) => {
      this.keysDown.delete(event.code);
    };

    this.boundBlur = () => {
      this.keysDown.clear();
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);

    // Subscribe to canonical store for location switches, pennant/upgrade visual updates, appearance updates
    this.unsubscribeStore = gameStore.subscribe(() => {
      const next = gameStore.getSnapshot();
      if (next.location !== this.location) {
        this.runtime.sceneTransitions += 1;
        this.scene.restart({ runtime: this.runtime, location: next.location });
        return;
      }
      this.syncVisualState(next);
    });
    this.runtime.activeSubscriptions += 1;

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cleanupListeners();
    });
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      this.cleanupListeners();
    });

    this.syncVisualState(state);
    this.updateNearbyInteractable();
  }

  private cleanupListeners(): void {
    if (this.boundKeyDown) {
      window.removeEventListener('keydown', this.boundKeyDown);
      this.boundKeyDown = null;
    }
    if (this.boundKeyUp) {
      window.removeEventListener('keyup', this.boundKeyUp);
      this.boundKeyUp = null;
    }
    if (this.boundBlur) {
      window.removeEventListener('blur', this.boundBlur);
      this.boundBlur = null;
    }
    if (this.unsubscribeStore) {
      this.unsubscribeStore();
      this.unsubscribeStore = null;
      this.runtime.activeSubscriptions = Math.max(0, this.runtime.activeSubscriptions - 1);
    }
    this.keysDown.clear();
  }

  public triggerInteract(): void {
    if (this.runtime.paused || !this.nearby) return;
    this.commitCheckpoint();
    this.runtime.callbacks.onInteract(this.nearby);
  }

  public walkToInteractable(interactableId: string): void {
    const obj = this.map.interactables.find((i) => i.id === interactableId);
    if (!obj) return;
    this.playerPos = { x: obj.approachX, y: obj.approachY };
    this.playerSprite.setPosition(this.playerPos.x, this.playerPos.y);
    this.dogPos = { x: obj.approachX - 26, y: obj.approachY + 14 };
    this.dogSprite.setPosition(this.dogPos.x, this.dogPos.y);
    this.moveTarget = null;
    this.commitCheckpoint();
    this.updateNearbyInteractable();
    this.runtime.callbacks.onInteract(obj);
  }

  public commitCheckpoint(): void {
    if (
      Math.hypot(
        this.playerPos.x - this.lastCheckpointed.x,
        this.playerPos.y - this.lastCheckpointed.y,
      ) >= 2
    ) {
      this.lastCheckpointed = {
        x: Math.round(this.playerPos.x),
        y: Math.round(this.playerPos.y),
      };
      gameStore.dispatch({
        type: 'CHECKPOINT_POSITION',
        position: this.lastCheckpointed,
      });
    }
  }

  public clearKeys(): void {
    this.keysDown.clear();
    this.moveTarget = null;
  }

  private drawEnvironment(state: GameState, worldW: number, worldH: number): void {
    const g = this.add.graphics().setDepth(0);

    // Base ground fill
    g.fillStyle(Phaser.Display.Color.HexStringToColor(this.map.palette.ground).color, 1);
    g.fillRect(0, 0, worldW, worldH);

    // Subtle tile grain & desert strata bands
    const altColor = Phaser.Display.Color.HexStringToColor(this.map.palette.groundAlt).color;
    g.fillStyle(altColor, 0.45);
    for (let row = 0; row < this.map.rows; row++) {
      for (let col = 0; col < this.map.cols; col++) {
        if ((row * 7 + col * 13) % 5 === 0) {
          g.fillRect(col * TILE_SIZE + 2, row * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
      }
    }

    // Walkable desert paths (blended smoothly without overlapping interior seams)
    const pathColor = Phaser.Display.Color.HexStringToColor(this.map.palette.path).color;
    g.fillStyle(pathColor, 0.94);
    for (const p of this.map.paths) {
      g.fillRoundedRect(p.x, p.y, p.width, p.height, 18);
    }

    // Observatory giant desert moon window on north bulkhead
    if (this.location === 'observatory') {
      const win = this.add.graphics().setDepth(4);
      win.fillStyle(0x132028, 1);
      win.fillRoundedRect(300, 14, 360, 70, 12);
      win.fillStyle(0xeadcc3, 0.92);
      win.fillCircle(480, 50, 32);
      win.fillStyle(0xd9c8aa, 0.65);
      win.fillCircle(468, 42, 8);
      win.fillCircle(494, 56, 6);
      win.lineStyle(3, 0xd6a050, 0.85);
      win.strokeRoundedRect(300, 14, 360, 70, 12);
    }

    // Solid colliders (walls, buildings, sandstone mesas)
    const struct = this.add.graphics().setDepth(5);
    const cliffColor = Phaser.Display.Color.HexStringToColor(this.map.palette.cliff).color;

    for (const col of this.map.colliders) {
      if (col.kind === 'wall') {
        struct.fillStyle(cliffColor, 1);
        struct.fillRect(col.x, col.y, col.width, col.height);
        struct.lineStyle(2, 0x192a32, 0.55);
        struct.strokeRect(col.x, col.y, col.width, col.height);
      } else if (col.kind === 'rock') {
        // Layered sandstone mesa with sunlit top bevel
        struct.fillStyle(cliffColor, 1);
        struct.fillRoundedRect(col.x, col.y, col.width, col.height, 14);
        struct.fillStyle(0x9a4630, 0.8);
        struct.fillRoundedRect(col.x + 8, col.y + 8, col.width - 16, col.height - 22, 10);
        struct.lineStyle(2, 0x192a32, 0.65);
        struct.strokeRoundedRect(col.x, col.y, col.width, col.height, 14);
      } else if (col.kind === 'building') {
        this.drawBuildingCollider(struct, col, state);
      }

      if (col.label) {
        this.add
          .text(col.x + col.width / 2, col.y + col.height / 2, col.label.toUpperCase(), {
            fontFamily: 'Arvo, Georgia, serif',
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#EADCC3',
            stroke: '#192A32',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(8);
      }
    }

    // Ranch Antenna sprite mounted on its base pad
    if (this.location === 'ranch') {
      const texKey = drawAntennaTexture(this, state.pennant, state.upgradeInstalled);
      this.antennaSprite = this.add.image(232, 198, texKey).setDepth(14);
    }

    // Canyon observatory trailhead visual indicator
    if (this.location === 'canyon') {
      this.observatoryGateOverlay = this.add.graphics().setDepth(9);
      this.drawObservatoryGate(state.cableFound);
    }
  }

  private drawBuildingCollider(
    g: Phaser.GameObjects.Graphics,
    col: MapDefinition['colliders'][number],
    state: GameState,
  ): void {
    if (col.id === 'ranch-cabin') {
      // Ranch roof + corrugated metal lines + warm porch eaves
      g.fillStyle(0x523428, 1);
      g.fillRoundedRect(col.x, col.y, col.width, col.height, 10);
      g.fillStyle(0xad5035, 0.9);
      g.fillRoundedRect(col.x + 10, col.y + 10, col.width - 20, col.height - 34, 8);
      // Porch deck on south edge
      g.fillStyle(0xc59a6c, 1);
      g.fillRect(col.x + 20, col.y + col.height - 24, col.width - 40, 24);
      g.lineStyle(2, 0x192a32, 0.85);
      g.strokeRoundedRect(col.x, col.y, col.width, col.height, 10);
    } else if (col.id === 'ranch-greenhouse-body') {
      g.fillStyle(0x56777e, 0.85);
      g.fillRoundedRect(col.x, col.y, col.width, col.height, 26);
      g.fillStyle(0x929f87, 0.78);
      g.fillCircle(col.x + col.width / 2, col.y + col.height / 2, 46);
      g.lineStyle(2.5, 0xeadcc3, 0.8);
      g.strokeRoundedRect(col.x, col.y, col.width, col.height, 26);
    } else if (col.id === 'ranch-ship-hull' || col.id === 'canyon-ship') {
      // Landing pad tarmac beneath Wayfarer
      g.fillStyle(0x3a474c, 0.85);
      g.fillRoundedRect(col.x - 16, col.y - 16, col.width + 32, col.height + 32, 16);
      g.lineStyle(2, 0xd6a050, 0.7);
      g.strokeRoundedRect(col.x - 10, col.y - 10, col.width + 20, col.height + 20, 12);
      // Retro-western Wayfarer spacecraft fuselage
      g.fillStyle(0xeadcc3, 1);
      g.fillRoundedRect(col.x + 12, col.y + 10, col.width - 24, col.height - 20, 22);
      g.fillStyle(0xad5035, 1);
      g.fillRect(col.x + 18, col.y + col.height * 0.44, col.width - 36, 22);
      g.fillStyle(0x192a32, 1);
      g.fillCircle(col.x + col.width / 2, col.y + 38, 16);
      g.fillStyle(0x56777e, 1);
      g.fillCircle(col.x + col.width / 2, col.y + 38, 10);
      g.lineStyle(2, 0x192a32, 0.9);
      g.strokeRoundedRect(col.x + 12, col.y + 10, col.width - 24, col.height - 20, 22);
    } else if (col.id === 'obs-console-desk') {
      const powered = isPowerRestored(state.power);
      g.fillStyle(0x192a32, 1);
      g.fillRoundedRect(col.x, col.y, col.width, col.height, 10);
      g.fillStyle(powered ? 0xd6a050 : 0x455860, 0.9);
      g.fillRoundedRect(col.x + 14, col.y + 14, col.width - 28, 22, 4);
      g.lineStyle(2, 0xeadcc3, 0.65);
      g.strokeRoundedRect(col.x, col.y, col.width, col.height, 10);
    } else {
      g.fillStyle(0x3a4e57, 1);
      g.fillRoundedRect(col.x, col.y, col.width, col.height, 8);
      g.lineStyle(2, 0x192a32, 0.85);
      g.strokeRoundedRect(col.x, col.y, col.width, col.height, 8);
    }
  }

  private drawObservatoryGate(unlocked: boolean): void {
    if (!this.observatoryGateOverlay) return;
    this.observatoryGateOverlay.clear();
    this.observatoryGateOverlay.fillStyle(unlocked ? 0x929f87 : 0xad5035, 0.85);
    this.observatoryGateOverlay.fillRoundedRect(1344, 184, 34, 80, 8);
    this.observatoryGateOverlay.lineStyle(2, 0xeadcc3, 0.85);
    this.observatoryGateOverlay.strokeRoundedRect(1344, 184, 34, 80, 8);
  }

  private drawInteractables(state: GameState): void {
    const g = this.add.graphics().setDepth(10);

    for (const obj of this.map.interactables) {
      // Base fixture pedestal
      g.fillStyle(0x192a32, 0.9);
      g.fillRoundedRect(obj.x - 16, obj.y - 16, 32, 32, 7);
      g.lineStyle(2, 0xeadcc3, 0.85);
      g.strokeRoundedRect(obj.x - 16, obj.y - 16, 32, 32, 7);

      // Kind-specific center glyph
      const fill =
        obj.kind === 'survey-post'
          ? 0xd6a050
          : obj.kind === 'power-junction'
            ? 0xad5035
            : obj.kind === 'relay-rack'
              ? 0x56777e
              : obj.kind === 'buried-cable'
                ? 0xd6a050
                : 0x929f87;
      g.fillStyle(fill, 1);
      g.fillCircle(obj.x, obj.y, 7);

      // Live pulsing beacon ring
      const ring = this.add
        .circle(obj.x, obj.y, 20, 0xd6a050, 0.16)
        .setStrokeStyle(2, 0xd6a050, 0.8)
        .setDepth(9);
      this.interactableBadges.set(obj.id, ring);

      // Power indicator light for observatory power junction
      if (obj.kind === 'power-junction') {
        this.powerLight = this.add
          .circle(obj.x + 12, obj.y - 12, 5, isPowerRestored(state.power) ? 0x929f87 : 0xad5035)
          .setDepth(12);
      }

      // Crisp micro label beneath landmark
      this.add
        .text(obj.x, obj.y + 24, obj.name, {
          fontFamily: 'IBM Plex Sans, system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#EADCC3',
          backgroundColor: 'rgba(25, 42, 50, 0.78)',
          padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5, 0)
        .setDepth(11);
    }
  }

  private drawProps(): void {
    for (const prop of this.map.props) {
      if (prop.kind === 'joshua-tree') {
        this.add.image(prop.x, prop.y, 'prop-joshua').setScale(prop.scale).setDepth(12);
      } else if (prop.kind === 'cactus') {
        this.add.image(prop.x, prop.y, 'prop-cactus').setScale(prop.scale).setDepth(12);
      } else if (prop.kind === 'solar-array') {
        this.add.image(prop.x, prop.y, 'prop-solar').setScale(prop.scale).setDepth(10);
      } else if (prop.kind === 'milestone' || prop.kind === 'boulder' || prop.kind === 'crate-stack') {
        const g = this.add.graphics().setDepth(10);
        g.fillStyle(prop.kind === 'crate-stack' ? 0x56777e : 0x7b4331, 1);
        g.fillRoundedRect(prop.x - 14, prop.y - 12, 28, 24, 5);
        g.lineStyle(1.5, 0x192a32, 0.85);
        g.strokeRoundedRect(prop.x - 14, prop.y - 12, 28, 24, 5);
      }
    }
  }

  private syncVisualState(state: GameState): void {
    // Update player texture if appearance changed
    const desiredPlayerKey = ensurePlayerTexture(
      this,
      state.appearance ?? { outfit: 'rust', hatBadge: 'star' },
    );
    if (this.playerSprite && this.playerSprite.texture.key !== desiredPlayerKey) {
      this.playerSprite.setTexture(desiredPlayerKey);
    }

    // Update antenna pennant / upgraded dish at ranch
    if (this.location === 'ranch' && this.antennaSprite) {
      const tex = drawAntennaTexture(this, state.pennant, state.upgradeInstalled);
      if (this.antennaSprite.texture.key !== tex) {
        this.antennaSprite.setTexture(tex);
      }
    }

    // Update canyon observatory gate & sampled survey post rings
    if (this.location === 'canyon') {
      this.drawObservatoryGate(state.cableFound);
      for (const postId of ['survey-post-north', 'survey-post-ridge', 'survey-post-basin']) {
        const ring = this.interactableBadges.get(postId);
        if (ring) {
          const done = state.surveyPosts.includes(postId);
          ring.setStrokeStyle(2, done ? 0x929f87 : 0xd6a050, 0.9);
          ring.setFillStyle(done ? 0x929f87 : 0xd6a050, done ? 0.22 : 0.18);
        }
      }
    }

    // Update observatory power status light
    if (this.location === 'observatory' && this.powerLight) {
      this.powerLight.setFillStyle(isPowerRestored(state.power) ? 0x929f87 : 0xad5035);
    }
  }

  private updateNearbyInteractable(): void {
    const nextNearby = findNearestInteractable(this.playerPos, this.map.interactables);
    if (nextNearby?.id !== this.nearby?.id) {
      this.nearby = nextNearby;
      this.runtime.callbacks.onNearbyChange(nextNearby);
    }

    if (this.nearby) {
      const keyLabel = this.runtime.settings.keyBindings.interact.replace('Key', '');
      const label = `[${keyLabel}] ${this.nearby.actionLabel}`;
      this.promptText.setText(label);
      const padX = 10;
      const w = this.promptText.width + padX * 2;
      const h = 24;
      this.promptBg.clear();
      this.promptBg.fillStyle(0x192a32, 0.94);
      this.promptBg.fillRoundedRect(-w / 2, -h / 2, w, h, 6);
      this.promptBg.lineStyle(1.5, 0xd6a050, 1);
      this.promptBg.strokeRoundedRect(-w / 2, -h / 2, w, h, 6);
      this.promptContainer.setPosition(this.nearby.x, this.nearby.y - 34);
      this.promptContainer.setVisible(true);
    } else {
      this.promptContainer.setVisible(false);
    }
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;

    // Subtle beacon pulse (honors reduced motion)
    if (!this.runtime.settings.reducedMotion) {
      this.pulseTime += dt * 2.4;
      const pulseScale = 1 + Math.sin(this.pulseTime) * 0.08;
      for (const ring of this.interactableBadges.values()) {
        ring.setScale(pulseScale);
      }
    } else {
      for (const ring of this.interactableBadges.values()) {
        ring.setScale(1);
      }
    }

    if (this.runtime.paused) {
      return;
    }

    const kb = this.runtime.settings.keyBindings;
    let vx = this.runtime.virtualInput.x;
    let vy = this.runtime.virtualInput.y;

    if (this.keysDown.has(kb.moveLeft) || this.keysDown.has('ArrowLeft')) vx -= 1;
    if (this.keysDown.has(kb.moveRight) || this.keysDown.has('ArrowRight')) vx += 1;
    if (this.keysDown.has(kb.moveUp) || this.keysDown.has('ArrowUp')) vy -= 1;
    if (this.keysDown.has(kb.moveDown) || this.keysDown.has('ArrowDown')) vy += 1;

    const speed = 190;
    let moved = false;

    if (Math.abs(vx) > 0.01 || Math.abs(vy) > 0.01) {
      // Manual keyboard/touch input cancels click-to-move target
      this.moveTarget = null;
      const len = Math.hypot(vx, vy);
      const dx = (vx / len) * speed * dt;
      const dy = (vy / len) * speed * dt;
      const next = resolveMovement(this.playerPos, dx, dy, this.map);
      moved = next.x !== this.playerPos.x || next.y !== this.playerPos.y;
      this.playerPos = next;
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.playerPos.x;
      const dy = this.moveTarget.y - this.playerPos.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 6) {
        const autoId = this.moveTarget.autoInteractId;
        this.moveTarget = null;
        this.updateNearbyInteractable();
        if (autoId) {
          const targetObj = this.map.interactables.find((i) => i.id === autoId);
          if (targetObj) {
            this.commitCheckpoint();
            this.runtime.callbacks.onInteract(targetObj);
          }
        }
      } else {
        const step = Math.min(dist, speed * dt);
        const next = resolveMovement(
          this.playerPos,
          (dx / dist) * step,
          (dy / dist) * step,
          this.map,
        );
        if (Math.hypot(next.x - this.playerPos.x, next.y - this.playerPos.y) < 0.25) {
          this.moveTarget = null;
        } else {
          this.playerPos = next;
          moved = true;
        }
      }
    }

    // Gentle walk bob if moving & reduced motion is off
    let bobY = 0;
    if (moved && !this.runtime.settings.reducedMotion) {
      this.walkAnimTime += dt * 12;
      bobY = Math.abs(Math.sin(this.walkAnimTime)) * -2.5;
    }
    this.playerSprite.setPosition(this.playerPos.x, this.playerPos.y + bobY);

    // Companion Scout follows smoothly
    this.dogPos = stepCompanionFollow(this.dogPos, this.playerPos, this.map, dt);
    this.dogSprite.setPosition(this.dogPos.x, this.dogPos.y);
    if (this.playerPos.x < this.dogPos.x - 4) {
      this.dogSprite.setFlipX(true);
    } else if (this.playerPos.x > this.dogPos.x + 4) {
      this.dogSprite.setFlipX(false);
    }

    this.updateNearbyInteractable();

    // Throttled position checkpoint (avoids frame-by-frame React updates)
    this.checkpointAccumulatorMs += deltaMs;
    if (this.checkpointAccumulatorMs >= 2500) {
      this.checkpointAccumulatorMs = 0;
      this.commitCheckpoint();
    }
  }
}
