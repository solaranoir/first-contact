import Phaser from 'phaser';
import {
  GEOMETRY_KIT_ASSETS,
  WORLD_MAPS,
  WORLD_MAP_INPUTS,
  applyGeometryKitPreview,
  type AssetDefinition,
  type MapInteractable,
} from '../content/index.ts';
import { gameStore, type GameState, type Location, type Position } from '../domain/index.ts';
import type { GameSettings } from '../persistence/settingsRepository.ts';
import {
  NavigationController,
  PLAYER_FOOTPRINT,
  PROMPT_DEPTH,
  WorldMapDefinitionSchema,
  actorDepth,
  automaticTransitionsAt,
  createNavigationService,
  findNearestInteractable as findInteractableInRange,
  geometryStateSignature,
  isPositionClear,
  resolveInteractables,
  resolveWorldGeometry,
  selectApproachAnchor,
  stepAutomaticTransitions,
  type NavigationEvent,
  type NavigationIntent,
  type NavigationPoint,
  type NavigationResult,
  type WorldGeometry,
  type WorldMapDefinition,
} from '../world/index.ts';
import { findNearestInteractable, resolveMovement, stepCompanionFollow } from './collision.ts';
import type { GameBridgeCallbacks, LandmarkTravelMode, VirtualInputVector } from './bridge.ts';
import { NavigationMarker } from './navigation/navigationMarker.ts';
import { NAVIGATION_MESSAGES, failureMessage } from './navigation/navigationMessages.ts';
import { WorldRenderer } from './rendering/worldRenderer.ts';
import { PRODUCTION_IMAGE_URLS } from './rendering/productionArt.ts';
import { WorldGeometryOverlay, parseOverlayCategories } from './debug/worldGeometryOverlay.ts';
import { ensurePlayerTexture, ensureSharedSprites } from './sprites.ts';

export interface FrontierSceneRuntime {
  callbacks: GameBridgeCallbacks;
  settings: GameSettings;
  paused: boolean;
  virtualInput: VirtualInputVector;
  sceneTransitions: number;
  activeSubscriptions: number;
  /** Live display objects owned by the world renderer (cleanup diagnostics). */
  worldDisplayObjects: number;
  /** Current authoritative geometry revision (diagnostics). */
  geometryRevision: string;
}

const PLAYER_SPEED = 190;
/** Pointer radius (world px) around an interaction focus that counts as selecting the object. */
const POINTER_SELECT_RADIUS = 36;

/** Player sprite is 40x48 with origin (0.5, 0.78): its on-screen box relative to the ground point. */
const PLAYER_SPRITE_BOX = { left: -20, top: -48 * 0.78, width: 40, height: 48 };

const PREVIEW_PARAM = 'geometry-kit';
let previewImagesRequested = false;

function previewEnabled(): boolean {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).get('worldPreview') === PREVIEW_PARAM;
}

export class FrontierScene extends Phaser.Scene {
  private runtime!: FrontierSceneRuntime;
  private location: Location = 'ranch';
  private world!: WorldMapDefinition;
  private interactables: readonly MapInteractable[] = [];
  private geometry!: WorldGeometry;
  private geometrySignature = '';
  private worldRenderer: WorldRenderer | null = null;
  private overlay: WorldGeometryOverlay | null = null;

  private playerSprite!: Phaser.GameObjects.Image;
  private dogSprite!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private dogShadow!: Phaser.GameObjects.Ellipse;
  private promptContainer!: Phaser.GameObjects.Container;
  private promptKeyText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private promptBg!: Phaser.GameObjects.Graphics;

  private playerPos: Position = { x: 608, y: 544 };
  private dogPos: Position = { x: 580, y: 562 };
  /** GUG-001: pathfinding service (grid cached per geometry revision) and route follower. */
  private readonly navigation = createNavigationService(PLAYER_FOOTPRINT);
  private readonly navController = new NavigationController();
  private navMarker: NavigationMarker | null = null;
  private nearby: MapInteractable | null = null;
  private transitionsInside = new Set<string>();
  private hasAutomaticTransitions = false;

  private keysDown = new Set<string>();
  private unsubscribeStore: (() => void) | null = null;
  private checkpointAccumulatorMs = 0;
  private lastCheckpointed: Position = { x: 0, y: 0 };
  private walkAnimTime = 0;
  private scoutIdleTime = 0;
  private pulseTime = 0;
  private targetZoom = 1;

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
    this.world = this.loadWorld(this.location);
    this.interactables = resolveInteractables(this.world);
    this.geometrySignature = geometryStateSignature(this.world, snap);
    this.geometry = resolveWorldGeometry(this.world, snap);
    this.playerPos = { ...snap.position };
    this.dogPos = { x: snap.position.x - 28, y: snap.position.y + 18 };
    this.lastCheckpointed = { ...snap.position };
    // Arriving inside an automatic transition region never fires it (edge-triggered).
    this.transitionsInside = automaticTransitionsAt(this.world, this.playerPos, PLAYER_FOOTPRINT);
    this.hasAutomaticTransitions = this.world.transitions.some((t) => t.activationMode === 'automatic');
    // Routes never survive a scene change or save restore: navigation always starts idle.
    this.navController.reset();
    this.navMarker = null;
    this.nearby = null;
    this.worldRenderer = null;
    this.overlay = null;
    this.targetZoom = this.desiredZoom(this.runtime.settings);
  }

  /** Canonical world content, or, in development with ?worldPreview=geometry-kit, the replacement-art preview. */
  private loadWorld(location: Location): WorldMapDefinition {
    if (!previewEnabled()) return WORLD_MAPS[location];
    return WorldMapDefinitionSchema.parse(applyGeometryKitPreview(WORLD_MAP_INPUTS[location]));
  }

  private desiredZoom(settings: GameSettings): number {
    if (this.location !== 'ranch') return 1;
    return settings.cameraView === 'overview' ? 1 : 1.5;
  }

  /**
   * GUG-037: queue production art once. Phaser runs preload before create on every (re)start, and
   * textures persist across restarts, so later scene changes don't reload anything. If an image
   * fails to load, the renderer draws its procedural fallback (GUG-010 missing-artwork policy).
   */
  preload(): void {
    for (const [key, url] of Object.entries(PRODUCTION_IMAGE_URLS)) {
      if (!this.textures.exists(key)) this.load.image(key, url);
    }
  }

  create(): void {
    const state = gameStore.getSnapshot();
    ensureSharedSprites(this);

    const extraAssets = new Map<string, AssetDefinition>(
      previewEnabled() ? GEOMETRY_KIT_ASSETS.map((a) => [a.id, a]) : [],
    );
    const imagesPending = previewEnabled() && GEOMETRY_KIT_ASSETS.some((a) => !this.textures.exists(a.id));
    this.worldRenderer = new WorldRenderer(
      this,
      this.world,
      this.interactables,
      extraAssets,
      imagesPending,
      this.runtime.settings.persistentLabels,
    );
    this.worldRenderer.build(state);
    this.runtime.worldDisplayObjects = this.worldRenderer.displayObjectCount;
    this.runtime.geometryRevision = this.geometry.revision;
    if (previewEnabled()) this.requestPreviewImages();

    // Soft actor contact shadows (upper-left key light -> subtle offset down-right)
    this.dogShadow = this.add
      .ellipse(this.dogPos.x + 2, this.dogPos.y + 4, 24, 8, 0x1c1712, 0.24)
      .setDepth(actorDepth(this.dogPos.y) - 1);
    this.playerShadow = this.add
      .ellipse(this.playerPos.x + 2, this.playerPos.y + 3, 28, 10, 0x1c1712, 0.26)
      .setDepth(actorDepth(this.playerPos.y) - 1);

    this.dogSprite = this.add
      .image(this.dogPos.x, this.dogPos.y, 'dog-scout')
      .setDepth(actorDepth(this.dogPos.y))
      .setOrigin(0.5, 0.7);

    const playerKey = ensurePlayerTexture(this, state.appearance ?? { outfit: 'rust', hatBadge: 'star' });
    this.playerSprite = this.add
      .image(this.playerPos.x, this.playerPos.y, playerKey)
      .setDepth(actorDepth(this.playerPos.y))
      .setOrigin(0.5, 0.78);

    // Diegetic contextual proximity prompt: Solar-Gold [E] keycap + action label
    this.promptBg = this.add.graphics();
    this.promptKeyText = this.add
      .text(0, 0, 'E', {
        fontFamily: 'IBM Plex Mono, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#192A32',
      })
      .setOrigin(0.5, 0.5);
    this.promptText = this.add
      .text(0, 0, '', {
        fontFamily: 'IBM Plex Sans, system-ui, sans-serif',
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: '#F4EAD6',
      })
      .setOrigin(0, 0.5);
    this.promptContainer = this.add
      .container(0, 0, [this.promptBg, this.promptKeyText, this.promptText])
      .setDepth(PROMPT_DEPTH)
      .setVisible(false);

    if (import.meta.env.DEV) {
      this.overlay = new WorldGeometryOverlay(this, parseOverlayCategories(window.location.search));
      this.redrawOverlay();
    }

    const { width: worldW, height: worldH } = this.world.bounds;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.setZoom(this.targetZoom);
    this.cameras.main.startFollow(this.playerSprite, true, 0.11, 0.11);
    this.cameras.main.setBackgroundColor(this.world.terrain.palette.cliff);

    this.navMarker = new NavigationMarker(this);
    // Build the navigation grid during scene start (hidden by the transition), not on the first click.
    this.navigation.gridFor(this.geometry);
    this.emitNavigationStatus();

    // GUG-001 click-to-move: selecting an object walks to its cheapest reachable approach anchor and
    // interacts on arrival; selecting ground walks a planned route around obstacles.
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.runtime.paused) return;
      const point = { x: pointer.worldX, y: pointer.worldY };
      const selected = this.interactables.find(
        (obj) => Math.hypot(point.x - obj.x, point.y - obj.y) <= POINTER_SELECT_RADIUS,
      );
      if (selected) this.navigateToInteractable(selected, false);
      else this.navigateToPoint(point);
    });

    this.boundKeyDown = (event: KeyboardEvent) => {
      if (import.meta.env.DEV && event.code === 'F8') {
        event.preventDefault();
        this.overlay?.toggle();
        return;
      }
      if (this.runtime.paused) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      this.keysDown.add(event.code);
      if (event.code === this.runtime.settings.keyBindings.interact) {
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

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.cleanup());

    this.syncVisualState(state);
    this.updateNearbyInteractable();
  }

  /** Dev preview only: load the fixture images, then rebuild once so the renderer can use them. */
  private requestPreviewImages(): void {
    // Literal DEV guard so production builds drop the dynamic import and its images entirely.
    if (import.meta.env.DEV) {
      if (previewImagesRequested) return;
      previewImagesRequested = true;
      void import('./debug/geometryKitAssets.ts').then(({ GEOMETRY_KIT_IMAGE_URLS }) => {
        for (const [key, url] of Object.entries(GEOMETRY_KIT_IMAGE_URLS)) this.load.image(key, url);
        this.load.once(Phaser.Loader.Events.COMPLETE, () => {
          if (this.scene.isActive()) this.scene.restart({ runtime: this.runtime, location: this.location });
        });
        this.load.start();
      });
    }
  }

  private cleanup(): void {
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
    this.worldRenderer?.destroy();
    this.worldRenderer = null;
    this.runtime.worldDisplayObjects = 0;
    this.overlay?.destroy();
    this.overlay = null;
    this.navController.reset();
    this.navMarker?.destroy();
    this.navMarker = null;
    this.navigation.dispose();
    this.keysDown.clear();
  }

  public triggerInteract(): void {
    if (this.runtime.paused || !this.nearby) return;
    this.commitCheckpoint();
    this.runtime.callbacks.onInteract(this.nearby);
  }

  /** Landmark directory entry point. Both modes honour collision geometry; neither teleports on failure. */
  public travelToLandmark(interactableId: string, mode: LandmarkTravelMode): void {
    const obj = this.interactables.find((i) => i.id === interactableId);
    if (!obj) {
      this.notify(NAVIGATION_MESSAGES.landmark);
      return;
    }
    if (mode === 'guided') this.navigateToInteractable(obj, true);
    else this.placeAtInteractable(obj);
  }

  /**
   * Direct-access landmark travel (accessibility accommodation, unchanged v1.0 behaviour): places the
   * player at the nearest *clear* approach anchor without a walking sequence, then interacts.
   */
  private placeAtInteractable(obj: MapInteractable): void {
    const clearAnchors = obj.anchors.filter((a) => isPositionClear(this.geometry, a, PLAYER_FOOTPRINT));
    if (clearAnchors.length === 0) {
      this.notify(NAVIGATION_MESSAGES.landmark);
      return;
    }
    const anchor = selectApproachAnchor({ ...obj, anchors: clearAnchors }, this.playerPos);
    this.stopNavigation();
    this.playerPos = { x: anchor.x, y: anchor.y };
    this.playerSprite.setPosition(this.playerPos.x, this.playerPos.y).setDepth(actorDepth(this.playerPos.y));
    this.playerShadow.setPosition(this.playerPos.x + 2, this.playerPos.y + 3).setDepth(actorDepth(this.playerPos.y) - 1);
    this.dogPos = { x: anchor.x - 26, y: anchor.y + 14 };
    this.dogSprite.setPosition(this.dogPos.x, this.dogPos.y).setDepth(actorDepth(this.dogPos.y));
    this.dogShadow.setPosition(this.dogPos.x + 2, this.dogPos.y + 4).setDepth(actorDepth(this.dogPos.y) - 1);
    this.transitionsInside = automaticTransitionsAt(this.world, this.playerPos, PLAYER_FOOTPRINT);
    this.commitCheckpoint();
    this.updateNearbyInteractable();
    this.runtime.callbacks.onInteract(obj);
  }

  /** Applies live settings updates (camera view mode, persistent labels, keybindings). */
  public applySettings(settings: GameSettings): void {
    this.targetZoom = this.desiredZoom(settings);
    if (settings.reducedMotion && this.cameras?.main) {
      this.cameras.main.setZoom(this.targetZoom);
    }
    this.worldRenderer?.setPersistentLabels(settings.persistentLabels);
    this.updateNearbyInteractable();
  }

  /** Explicit cancel control (HUD "Stop"). */
  public cancelNavigation(): void {
    this.handleNavigationEvents(this.navController.cancel('explicit'));
  }

  public navigationDiagnostics() {
    const cam = this.cameras?.main;
    return {
      player: { x: this.playerPos.x, y: this.playerPos.y },
      camera: {
        scrollX: cam?.scrollX ?? 0,
        scrollY: cam?.scrollY ?? 0,
        zoom: cam?.zoom ?? 1,
        worldViewX: cam?.worldView.x ?? 0,
        worldViewY: cam?.worldView.y ?? 0,
      },
      navigationPhase: this.navController.phase,
      frame: this.game.loop.frame,
    };
  }

  private navigateToPoint(point: NavigationPoint): void {
    const intent: NavigationIntent = { kind: 'ground', guided: false };
    const result = this.navigation.findPath(this.geometry, {
      origin: this.playerPos,
      destination: point,
      allowNearbyDestination: true,
    });
    this.beginRoute(result, intent, point);
  }

  private navigateToInteractable(obj: MapInteractable, guided: boolean): void {
    const intent: NavigationIntent = { kind: 'interaction', interactionId: obj.id, guided };
    const result = this.navigation.findInteractionPath(this.geometry, this.playerPos, obj.anchors);
    this.beginRoute(result, intent, { x: obj.x, y: obj.y });
  }

  private beginRoute(result: NavigationResult, intent: NavigationIntent, requested: NavigationPoint): void {
    const events = this.navController.start(result, intent);
    if (result.status === 'success') {
      if (result.waypoints.length === 0) {
        // Already standing at the destination.
        this.navController.reset();
        this.navMarker?.clearRoute();
        this.emitNavigationStatus();
        this.handleArrival(intent);
        return;
      }
      this.navMarker?.showDestination(result.destination);
      this.redrawTrail();
    } else {
      this.navMarker?.showRejected(requested);
    }
    this.handleNavigationEvents(events.filter((e) => e.type !== 'cancelled' || e.reason !== 'replaced'));
    this.emitNavigationStatus();
  }

  private replanRoute = (from: NavigationPoint, intent: NavigationIntent): NavigationResult => {
    if (intent.kind === 'interaction') {
      const obj = this.interactables.find((i) => i.id === intent.interactionId);
      if (!obj) return { status: 'failure', reason: 'interaction-unavailable' };
      return this.navigation.findInteractionPath(this.geometry, from, obj.anchors);
    }
    const destination = this.navController.destination;
    if (!destination) return { status: 'failure', reason: 'unreachable' };
    return this.navigation.findPath(this.geometry, { origin: from, destination, allowNearbyDestination: false });
  };

  private handleNavigationEvents(events: readonly NavigationEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'arrived':
          this.navMarker?.clearRoute();
          this.handleArrival(event.intent);
          break;
        case 'cancelled':
          this.navMarker?.clearRoute();
          if (event.intent.guided && event.reason !== 'replaced') {
            this.notify(NAVIGATION_MESSAGES.guidedCancelled);
          }
          break;
        case 'failed':
          if (this.navController.destination === null) this.navMarker?.clearRoute();
          this.notify(failureMessage(event.reason, event.intent));
          break;
        case 'replanned':
          this.redrawTrail();
          break;
      }
    }
    if (events.some((e) => e.type !== 'replanned')) this.emitNavigationStatus();
  }

  /** Interactions run only on arrival, and only if the target is still in range (never on selection). */
  private handleArrival(intent: NavigationIntent): void {
    this.updateNearbyInteractable();
    if (intent.kind !== 'interaction') return;
    const obj = this.interactables.find((i) => i.id === intent.interactionId);
    if (!obj || !findInteractableInRange(this.playerPos, [obj])) {
      this.notify(NAVIGATION_MESSAGES.landmark);
      return;
    }
    this.commitCheckpoint();
    this.runtime.callbacks.onInteract(obj);
  }

  private stopNavigation(): void {
    if (this.navController.phase !== 'idle') {
      this.navController.reset();
      this.navMarker?.clearRoute();
      this.emitNavigationStatus();
    }
  }

  private redrawTrail(): void {
    if (this.navController.active && this.navController.intent?.guided) {
      this.navMarker?.drawTrail(this.playerPos, this.navController.remaining);
    }
  }

  private emitNavigationStatus(): void {
    const intent = this.navController.intent;
    const active = this.navController.active;
    const target = active && intent?.kind === 'interaction' ? this.interactables.find((i) => i.id === intent.interactionId) : undefined;
    this.runtime.callbacks.onNavigation?.({
      type: 'status',
      active,
      guided: active && (intent?.guided ?? false),
      targetName: target?.name ?? null,
    });
  }

  private notify(message: string): void {
    this.runtime.callbacks.onNavigation?.({ type: 'notice', message });
  }

  public commitCheckpoint(): void {
    if (Math.hypot(this.playerPos.x - this.lastCheckpointed.x, this.playerPos.y - this.lastCheckpointed.y) >= 2) {
      this.lastCheckpointed = { x: Math.round(this.playerPos.x), y: Math.round(this.playerPos.y) };
      gameStore.dispatch({ type: 'CHECKPOINT_POSITION', position: this.lastCheckpointed });
    }
  }

  /** Clears held input (pause, blur). An active route is suspended while paused, not discarded. */
  public clearKeys(): void {
    this.keysDown.clear();
  }

  private syncVisualState(state: GameState): void {
    const desiredPlayerKey = ensurePlayerTexture(this, state.appearance ?? { outfit: 'rust', hatBadge: 'star' });
    if (this.playerSprite && this.playerSprite.texture.key !== desiredPlayerKey) {
      this.playerSprite.setTexture(desiredPlayerKey);
    }
    this.worldRenderer?.sync(state);

    // Geometry invalidation: only when a collider's activeWhen condition changes.
    const signature = geometryStateSignature(this.world, state);
    if (signature !== this.geometrySignature) {
      this.geometrySignature = signature;
      this.geometry = resolveWorldGeometry(this.world, state);
      this.runtime.geometryRevision = this.geometry.revision;
      this.redrawOverlay();
    }
  }

  private redrawOverlay(): void {
    if (this.overlay && this.worldRenderer) {
      this.overlay.draw(this.world, this.geometry, this.worldRenderer.plan, this.interactables);
    }
  }

  private updateNearbyInteractable(): void {
    const nextNearby = findNearestInteractable(this.playerPos, this.interactables);
    if (nextNearby?.id !== this.nearby?.id) {
      this.nearby = nextNearby;
      this.runtime.callbacks.onNearbyChange(nextNearby);
    }

    if (this.nearby) {
      const keyLabel = this.runtime.settings.keyBindings.interact.replace('Key', '');
      this.promptKeyText.setText(keyLabel);
      this.promptText.setText(this.nearby.actionLabel);

      const keyBoxW = Math.max(20, this.promptKeyText.width + 10);
      const padLeft = 5;
      const gap = 7;
      const padRight = 10;
      const totalW = padLeft + keyBoxW + gap + this.promptText.width + padRight;
      const h = 26;
      const left = -totalW / 2;

      this.promptBg.clear();
      // Outer Midnight analog badge
      this.promptBg.fillStyle(0x192a32, 0.94);
      this.promptBg.fillRoundedRect(left, -h / 2, totalW, h, 7);
      this.promptBg.lineStyle(1.5, 0xd6a050, 0.95);
      this.promptBg.strokeRoundedRect(left, -h / 2, totalW, h, 7);
      // Warm Solar-Gold keycap on the left
      this.promptBg.fillStyle(0xd6a050, 1);
      this.promptBg.fillRoundedRect(left + padLeft, -h / 2 + 4, keyBoxW, h - 8, 4);

      this.promptKeyText.setPosition(left + padLeft + keyBoxW / 2, 0);
      this.promptText.setPosition(left + padLeft + keyBoxW + gap, 0);
      this.promptContainer.setPosition(this.nearby.x, this.nearby.y - 26);
      this.promptContainer.setVisible(true);
    } else {
      this.promptContainer.setVisible(false);
    }
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    const reducedMotion = this.runtime.settings.reducedMotion;

    // Smooth camera zoom transitions (instant under reduced motion)
    const cam = this.cameras.main;
    if (Math.abs(cam.zoom - this.targetZoom) > 0.002) {
      cam.setZoom(reducedMotion ? this.targetZoom : Phaser.Math.Linear(cam.zoom, this.targetZoom, Math.min(1, dt * 8)));
    } else if (cam.zoom !== this.targetZoom) {
      cam.setZoom(this.targetZoom);
    }

    // Beacon pulse & ambient ranch atmosphere (honours reduced motion).
    const rings = this.worldRenderer?.markerRings;
    if (rings) {
      let pulseScale = 1;
      if (!reducedMotion) {
        this.pulseTime += dt * 2.4;
        pulseScale = 1 + Math.sin(this.pulseTime) * 0.08;
      }
      for (const ring of rings.values()) ring.setScale(pulseScale);
    }

    this.worldRenderer?.updateAmbient(dt, reducedMotion);
    this.navMarker?.update(deltaMs, reducedMotion);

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

    let moved = false;

    if (Math.abs(vx) > 0.01 || Math.abs(vy) > 0.01) {
      // Manual input always wins and cancels automated travel.
      if (this.navController.active) this.handleNavigationEvents(this.navController.cancel('manual-input'));
      const len = Math.hypot(vx, vy);
      const next = resolveMovement(this.playerPos, (vx / len) * PLAYER_SPEED * dt, (vy / len) * PLAYER_SPEED * dt, this.geometry);
      moved = next.x !== this.playerPos.x || next.y !== this.playerPos.y;
      this.playerPos = next;
    } else if (this.navController.active) {
      // Route following uses the same collision-checked movement as manual input.
      const step = this.navController.step(
        this.playerPos,
        PLAYER_SPEED * dt,
        dt * 1000,
        (from, dx, dy) => resolveMovement(from, dx, dy, this.geometry),
        this.replanRoute,
      );
      this.playerPos = step.position;
      moved = step.moved;
      if (this.navController.active) this.redrawTrail();
      this.handleNavigationEvents(step.events);
    }

    let bobY = 0;
    if (moved && !reducedMotion) {
      this.walkAnimTime += dt * 12;
      bobY = Math.abs(Math.sin(this.walkAnimTime)) * -2.5;
    }
    this.playerSprite.setPosition(this.playerPos.x, this.playerPos.y + bobY).setDepth(actorDepth(this.playerPos.y));
    this.playerShadow.setPosition(this.playerPos.x + 2, this.playerPos.y + 3).setDepth(actorDepth(this.playerPos.y) - 1);

    const prevDog = this.dogPos;
    this.dogPos = stepCompanionFollow(this.dogPos, this.playerPos, this.geometry, dt);
    const dogMoved = Math.hypot(this.dogPos.x - prevDog.x, this.dogPos.y - prevDog.y) > 0.25;
    let dogIdleY = 0;
    let dogScaleY = 1;
    if (!reducedMotion) {
      this.scoutIdleTime += dt;
      if (dogMoved) {
        dogIdleY = Math.abs(Math.sin(this.scoutIdleTime * 14)) * -2;
      } else {
        // Gentle idle breathing & occasional curious perk every ~5 seconds
        dogScaleY = 1 + Math.sin(this.scoutIdleTime * 2.6) * 0.025;
        const cycle = this.scoutIdleTime % 5.2;
        if (cycle < 0.28) {
          dogIdleY = -Math.sin((cycle / 0.28) * Math.PI) * 2.4;
        }
      }
    }
    this.dogSprite
      .setPosition(this.dogPos.x, this.dogPos.y + dogIdleY)
      .setScale(1, dogScaleY)
      .setDepth(actorDepth(this.dogPos.y));
    this.dogShadow.setPosition(this.dogPos.x + 2, this.dogPos.y + 4).setDepth(actorDepth(this.dogPos.y) - 1);

    if (this.playerPos.x < this.dogPos.x - 4) {
      this.dogSprite.setFlipX(true);
    } else if (this.playerPos.x > this.dogPos.x + 4) {
      this.dogSprite.setFlipX(false);
    }

    this.worldRenderer?.updateOcclusion(
      {
        x: this.playerPos.x + PLAYER_SPRITE_BOX.left,
        y: this.playerPos.y + PLAYER_SPRITE_BOX.top,
        width: PLAYER_SPRITE_BOX.width,
        height: PLAYER_SPRITE_BOX.height,
      },
      reducedMotion,
      dt,
    );

    this.updateNearbyInteractable();

    if (moved && this.hasAutomaticTransitions) {
      const { triggered, inside } = stepAutomaticTransitions(this.world, this.playerPos, PLAYER_FOOTPRINT, this.transitionsInside);
      this.transitionsInside = inside;
      if (triggered) {
        this.commitCheckpoint();
        this.runtime.callbacks.onAutomaticTransition?.(triggered.destinationMapId);
      }
    }

    this.checkpointAccumulatorMs += deltaMs;
    if (this.checkpointAccumulatorMs >= 2500) {
      this.checkpointAccumulatorMs = 0;
      this.commitCheckpoint();
    }
  }
}
