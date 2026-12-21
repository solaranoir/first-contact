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
  type Direction,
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
import {
  COWGIRL_ASSET_IDS,
  COWGIRL_BOX,
  COWGIRL_DISPLAY,
  COWGIRL_ORIGIN,
  PLAYER_SOLE_OFFSET,
  cowgirlAssetId,
  facingFor,
} from '../content/assets/characterArt.ts';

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

/** Facings follow S-8 / DirectionSchema. */
type Facing = Direction;

/** Scout's R3 files still use view names (GUG-041 owns their rename). */
const SCOUT_VIEW: Record<Facing, string> = { south: 'front', east: 'right', north: 'back', west: 'left' };

const PLAYER_SPEED = 190;
/** Pointer radius (world px) around an interaction focus that counts as selecting the object. */
const POINTER_SELECT_RADIUS = 36;

const SCOUT_DISPLAY = { width: 36, height: 28 } as const;
/** GUG-040: the drawn cowgirl around the actor position (22×46, soles on the v1.0 line). */
const PLAYER_SPRITE_BOX = COWGIRL_BOX;
/** Shorter steps keep the current facing, so route jitter doesn't flip a character. */
const FACING_MIN_STEP = 0.15;
/** S-9 contact shadow: Midnight #192A32, offset down-right. */
const SHADOW_COLOR = 0x192a32;
/** Overview locator ring centred on the drawn cowgirl. */
const PLAYER_RING_OFFSET_Y = COWGIRL_BOX.top + COWGIRL_BOX.height / 2;
const RANCH_BASE_FOLLOW_OFFSET_Y = 38;

const PREVIEW_PARAM = 'geometry-kit';
let previewImagesRequested = false;

function previewEnabled(): boolean {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).get('worldPreview') === PREVIEW_PARAM;
}

function facingFromDelta(dx: number, dy: number, fallback: Facing): Facing {
  return facingFor(dx, dy, fallback, FACING_MIN_STEP);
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
  private overviewPlayerRing!: Phaser.GameObjects.Arc;
  private overviewDogRing!: Phaser.GameObjects.Arc;
  private promptContainer!: Phaser.GameObjects.Container;
  private promptKeyText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private promptBg!: Phaser.GameObjects.Graphics;

  private playerPos: Position = { x: 608, y: 544 };
  private dogPos: Position = { x: 580, y: 562 };
  private playerFacing: Facing = 'south';
  private dogFacing: Facing = 'east';
  private usingCowgirlArt = false;
  private usingScoutArt = false;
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
  private cowgirlIdleTime = 0;
  private scoutIdleTime = 0;
  private pulseTime = 0;
  private targetZoom = 1;
  private overviewTargetScroll = { x: 0, y: 0 };

  private boundKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private boundKeyUp: ((e: KeyboardEvent) => void) | null = null;
  private boundBlur: (() => void) | null = null;
  private boundResize: (() => void) | null = null;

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
    this.playerFacing = 'south';
    this.dogFacing = 'east';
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

  private isOverviewActive(settings: GameSettings = this.runtime.settings): boolean {
    return (this.location === 'ranch' || this.location === 'canyon') && settings.cameraView === 'overview';
  }

  /** Computes a HUD-safe fit zoom so every landmark stays unclipped in Overview mode. */
  private computeOverviewZoom(): number {
    const cam = this.cameras?.main;
    const viewW = cam?.width ?? 1280;
    const viewH = cam?.height ?? 720;
    const { width: worldW, height: worldH } = this.world.bounds;
    const fitW = (viewW - 24) / worldW;
    const fitH = (viewH - 92) / worldH;
    return Math.max(0.45, Math.min(1, fitW, fitH));
  }

  private desiredZoom(settings: GameSettings): number {
    if (this.location === 'ranch') {
      return settings.cameraView === 'overview' ? this.computeOverviewZoom() : 1.5;
    }
    if (this.location === 'canyon') {
      return settings.cameraView === 'overview' ? this.computeOverviewZoom() : 1;
    }
    return 1;
  }

  private resolveCowgirlTexture(facing: Facing, state: GameState): { key: string; isArt: boolean } {
    const artKey = cowgirlAssetId(state.appearance?.outfit ?? 'rust', facing);
    if (this.textures.exists(artKey)) return { key: artKey, isArt: true };
    return { key: ensurePlayerTexture(this, state.appearance ?? { outfit: 'rust', hatBadge: 'star' }), isArt: false };
  }

  private resolveScoutTexture(facing: Facing): { key: string; isArt: boolean } {
    const artKey = `art.scout-${SCOUT_VIEW[facing]}`;
    if (this.textures.exists(artKey)) return { key: artKey, isArt: true };
    return { key: 'dog-scout', isArt: false };
  }

  private applyCameraMode(instant: boolean): void {
    const cam = this.cameras?.main;
    if (!cam) return;
    const { width: worldW, height: worldH } = this.world.bounds;
    this.targetZoom = this.desiredZoom(this.runtime.settings);
    const overviewActive = this.isOverviewActive();
    this.worldRenderer?.setOverviewBackdropVisible(overviewActive);

    if (overviewActive) {
      cam.stopFollow();
      cam.removeBounds();
      // Center the full map slightly below the compact top HUD bar so zero landmarks overlap or clip
      const centerX = worldW * 0.5;
      const centerY = worldH * 0.5 - 28;
      this.overviewTargetScroll = {
        x: centerX - cam.width * 0.5,
        y: centerY - cam.height * 0.5,
      };
      if (instant || this.runtime.settings.reducedMotion) {
        cam.setZoom(this.targetZoom);
        cam.setScroll(this.overviewTargetScroll.x, this.overviewTargetScroll.y);
      }
    } else {
      cam.setBounds(0, 0, worldW, worldH);
      cam.startFollow(this.playerSprite, true, 0.11, 0.11);
      cam.setFollowOffset(0, this.location === 'ranch' ? RANCH_BASE_FOLLOW_OFFSET_Y : 0);
      if (instant || this.runtime.settings.reducedMotion) {
        cam.setZoom(this.targetZoom);
      }
    }
  }

  /**
   * GUG-037: queue only the production art needed for the active map (plus approved characters).
   * Phaser runs preload before create on every (re)start and textures persist across restarts,
   * so switching maps loads each biome's art lazily once without blocking initial Ranch startup.
   */
  preload(): void {
    const needed = new Set<string>([
      ...COWGIRL_ASSET_IDS,
      'art.scout-front',
      'art.scout-right',
      'art.scout-back',
      'art.scout-left',
    ]);
    if (this.world.terrain.groundTexture) needed.add(this.world.terrain.groundTexture.assetId);
    if (this.world.terrain.pathTexture) needed.add(this.world.terrain.pathTexture.assetId);
    for (const obj of this.world.objects) {
      for (const v of obj.visuals) needed.add(v.assetId);
      for (const occ of obj.occlusion) {
        if (occ.visual) needed.add(occ.visual.assetId);
      }
    }
    for (const key of needed) {
      const url = PRODUCTION_IMAGE_URLS[key];
      if (url && !this.textures.exists(key)) this.load.image(key, url);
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

    // Small soft elliptical character contact shadows (upper-left key light -> subtle offset down-right)
    this.dogShadow = this.add
      .ellipse(this.dogPos.x + 2, this.dogPos.y + 1, 24, 7, 0x1c1712, 0.22)
      .setDepth(actorDepth(this.dogPos.y) - 1);
    this.playerShadow = this.add
      .ellipse(this.playerPos.x + 2, this.playerPos.y + PLAYER_SOLE_OFFSET, 24, 8, SHADOW_COLOR, 0.3)
      .setDepth(actorDepth(this.playerPos.y) - 1);

    // Approved R3 Scout Brittany spaniel (72x56 @2x -> 36x28 world units)
    const scoutTex = this.resolveScoutTexture(this.dogFacing);
    this.usingScoutArt = scoutTex.isArt;
    this.dogSprite = this.add
      .image(this.dogPos.x, this.dogPos.y, scoutTex.key)
      .setDepth(actorDepth(this.dogPos.y))
      .setOrigin(0.5, scoutTex.isArt ? 0.92 : 0.7);
    if (scoutTex.isArt) this.dogSprite.setDisplaySize(SCOUT_DISPLAY.width, SCOUT_DISPLAY.height);

    // GUG-040: R2 cowgirl in the chosen jacket (44x92 @2x -> 22x46 world units, soles on the v1.0 line)
    const playerTex = this.resolveCowgirlTexture(this.playerFacing, state);
    this.usingCowgirlArt = playerTex.isArt;
    this.playerSprite = this.add
      .image(this.playerPos.x, this.playerPos.y, playerTex.key)
      .setDepth(actorDepth(this.playerPos.y))
      .setOrigin(0.5, playerTex.isArt ? COWGIRL_ORIGIN.y : 0.78);
    if (playerTex.isArt) this.playerSprite.setDisplaySize(COWGIRL_DISPLAY.width, COWGIRL_DISPLAY.height);

    // Overview-only subtle character locator rings so Juno & Scout are easy to find without enlarging sprites (Review §11)
    this.overviewPlayerRing = this.add
      .circle(this.playerPos.x, this.playerPos.y + PLAYER_RING_OFFSET_Y, 26, 0xf4ead6, 0.12)
      .setStrokeStyle(2.5, 0xf4ead6, 0.92)
      .setDepth(PROMPT_DEPTH - 2)
      .setVisible(false);
    this.overviewDogRing = this.add
      .circle(this.dogPos.x, this.dogPos.y - 10, 15, 0xd6a050, 0.14)
      .setStrokeStyle(2, 0xe6b86e, 0.85)
      .setDepth(PROMPT_DEPTH - 2)
      .setVisible(false);

    // Compact world-space [E] indicator (bottom HUD panel serves as the primary action prompt, Review §11)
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
      .setOrigin(0, 0.5)
      .setVisible(false);
    this.promptContainer = this.add
      .container(0, 0, [this.promptBg, this.promptKeyText, this.promptText])
      .setDepth(PROMPT_DEPTH)
      .setVisible(false);

    if (import.meta.env.DEV) {
      this.overlay = new WorldGeometryOverlay(this, parseOverlayCategories(window.location.search));
      this.redrawOverlay();
    }

    // Use warm outer desert sand outside the ranch perimeter and muted terracotta beyond the Badlands rim
    this.cameras.main.setBackgroundColor(
      this.location === 'ranch' ? '#C7A579' : this.location === 'canyon' ? '#BC7C5E' : this.world.terrain.palette.cliff,
    );
    this.applyCameraMode(true);
    this.boundResize = () => {
      if (this.isOverviewActive()) this.applyCameraMode(true);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, this.boundResize);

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
    if (this.boundResize) {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.boundResize);
      this.boundResize = null;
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
    this.playerFacing = facingFromDelta(obj.x - anchor.x, obj.y - anchor.y, this.playerFacing);
    this.applyPlayerTexture(gameStore.getSnapshot());
    this.playerSprite.setPosition(this.playerPos.x, this.playerPos.y).setDepth(actorDepth(this.playerPos.y));
    this.playerShadow.setPosition(this.playerPos.x + 2, this.playerPos.y + PLAYER_SOLE_OFFSET).setDepth(actorDepth(this.playerPos.y) - 1);
    this.dogPos = { x: anchor.x - 26, y: anchor.y + 14 };
    this.dogFacing = facingFromDelta(this.playerPos.x - this.dogPos.x, this.playerPos.y - this.dogPos.y, this.dogFacing);
    this.applyScoutTexture();
    this.dogSprite.setPosition(this.dogPos.x, this.dogPos.y).setDepth(actorDepth(this.dogPos.y));
    this.dogShadow.setPosition(this.dogPos.x + 2, this.dogPos.y + 1).setDepth(actorDepth(this.dogPos.y) - 1);
    this.transitionsInside = automaticTransitionsAt(this.world, this.playerPos, PLAYER_FOOTPRINT);
    this.commitCheckpoint();
    this.updateNearbyInteractable();
    this.runtime.callbacks.onInteract(obj);
  }

  /** Applies live settings updates (camera view mode, persistent labels, keybindings). */
  public applySettings(settings: GameSettings): void {
    this.runtime.settings = settings;
    this.applyCameraMode(false);
    this.worldRenderer?.setPersistentLabels(settings.persistentLabels);
    this.updateNearbyInteractable();
  }

  /** Explicit cancel control (HUD "Stop"). */
  public cancelNavigation(): void {
    this.handleNavigationEvents(this.navController.cancel('explicit'));
  }

  public navigationDiagnostics() {
    const cam = this.cameras?.main;
    const cameraMode = this.isOverviewActive()
      ? 'overview'
      : this.location === 'ranch' && this.nearby
        ? 'inspection'
        : 'exploration';
    return {
      player: { x: this.playerPos.x, y: this.playerPos.y },
      camera: {
        scrollX: cam?.scrollX ?? 0,
        scrollY: cam?.scrollY ?? 0,
        zoom: cam?.zoom ?? 1,
        worldViewX: cam?.worldView.x ?? 0,
        worldViewY: cam?.worldView.y ?? 0,
        worldViewWidth: cam?.worldView.width ?? 0,
        worldViewHeight: cam?.worldView.height ?? 0,
      },
      navigationPhase: this.navController.phase,
      cameraMode,
      playerTexture: this.playerSprite?.texture?.key ?? '',
      dogTexture: this.dogSprite?.texture?.key ?? '',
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

  private turnPlayer(facing: Facing): void {
    if (facing === this.playerFacing) return;
    this.playerFacing = facing;
    this.applyPlayerTexture(gameStore.getSnapshot());
  }

  private applyPlayerTexture(state: GameState): void {
    if (!this.playerSprite) return;
    const tex = this.resolveCowgirlTexture(this.playerFacing, state);
    this.usingCowgirlArt = tex.isArt;
    if (this.playerSprite.texture.key !== tex.key) {
      this.playerSprite.setTexture(tex.key);
      this.playerSprite.setOrigin(0.5, tex.isArt ? COWGIRL_ORIGIN.y : 0.78);
      if (tex.isArt) this.playerSprite.setDisplaySize(COWGIRL_DISPLAY.width, COWGIRL_DISPLAY.height);
      else this.playerSprite.setScale(1, 1);
    }
  }

  private applyScoutTexture(): void {
    if (!this.dogSprite) return;
    const tex = this.resolveScoutTexture(this.dogFacing);
    this.usingScoutArt = tex.isArt;
    if (this.dogSprite.texture.key !== tex.key) {
      this.dogSprite.setTexture(tex.key);
      this.dogSprite.setOrigin(0.5, tex.isArt ? 0.92 : 0.7);
      if (tex.isArt) this.dogSprite.setDisplaySize(SCOUT_DISPLAY.width, SCOUT_DISPLAY.height);
      else this.dogSprite.setScale(1, 1);
    }
  }

  private syncVisualState(state: GameState): void {
    this.applyPlayerTexture(state);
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

      // Compact world-space [E] badge: bottom HUD bar carries the full action label (Review §11)
      const keyBoxW = Math.max(20, this.promptKeyText.width + 10);
      const totalW = keyBoxW + 8;
      const h = 24;
      const left = -totalW / 2;

      this.promptBg.clear();
      this.promptBg.fillStyle(0x192a32, 0.94);
      this.promptBg.fillRoundedRect(left, -h / 2, totalW, h, 6);
      this.promptBg.lineStyle(1.5, 0xd6a050, 0.95);
      this.promptBg.strokeRoundedRect(left, -h / 2, totalW, h, 6);
      this.promptBg.fillStyle(0xd6a050, 1);
      this.promptBg.fillRoundedRect(left + 4, -h / 2 + 4, keyBoxW, h - 8, 4);

      this.promptKeyText.setPosition(0, 0);
      this.promptContainer.setPosition(this.nearby.x, this.nearby.y - 26);
      this.promptContainer.setVisible(true);
    } else {
      this.promptContainer.setVisible(false);
    }
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    const reducedMotion = this.runtime.settings.reducedMotion;

    // 3-mode camera transitions: Overview fitZoom, Exploration smooth follow, Inspection gentle focus bias
    const cam = this.cameras.main;
    const camLerp = Math.min(1, dt * 8);
    if (Math.abs(cam.zoom - this.targetZoom) > 0.002) {
      cam.setZoom(reducedMotion ? this.targetZoom : Phaser.Math.Linear(cam.zoom, this.targetZoom, camLerp));
    } else if (cam.zoom !== this.targetZoom) {
      cam.setZoom(this.targetZoom);
    }

    const overviewOn = this.isOverviewActive();
    if (overviewOn) {
      const dx = Math.abs(cam.scrollX - this.overviewTargetScroll.x);
      const dy = Math.abs(cam.scrollY - this.overviewTargetScroll.y);
      if (reducedMotion || (dx < 0.25 && dy < 0.25)) {
        cam.setScroll(this.overviewTargetScroll.x, this.overviewTargetScroll.y);
      } else {
        cam.setScroll(
          Phaser.Math.Linear(cam.scrollX, this.overviewTargetScroll.x, camLerp),
          Phaser.Math.Linear(cam.scrollY, this.overviewTargetScroll.y, camLerp),
        );
      }
    } else if (this.location === 'ranch') {
      // Exploration default HUD-safe offset + subtle Inspection focus bias toward nearby landmark
      const targetOffX = this.nearby
        ? Phaser.Math.Clamp((this.playerPos.x - this.nearby.x) * 0.25, -48, 48)
        : 0;
      const targetOffY =
        RANCH_BASE_FOLLOW_OFFSET_Y +
        (this.nearby ? Phaser.Math.Clamp((this.playerPos.y - this.nearby.y) * 0.25, -36, 36) : 0);
      const oxDiff = Math.abs(cam.followOffset.x - targetOffX);
      const oyDiff = Math.abs(cam.followOffset.y - targetOffY);
      if (reducedMotion || (oxDiff < 0.15 && oyDiff < 0.15)) {
        cam.setFollowOffset(targetOffX, targetOffY);
      } else {
        cam.setFollowOffset(
          Phaser.Math.Linear(cam.followOffset.x, targetOffX, Math.min(1, dt * 6)),
          Phaser.Math.Linear(cam.followOffset.y, targetOffY, Math.min(1, dt * 6)),
        );
      }
    }

    // Beacon pulse & ambient ranch atmosphere (honours reduced motion).
    const rings = this.worldRenderer?.markerRings;
    let pulseScale = 1;
    if (!reducedMotion) {
      this.pulseTime += dt * 2.4;
      pulseScale = 1 + Math.sin(this.pulseTime) * 0.08;
    }
    if (rings) {
      for (const ring of rings.values()) ring.setScale(pulseScale);
    }

    // Overview-only subtle character locator rings around Juno & Scout (Review §11)
    if (this.overviewPlayerRing && this.overviewDogRing) {
      this.overviewPlayerRing
        .setVisible(overviewOn)
        .setPosition(this.playerPos.x, this.playerPos.y + PLAYER_RING_OFFSET_Y)
        .setScale(reducedMotion ? 1 : 0.96 + Math.sin(this.pulseTime * 0.9) * 0.08);
      this.overviewDogRing
        .setVisible(overviewOn)
        .setPosition(this.dogPos.x, this.dogPos.y - 10)
        .setScale(reducedMotion ? 1 : 0.96 + Math.cos(this.pulseTime * 0.9) * 0.06);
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

    const prevPlayer = this.playerPos;
    let moved = false;
    const manualInput = Math.abs(vx) > 0.01 || Math.abs(vy) > 0.01;

    if (manualInput) {
      // Manual input always wins and cancels automated travel.
      if (this.navController.active) this.handleNavigationEvents(this.navController.cancel('manual-input'));
      const len = Math.hypot(vx, vy);
      // GUG-040: face the input direction, even when a collider stops the step.
      this.turnPlayer(facingFor(vx, vy, this.playerFacing));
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

    // Route following faces the step taken (manual input turned above). Then restrained
    // walk/breathing motion; frame animation is GUG-042.
    if (moved && !manualInput) {
      this.turnPlayer(facingFromDelta(this.playerPos.x - prevPlayer.x, this.playerPos.y - prevPlayer.y, this.playerFacing));
    }

    // Art is exactly 2x (S-5), so it draws at half scale.
    const cowgirlBaseScale = this.usingCowgirlArt ? 0.5 : 1;
    let bobY = 0;
    let cowgirlScaleY = cowgirlBaseScale;
    let cowgirlRot = 0;

    if (!reducedMotion) {
      this.cowgirlIdleTime += dt;
      if (moved) {
        this.walkAnimTime += dt * 12;
        bobY = Math.abs(Math.sin(this.walkAnimTime)) * -2.2;
        cowgirlRot = Math.sin(this.walkAnimTime) * 0.032;
      } else {
        // Gentle idle breathing
        cowgirlScaleY = cowgirlBaseScale * (1 + Math.sin(this.cowgirlIdleTime * 2.1) * 0.018);
      }
    }

    this.playerSprite
      .setPosition(this.playerPos.x, this.playerPos.y + bobY)
      .setScale(cowgirlBaseScale, cowgirlScaleY)
      .setRotation(cowgirlRot)
      .setDepth(actorDepth(this.playerPos.y));
    this.playerShadow
      .setPosition(this.playerPos.x + 2, this.playerPos.y + PLAYER_SOLE_OFFSET)
      .setDepth(actorDepth(this.playerPos.y) - 1);

    // Update R3 Scout 4-way facing + restrained trot/breathing/tail-wag idle life
    const prevDog = this.dogPos;
    this.dogPos = stepCompanionFollow(this.dogPos, this.playerPos, this.geometry, dt);
    const dogDx = this.dogPos.x - prevDog.x;
    const dogDy = this.dogPos.y - prevDog.y;
    const dogMoved = Math.hypot(dogDx, dogDy) > 0.25;

    const desiredDogFacing = dogMoved
      ? facingFromDelta(dogDx, dogDy, this.dogFacing)
      : Math.hypot(this.playerPos.x - this.dogPos.x, this.playerPos.y - this.dogPos.y) > 10
        ? facingFromDelta(this.playerPos.x - this.dogPos.x, this.playerPos.y - this.dogPos.y, this.dogFacing)
        : this.dogFacing;
    if (desiredDogFacing !== this.dogFacing) {
      this.dogFacing = desiredDogFacing;
      this.applyScoutTexture();
    }

    const scoutBaseScale = this.usingScoutArt ? 0.5 : 1;
    let dogIdleY = 0;
    let dogScaleY = scoutBaseScale;
    let dogRot = 0;
    if (!reducedMotion) {
      this.scoutIdleTime += dt;
      if (dogMoved) {
        dogIdleY = Math.abs(Math.sin(this.scoutIdleTime * 15)) * -2;
        dogRot = Math.sin(this.scoutIdleTime * 15) * 0.025;
      } else {
        // Calm idle breathing, periodic happy tail sway, and occasional curious perk
        dogScaleY = scoutBaseScale * (1 + Math.sin(this.scoutIdleTime * 2.5) * 0.024);
        const wagCycle = this.scoutIdleTime % 4.5;
        if (wagCycle < 1.1) {
          dogRot = Math.sin(this.scoutIdleTime * 11) * 0.022;
        }
        const perkCycle = this.scoutIdleTime % 6.0;
        if (perkCycle < 0.26) {
          dogIdleY = -Math.sin((perkCycle / 0.26) * Math.PI) * 2.0;
        }
      }
    }
    this.dogSprite
      .setPosition(this.dogPos.x, this.dogPos.y + dogIdleY)
      .setScale(scoutBaseScale, dogScaleY)
      .setRotation(dogRot)
      .setDepth(actorDepth(this.dogPos.y));
    this.dogShadow
      .setPosition(this.dogPos.x + 2, this.dogPos.y + 1)
      .setDepth(actorDepth(this.dogPos.y) - 1);

    if (!this.usingScoutArt) {
      if (this.playerPos.x < this.dogPos.x - 4) this.dogSprite.setFlipX(true);
      else if (this.playerPos.x > this.dogPos.x + 4) this.dogSprite.setFlipX(false);
    } else {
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
