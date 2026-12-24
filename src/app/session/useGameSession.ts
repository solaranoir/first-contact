import type { CompanionStatus } from '../../game/companion/companionStatus.ts';
import { surfaceFor } from '../../audio/foley.ts';
import { REUNION_COOLDOWN_MS, reunionCue } from '../../audio/scout.ts';
import { soundAdapter, type AudioDiagnostics } from '../../audio/soundAdapter.ts';
import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import type { MapInteractable } from '../../content/index.ts';
import { gameStore, missionStep, type Location } from '../../domain/index.ts';
import { mountFrontierGame } from '../../game/createGame.ts';
import type { GameBridge, NavigationUpdate } from '../../game/bridge.ts';
import type { GameSettings } from '../../persistence/settingsRepository.ts';

export type Screen = 'title' | 'playing';

declare global {
  interface Window {
    __GUG_DIAGNOSTICS__?: () => ReturnType<GameBridge['getDiagnostics']> & {
      storeListeners: { stateListeners: number; eventListeners: number };
      location: Location;
      step: string;
      audio: AudioDiagnostics;
    };
  }
}

interface SessionCallbacks {
  onInteract: (interactable: MapInteractable) => void;
  onAutomaticTransition: (destination: Location) => void;
  onNavigationNotice: (message: string) => void;
}

/**
 * Session controller: which screen is showing, and the Phaser world's lifetime.
 * The world mounts when play starts and is destroyed on return to title; settings
 * changes reach it through the bridge, never by remounting.
 */
export function useGameSession(
  hostRef: RefObject<HTMLDivElement | null>,
  bridgeRef: MutableRefObject<GameBridge | null>,
  settings: GameSettings,
  callbacks: SessionCallbacks,
) {
  const [screen, setScreen] = useState<Screen>('title');
  const [nearby, setNearby] = useState<MapInteractable | null>(null);
  const [guidedTravel, setGuidedTravel] = useState<{ targetName: string | null } | null>(null);
  const [companionStatus, setCompanionStatus] = useState<CompanionStatus>('beside');

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  useEffect(() => {
    if (screen !== 'playing' || !hostRef.current) return;

    let lastStatus: CompanionStatus = 'beside';
    let lastReunion = -Infinity;
    const bridge = mountFrontierGame(hostRef.current, settingsRef.current, {
      onInteract: (interactable) => callbacksRef.current.onInteract(interactable),
      onNearbyChange: setNearby,
      onCompanionStatus: (status) => {
        // GUG-073: Scout huffs when he gets back to her after falling behind (rate-limited).
        const cue = reunionCue(lastStatus, status);
        const now = performance.now();
        if (cue && now - lastReunion >= REUNION_COOLDOWN_MS) {
          lastReunion = now;
          soundAdapter.play(cue);
        }
        lastStatus = status;
        setCompanionStatus(status);
      },
      // GUG-071: footsteps on the current territory's surface.
      onFootstep: (walker) => soundAdapter.footstep(surfaceFor(gameStore.getSnapshot().location), walker),
      onNavigation: (update: NavigationUpdate) => {
        if (update.type === 'status') {
          setGuidedTravel(update.active && update.guided ? { targetName: update.targetName } : null);
        } else {
          callbacksRef.current.onNavigationNotice(update.message);
        }
      },
      onAutomaticTransition: (destination) => callbacksRef.current.onAutomaticTransition(destination),
    });
    bridgeRef.current = bridge;

    window.__GUG_DIAGNOSTICS__ = () => {
      const snap = gameStore.getSnapshot();
      return {
        ...bridge.getDiagnostics(),
        storeListeners: gameStore.getListenerCounts(),
        location: snap.location,
        step: missionStep(snap),
        audio: soundAdapter.getDiagnostics(),
      };
    };

    return () => {
      delete window.__GUG_DIAGNOSTICS__;
      bridge.destroy();
      bridgeRef.current = null;
      setNearby(null);
      setGuidedTravel(null);
    };
  }, [screen, hostRef, bridgeRef]);

  return { screen, setScreen, nearby, guidedTravel, companionStatus };
}
