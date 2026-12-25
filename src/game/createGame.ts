import Phaser from 'phaser';
import type { GameSettings } from '../persistence/settingsRepository.ts';
import type { GameBridge, GameBridgeCallbacks, VirtualInputVector } from './bridge.ts';
import { FrontierScene, type FrontierSceneRuntime } from './FrontierScene.ts';
import { NO_MOVEMENT } from './input/keyboardInput.ts';

export function mountFrontierGame(
  parent: HTMLElement,
  initialSettings: GameSettings,
  callbacks: GameBridgeCallbacks,
): GameBridge {
  const runtime: FrontierSceneRuntime = {
    callbacks,
    settings: initialSettings,
    paused: false,
    virtualInput: { x: 0, y: 0 },
    sceneTransitions: 0,
    activeSubscriptions: 0,
    worldDisplayObjects: 0,
    geometryRevision: '',
  };

  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: Math.max(320, parent.clientWidth || 960),
    height: Math.max(240, parent.clientHeight || 600),
    backgroundColor: '#192A32',
    antialias: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    callbacks: {
      postBoot(booted) {
        const ctx = (booted.renderer as Phaser.Renderer.Canvas.CanvasRenderer | undefined)?.gameContext;
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'medium';
        }
        booted.scale.on(Phaser.Scale.Events.RESIZE, () => {
          const rctx = (booted.renderer as Phaser.Renderer.Canvas.CanvasRenderer | undefined)?.gameContext;
          if (rctx) {
            rctx.imageSmoothingEnabled = true;
            rctx.imageSmoothingQuality = 'medium';
          }
        });
      },
    },
    scene: [],
  });

  game.scene.add('FrontierScene', FrontierScene, true, { runtime });

  const getScene = (): FrontierScene | null => {
    const s = game.scene.getScene('FrontierScene');
    return s instanceof FrontierScene ? s : null;
  };

  return {
    setPaused(paused: boolean, options?: { checkpoint?: boolean }) {
      runtime.paused = paused;
      // GUG-013: drop held input on pause and again on resume, so nothing pressed before or
      // during the pause moves the player afterwards without a fresh press.
      runtime.virtualInput = NO_MOVEMENT;
      const scene = getScene();
      scene?.clearKeys();
      if (paused && options?.checkpoint !== false) scene?.commitCheckpoint();
    },
    getCanvas() {
      return game.canvas ?? null;
    },
    setWorldMarkersHidden(hidden: boolean) {
      getScene()?.setWorldMarkersHidden(hidden);
    },
    setVirtualInput(vec: VirtualInputVector) {
      // On-screen stick presses while paused are ignored, not stored for the resume.
      runtime.virtualInput = runtime.paused ? NO_MOVEMENT : vec;
    },
    updateSettings(settings: GameSettings) {
      runtime.settings = settings;
      getScene()?.applySettings(settings);
    },
    triggerInteract() {
      getScene()?.triggerInteract();
    },
    travelToLandmark(interactableId, mode) {
      getScene()?.travelToLandmark(interactableId, mode);
    },
    cancelNavigation() {
      getScene()?.cancelNavigation();
    },
    commitCheckpoint() {
      getScene()?.commitCheckpoint();
    },
    destroy() {
      const scene = getScene();
      scene?.commitCheckpoint();
      game.destroy(true);
    },
    getDiagnostics() {
      return {
        sceneTransitions: runtime.sceneTransitions,
        activeSubscriptions: runtime.activeSubscriptions,
        worldDisplayObjects: runtime.worldDisplayObjects,
        geometryRevision: runtime.geometryRevision,
        ...(getScene()?.navigationDiagnostics() ?? {
          player: { x: 0, y: 0 },
          camera: { scrollX: 0, scrollY: 0, zoom: 1, worldViewX: 0, worldViewY: 0 },
          navigationPhase: 'idle',
          frame: 0,
        }),
      };
    },
  };
}
