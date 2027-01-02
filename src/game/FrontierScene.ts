import Phaser from 'phaser';
import { WASHES, lightingAt, type Lighting } from './rendering/lighting.ts';
import { COWGIRL_BOX } from '../content/assets/characterArt.ts';
import {
  GEOMETRY_KIT_ASSETS,
  applyGeometryKitPreview,
  worldMapFor,
  worldMapInputFor,
  type AssetDefinition,
  type MapInteractable,
} from '../content/index.ts';
import { gameStore, type GameState, type Location } from '../domain/index.ts';
import type { GameSettings } from '../persistence/settingsRepository.ts';
import {
  WorldMapDefinitionSchema,
  createNavigationService,
  geometryStateSignature,
  resolveInteractables,
  resolveWorldGeometry,
  type NavigationIntent,
  type WorldGeometry,
  type WorldMapDefinition,
} from '../world/index.ts';
import { PlayerView } from './actors/playerView.ts';
import { ScoutView } from './actors/scoutView.ts';
import { INTERACTION_ACTION } from '../world/interactionActions.ts';
import type { InteractableKind } from '../world/schemas.ts';
import type { GameBridgeCallbacks, LandmarkTravelMode, VirtualInputVector } from './bridge.ts';
import { CameraDirector } from './camera/cameraDirector.ts';
import { CompanionStatusTracker } from './companion/companionStatus.ts';
import { cameraModeFor } from './camera/cameraModes.ts';
import { ScoutCompanion } from './companion/scoutCompanion.ts';
import { STRIDE, StrideCounter } from '../audio/foley.ts';
import { WorldGeometryOverlay, parseOverlayCategories } from './debug/worldGeometryOverlay.ts';
import { KeyboardInput, NO_MOVEMENT, hasMovementInput } from './input/keyboardInput.ts';
import { InteractionController } from './interaction/interactionController.ts';
import { PlayerMovement } from './movement/playerMovement.ts';
import { NAVIGATION_MESSAGES } from './navigation/navigationMessages.ts';
import { RouteDirector } from './navigation/routeDirector.ts';
import { PRODUCTION_IMAGE_URLS } from './rendering/productionArt.ts';
import { measureTextureMemory, sceneImageIds, texturesToRelease } from './rendering/assetLoading.ts';

const PRODUCTION_KEYS: ReadonlySet<string> = new Set(Object.keys(PRODUCTION_IMAGE_URLS));
import { WorldRenderer } from './rendering/worldRenderer.ts';
import { ensureSharedSprites } from './sprites.ts';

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

const PREVIEW_PARAM = 'geometry-kit';
let previewImagesRequested = false;

function previewEnabled(): boolean {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).get('worldPreview') === PREVIEW_PARAM;
}

/**
 * GUG-006: the scene wires the world's parts together and owns the frame order. Each part lives
 * in its own module:
 * - world rendering: rendering/worldRenderer.ts; camera: camera/cameraDirector.ts
 * - player: movement/playerMovement.ts (state and rules), actors/playerView.ts (drawing)
 * - companion: companion/scoutCompanion.ts + scoutFollower.ts (behaviour), actors/scoutView.ts (drawing)
 * - interactions: interaction/interactionController.ts; route travel: navigation/routeDirector.ts
 * - keyboard: input/keyboardInput.ts
 * The scene keeps the world model (map, geometry), the store subscription and the bridge API.
 */
/** How close Scout must be to react to something the player uses (world units). */
const SCOUT_EXCITE_RANGE = 140;

export class FrontierScene extends Phaser.Scene {
  private runtime!: FrontierSceneRuntime;
  private location: Location = 'ranch';
  private world!: WorldMapDefinition;
  private geometry!: WorldGeometry;
  private geometrySignature = '';
  private worldRenderer: WorldRenderer | null = null;
  private overlay: WorldGeometryOverlay | null = null;

  private movement!: PlayerMovement;
  private playerView!: PlayerView;
  private companion!: ScoutCompanion;
  private companionStatus = new CompanionStatusTracker();
  private readonly playerStride = new StrideCounter(STRIDE.player);
  private readonly scoutStride = new StrideCounter(STRIDE.scout);
  /** Scout's own navigation service (GUG-011); its grid cache outlives restarts like the player's. */
  private readonly scoutNavigation = createNavigationService();
  private scoutView!: ScoutView;
  private interactions!: InteractionController;
  /** GUG-053: play time on this map, for a passing day, and the lighting now. */
  private playSeconds = 0;
  private lighting: Lighting = { time: 'day', wash: WASHES.day };
  private camera!: CameraDirector;
  private keyboard!: KeyboardInput;
  /** One per scene instance: the navigation service's grid cache outlives restarts. */
  private readonly routes = new RouteDirector({
    geometry: () => this.geometry,
    playerPosition: () => this.movement.position,
    findInteractable: (id) => this.interactions.find(id),
    onNavigation: (update) => this.runtime.callbacks.onNavigation?.(update),
    onArrival: (intent) => this.handleArrival(intent),
  });

  private unsubscribeStore: (() => void) | null = null;
  private pulseTime = 0;

  constructor() {
    super({ key: 'FrontierScene' });
  }

  init(data: { runtime: FrontierSceneRuntime; location?: Location }): void {
    this.runtime = data.runtime;
    const snap = gameStore.getSnapshot();
    this.location = data.location ?? snap.location;
    this.world = this.loadWorld(this.location);
    this.geometrySignature = geometryStateSignature(this.world, snap);
    this.geometry = resolveWorldGeometry(this.world, snap);
    this.movement = new PlayerMovement(this.world, snap.position);
    this.companion = new ScoutCompanion(snap.position, this.geometry, this.scoutNavigation);
    this.companionStatus = new CompanionStatusTracker();
    this.runtime.callbacks.onCompanionStatus?.(this.companionStatus.status);
    this.playerView = new PlayerView(this, this.movement.facing);
    this.scoutView = new ScoutView(this, this.companion.state.facing);
    this.interactions = new InteractionController(this, resolveInteractables(this.world), (obj) =>
      this.runtime.callbacks.onNearbyChange(obj),
    );
    this.keyboard = new KeyboardInput({
      isPaused: () => this.runtime.paused,
      interactCode: () => this.runtime.settings.keyBindings.interact,
      onInteract: () => this.triggerInteract(),
      onToggleOverlay: () => this.overlay?.toggle(),
      onHeldInputLost: () => this.clearKeys(),
    });
    // GUG-013: nothing held before a scene change (keys or the on-screen stick) carries into it.
    this.runtime.virtualInput = NO_MOVEMENT;
    // Routes never survive a scene change or save restore: navigation always starts idle.
    this.routes.reset();
    this.worldRenderer = null;
    this.overlay = null;
    this.camera = new CameraDirector(this, {
      location: this.location,
      world: this.world,
      settings: () => this.runtime.settings,
      setOverviewBackdrop: (visible) => this.worldRenderer?.setOverviewBackdropVisible(visible),
    });
  }

  /** Canonical world content, or, in development with ?worldPreview=geometry-kit, the replacement-art preview. */
  private loadWorld(location: Location): WorldMapDefinition {
    if (!previewEnabled()) return worldMapFor(location);
    return WorldMapDefinitionSchema.parse(applyGeometryKitPreview(worldMapInputFor(location)));
  }

  /**
   * GUG-037 / GUG-015: queue the essential images (characters) and the active map's own art only.
   * Phaser runs preload before create on every (re)start and textures persist across restarts,
   * so each territory's art loads lazily, once, when it is first entered. See assetLoading.ts.
   */
  preload(): void {
    const needed = sceneImageIds(this.world, gameStore.getSnapshot().appearance?.outfit ?? 'rust');
    // GUG-015: release the previous territory's art first, so only one territory is resident.
    for (const key of texturesToRelease(this.textures.getTextureKeys(), needed, this.world.id, PRODUCTION_KEYS)) {
      this.textures.remove(key);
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
      this.interactions.interactables,
      extraAssets,
      imagesPending,
      this.runtime.settings.persistentLabels,
    );
    this.worldRenderer.build(state);
    this.runtime.worldDisplayObjects = this.worldRenderer.displayObjectCount;
    this.runtime.geometryRevision = this.geometry.revision;
    if (previewEnabled()) this.requestPreviewImages();

    // Creation order is draw order between equal depths: shadows, then sprites, then locator rings.
    const player = this.movement.position;
    const scout = this.companion.state.position;
    this.scoutView.createShadow(scout);
    this.playerView.createShadow(player);
    this.scoutView.createSprite(scout);
    this.playerView.createSprite(player, state);
    this.playerView.createLocator(player);
    this.scoutView.createLocator(scout);
    this.interactions.createPrompt();

    if (import.meta.env.DEV) {
      this.overlay = new WorldGeometryOverlay(this, parseOverlayCategories(window.location.search));
      this.redrawOverlay();
    }

    this.camera.attach(this.playerView.followTarget);
    this.routes.attach(this);

    // GUG-001 click-to-move: selecting an object walks to its cheapest reachable approach anchor and
    // interacts on arrival; selecting ground walks a planned route around obstacles.
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.runtime.paused) return;
      const point = { x: pointer.worldX, y: pointer.worldY };
      const selected = this.interactions.selectAt(point);
      if (selected) this.routes.toInteractable(selected, false);
      else this.routes.toPoint(point);
    });

    this.keyboard.attach();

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
    this.updateNearby();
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
    this.keyboard.detach();
    this.camera.detach();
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
    this.routes.destroy();
    this.scoutNavigation.dispose();
  }

  // ---- Bridge API (createGame.ts) ----

  public triggerInteract(): void {
    const nearby = this.interactions.nearby;
    if (this.runtime.paused || !nearby) return;
    this.movement.commitCheckpoint();
    this.playerView.playInteraction(nearby.kind);
    this.exciteScout(nearby.kind);
    this.runtime.callbacks.onInteract(nearby);
  }

  /** Landmark directory entry point. Both modes honour collision geometry; neither teleports on failure. */
  public travelToLandmark(interactableId: string, mode: LandmarkTravelMode): void {
    const obj = this.interactions.find(interactableId);
    if (!obj) {
      this.routes.notify(NAVIGATION_MESSAGES.landmark);
      return;
    }
    if (mode === 'guided') this.routes.toInteractable(obj, true);
    else this.placeAtInteractable(obj);
  }

  /** Applies live settings updates (camera view mode, persistent labels, keybindings). */
  public applySettings(settings: GameSettings): void {
    this.runtime.settings = settings;
    this.camera.apply(false);
    this.worldRenderer?.setPersistentLabels(settings.persistentLabels);
    this.updateNearby();
  }

  /** Explicit cancel control (HUD "Stop"). */
  public cancelNavigation(): void {
    this.routes.cancel('explicit');
  }

  public navigationDiagnostics() {
    const cam = this.cameras?.main;
    const player = this.movement.position;
    return {
      player: { x: player.x, y: player.y },
      camera: {
        scrollX: cam?.scrollX ?? 0,
        scrollY: cam?.scrollY ?? 0,
        zoom: cam?.zoom ?? 1,
        // GUG-068: the zoom the camera is easing toward.
        zoomTarget: this.camera.zoomTarget,
        worldViewX: cam?.worldView.x ?? 0,
        worldViewY: cam?.worldView.y ?? 0,
        worldViewWidth: cam?.worldView.width ?? 0,
        worldViewHeight: cam?.worldView.height ?? 0,
      },
      navigationPhase: this.routes.phase,
      cameraMode: cameraModeFor(this.world.camera, this.runtime.settings, !!this.interactions.nearby),
      playerTexture: this.playerView.textureKey,
      // GUG-042: the clip and frame the cowgirl is showing, and whether the animation strips draw her.
      playerAnimation: this.playerView.animation,
      dogTexture: this.scoutView.textureKey,
      // GUG-043: Scout's clip and frame, and whether the animation strips draw him.
      scoutAnimation: this.scoutView.animation,
      scout: { ...this.companion.state.position, mode: this.companion.mode },
      frame: this.game.loop.frame,
      // GUG-053: the time of day now, the wash, and whether markers sit above it.
      lighting: { time: this.lighting.time, ...(this.worldRenderer?.lightingDiagnostics ?? {}) },
      // GUG-052: atmosphere counts, and whether it is holding still (reduced motion).
      atmosphere: this.worldRenderer?.atmosphereDiagnostics,
      markersHidden: this.worldRenderer?.markersAreHidden ?? false,
      // GUG-015: decoded texture memory held right now (images and generated canvases).
      textureMemory: measureTextureMemory(
        this.textures.getTextureKeys().map((key) => ({ key, source: this.textures.get(key).source })),
      ),
    };
  }

  public commitCheckpoint(): void {
    this.movement.commitCheckpoint();
  }

  /** GUG-067: photo mode hides the world's interaction markers for a clean shot. */
  public setWorldMarkersHidden(hidden: boolean): void {
    this.worldRenderer?.setMarkersHidden(hidden);
  }

  /**
   * Clears held input: keys and the on-screen stick (pause, resume, blur, hidden page). An active
   * route is suspended while paused, not discarded.
   */
  public clearKeys(): void {
    this.keyboard.clear();
    this.runtime.virtualInput = NO_MOVEMENT;
  }

  // ---- Interactions ----

  /**
   * Direct-access landmark travel (accessibility accommodation, unchanged v1.0 behaviour): places the
   * player at the nearest *clear* approach anchor without a walking sequence, then interacts.
   */
  private placeAtInteractable(obj: MapInteractable): void {
    const anchor = this.interactions.directAnchor(obj, this.geometry, this.movement.position);
    if (!anchor) {
      this.routes.notify(NAVIGATION_MESSAGES.landmark);
      return;
    }
    this.routes.stop();
    this.movement.placeAt(anchor, obj);
    this.playerView.face(this.movement.facing);
    this.playerView.refresh(gameStore.getSnapshot()); // also when the facing is unchanged, as before
    this.playerView.place(this.movement.position);
    const scout = this.companion.placeBeside(this.movement.position, this.geometry);
    this.scoutView.face(scout.facing);
    this.scoutView.place(scout.position);
    this.movement.commitCheckpoint();
    this.updateNearby();
    this.playerView.playInteraction(obj.kind);
    this.exciteScout(obj.kind);
    this.runtime.callbacks.onInteract(obj);
  }

  /** Interactions run only on arrival, and only if the target is still in range (never on selection). */
  private handleArrival(intent: NavigationIntent): void {
    this.updateNearby();
    if (intent.kind !== 'interaction') return;
    const obj = this.interactions.find(intent.interactionId);
    if (!obj || !this.interactions.inRange(obj, this.movement.position)) {
      this.routes.notify(NAVIGATION_MESSAGES.landmark);
      return;
    }
    this.movement.commitCheckpoint();
    this.playerView.playInteraction(obj.kind);
    this.exciteScout(obj.kind);
    this.runtime.callbacks.onInteract(obj);
  }

  /** GUG-043: Scout perks up when the player uses something near him (not when she leaves). */
  private exciteScout(kind: InteractableKind): void {
    if (INTERACTION_ACTION[kind] === 'travel') return;
    const s = this.companion.state.position;
    const p = this.movement.position;
    if (Math.hypot(s.x - p.x, s.y - p.y) <= SCOUT_EXCITE_RANGE) this.scoutView.excite();
  }

  private updateNearby(): void {
    this.interactions.update(this.movement.position, this.runtime.settings.keyBindings.interact);
  }

  // ---- World model ----

  private syncVisualState(state: GameState): void {
    this.playerView.refresh(state);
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
      this.overlay.draw(this.world, this.geometry, this.worldRenderer.plan, this.interactions.interactables);
    }
  }

  // ---- Frame ----

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    const reducedMotion = this.runtime.settings.reducedMotion;

    // Ambient work runs even while paused: camera easing, beacon pulse, locators, world ambience.
    this.camera.update(dt, reducedMotion, this.movement.position, this.interactions.nearby);
    this.updateAmbient(dt, deltaMs, reducedMotion);

    if (this.runtime.paused) {
      // GUG-042: a gesture started by opening a panel plays out behind it (time only, no movement).
      this.playerView.tickAnimation(this.movement.position, dt, reducedMotion);
      return;
    }

    // Player: manual input wins and cancels automated travel; otherwise follow the route.
    const input = this.keyboard.vector(this.runtime.settings.keyBindings, this.runtime.virtualInput);
    const prevPlayer = this.movement.position;
    let moved = false;
    if (hasMovementInput(input)) {
      if (this.routes.active) this.routes.cancel('manual-input');
      moved = this.movement.stepManual(input.x, input.y, dt, this.geometry);
      this.playerView.face(this.movement.facing);
    } else if (this.routes.active) {
      const step = this.routes.advance(this.movement.position, dt);
      this.movement.position = step.position;
      moved = step.moved;
      this.routes.settle(step);
      if (moved) {
        this.movement.faceStepFrom(prevPlayer);
        this.playerView.face(this.movement.facing);
      }
    }
    this.playerView.render(this.movement.position, moved, dt, reducedMotion);

    // Companion.
    // GUG-011: breadcrumbs, routes, and a faded relocation when he is stuck or separated.
    const prevScout = { ...this.companion.state.position };
    const follow = this.companion.step(this.movement.position, this.geometry, dt);
    if (follow.recovered) this.scoutView.relocate(reducedMotion);
    const fp = follow.state.position;
    const changed = this.companionStatus.update(
      follow.mode,
      Math.hypot(fp.x - this.movement.position.x, fp.y - this.movement.position.y),
      follow.moved,
      follow.recovered !== null,
      dt,
    );
    if (changed) this.runtime.callbacks.onCompanionStatus?.(changed);
    // GUG-071: footsteps by distance walked; jumps (direct travel, relocation) don't count.
    if (moved && this.playerStride.add(Math.hypot(this.movement.position.x - prevPlayer.x, this.movement.position.y - prevPlayer.y))) {
      this.runtime.callbacks.onFootstep?.('player');
    }
    if (follow.moved && !follow.recovered && this.scoutStride.add(Math.hypot(fp.x - prevScout.x, fp.y - prevScout.y))) {
      this.runtime.callbacks.onFootstep?.('scout');
    }
    this.scoutView.face(follow.state.facing);
    this.scoutView.render(follow.state.position, follow.moved, this.movement.position, dt, reducedMotion);

    // Foreground occluders fade when she walks behind them.
    const player = this.movement.position;
    this.worldRenderer?.updateOcclusion(
      { x: player.x + COWGIRL_BOX.left, y: player.y + COWGIRL_BOX.top, width: COWGIRL_BOX.width, height: COWGIRL_BOX.height },
      reducedMotion,
      dt,
    );

    this.updateNearby();

    if (moved) {
      const destination = this.movement.enteredTransition();
      if (destination) {
        this.movement.commitCheckpoint();
        this.runtime.callbacks.onAutomaticTransition?.(destination);
      }
    }

    this.movement.tickCheckpoint(deltaMs);
  }

  /** Beacon pulse, Overview locator rings, world ambience and the route marker (honour reduced motion). */
  private updateAmbient(dt: number, deltaMs: number, reducedMotion: boolean): void {
    let pulseScale = 1;
    if (!reducedMotion) {
      this.pulseTime += dt * 2.4;
      pulseScale = 1 + Math.sin(this.pulseTime) * 0.08;
    }
    const rings = this.worldRenderer?.markerRings;
    if (rings) {
      for (const ring of rings.values()) ring.setScale(pulseScale);
    }

    const overview = this.camera.overviewActive;
    this.playerView.updateLocator(this.movement.position, overview, this.pulseTime, reducedMotion);
    this.scoutView.updateLocator(this.companion.state.position, overview, this.pulseTime, reducedMotion);

    // GUG-053: time-of-day lighting. A passing day advances with play time (not while paused).
    this.playSeconds += dt;
    this.lighting = lightingAt(this.runtime.settings.timeOfDay, this.playSeconds, this.location);
    this.worldRenderer?.setLighting(this.lighting.wash);
    this.routes.setMarkerLifted(this.lighting.wash.alpha > 0.005);

    this.worldRenderer?.updateAmbient(dt, reducedMotion);
    this.routes.update(deltaMs, reducedMotion);
  }
}
