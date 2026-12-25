import type { CompanionStatus } from './companion/companionStatus.ts';
import type { MapInteractable } from '../content/index.ts';
import type { Location } from '../domain/index.ts';
import type { GameSettings } from '../persistence/settingsRepository.ts';

export interface VirtualInputVector {
  x: number;
  y: number;
}

/**
 * GUG-064: marks the root of a contextual panel, which sits beside the running world. World
 * keyboard input ignores Interact pressed inside one (input/keyboardInput.ts).
 */
export const CONTEXT_PANEL_ATTR = 'data-context-panel';

export type LandmarkTravelMode = 'direct' | 'guided';

/** Navigation feedback for the HUD (GUG-001 §6). */
export type NavigationUpdate =
  | { readonly type: 'status'; readonly active: boolean; readonly guided: boolean; readonly targetName: string | null }
  | { readonly type: 'notice'; readonly message: string };

export interface GameBridgeCallbacks {
  onInteract: (interactable: MapInteractable) => void;
  onNearbyChange: (interactable: MapInteractable | null) => void;
  /** An automatic transition region was entered. The domain still authorizes the TRAVEL. */
  onAutomaticTransition?: (destination: Location) => void;
  onNavigation?: (update: NavigationUpdate) => void;
  /** GUG-057: Scout's coarse status for the HUD; called only when it changes (and on scene start). */
  onCompanionStatus?: (status: CompanionStatus) => void;
  /** GUG-071: a foot (or paw) landed; the app plays the footstep for the current surface. */
  onFootstep?: (walker: 'player' | 'scout') => void;
}

export interface GameBridge {
  /** `checkpoint: false` pauses without saving the position (GUG-067 photo mode changes no save). */
  setPaused: (paused: boolean, options?: { checkpoint?: boolean }) => void;
  /** GUG-067: the game's canvas, for photo mode to read. */
  getCanvas: () => HTMLCanvasElement | null;
  /** GUG-067: hides the world's interaction markers (badges, rings, labels) for photo mode. */
  setWorldMarkersHidden: (hidden: boolean) => void;
  setVirtualInput: (vec: VirtualInputVector) => void;
  updateSettings: (settings: GameSettings) => void;
  triggerInteract: () => void;
  /** Landmark directory: 'direct' places the player at a valid anchor; 'guided' walks there. */
  travelToLandmark: (interactableId: string, mode: LandmarkTravelMode) => void;
  /** Stops automated travel (explicit cancel control). */
  cancelNavigation: () => void;
  /** GUG-012: saves the player's position now (tab hidden or closing). */
  commitCheckpoint: () => void;
  destroy: () => void;
  getDiagnostics: () => {
    sceneTransitions: number;
    activeSubscriptions: number;
    worldDisplayObjects: number;
    geometryRevision: string;
    player: { x: number; y: number };
    camera: {
      scrollX: number;
      scrollY: number;
      zoom: number;
      /** GUG-068: the zoom the camera is easing toward. */
      zoomTarget?: number;
      worldViewX: number;
      worldViewY: number;
      worldViewWidth?: number;
      worldViewHeight?: number;
    };
    navigationPhase: string;
    cameraMode?: string;
    playerTexture?: string;
    dogTexture?: string;
    /** Scout's position and follow mode (GUG-011). */
    scout?: { x: number; y: number; mode: string };
    /** Game-loop frame count: lets tests tell a settled camera from a frame that hasn't drawn yet. */
    frame: number;
    /** GUG-053: time-of-day lighting. */
    lighting?: { time: string; washColor?: number; washAlpha?: number; markersLifted?: boolean; glowBoost?: number };
    /** GUG-052: atmospheric animation counts and one dust mote's position. */
    atmosphere?: {
      glows: number;
      glowsShown: number;
      machinery: string[];
      spins: number;
      sway: number;
      motes: number;
      wisps: number;
      still: boolean;
      moteSample: { x: number; y: number } | null;
    };
    /** GUG-067: photo mode has hidden the interaction markers. */
    markersHidden?: boolean;
    /** GUG-015: decoded texture memory held now, in bytes, and the number of textures. */
    textureMemory?: import('./rendering/assetLoading.ts').TextureMemoryReport;
  };
}
