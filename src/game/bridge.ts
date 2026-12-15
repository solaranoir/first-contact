import type { MapInteractable } from '../content/index.ts';
import type { GameSettings } from '../persistence/settingsRepository.ts';

export interface VirtualInputVector {
  x: number;
  y: number;
}

export interface GameBridgeCallbacks {
  onInteract: (interactable: MapInteractable) => void;
  onNearbyChange: (interactable: MapInteractable | null) => void;
}

export interface GameBridge {
  setPaused: (paused: boolean) => void;
  setVirtualInput: (vec: VirtualInputVector) => void;
  updateSettings: (settings: GameSettings) => void;
  triggerInteract: () => void;
  walkToInteractable: (interactableId: string) => void;
  destroy: () => void;
  getDiagnostics: () => { sceneTransitions: number; activeSubscriptions: number };
}
