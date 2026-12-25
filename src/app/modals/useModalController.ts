import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { soundAdapter } from '../../audio/soundAdapter.ts';
import { gameStore, type Location } from '../../domain/index.ts';
import type { GameBridge } from '../../game/bridge.ts';
import type { ActiveModal, OpenModal } from './activeModal.ts';
import { layerOf } from './presentation.ts';
import { isTextEntryTarget, shortcutFor } from './shortcuts.ts';

interface ModalControllerOptions {
  /** Shortcuts are live only while the world is on screen. */
  playing: boolean;
  bridgeRef: MutableRefObject<GameBridge | null>;
  onToggleCamera: () => void;
  /** GUG-068: zoom the following camera in (1) or out (-1). */
  onZoom?: (direction: 1 | -1) => void;
  getLocation?: () => Location;
  /** GUG-064: the id of the interactable the player stands at, or null. */
  nearbyId?: string | null;
}

/**
 * Modal controller: the single open panel, the world pause that goes with it, and
 * the global keyboard shortcuts. openModal and closeModal keep their identity across
 * renders, so ModalFrame's focus setup runs once per open panel.
 *
 * GUG-064: only modal panels pause the world. A contextual panel opened at a world object
 * (its anchor) closes when the player walks away from that object.
 */
export function useModalController({
  playing,
  bridgeRef,
  onToggleCamera,
  onZoom,
  getLocation = () => gameStore.getSnapshot().location,
  nearbyId = null,
}: ModalControllerOptions) {
  const [modal, setModal] = useState<ActiveModal>(null);
  const anchorRef = useRef<string | null>(null);

  /** anchorId: the interactable that opened the panel, if any. */
  const openModal = useCallback((next: OpenModal, anchorId: string | null = null) => {
    anchorRef.current = anchorId;
    setModal(next);
  }, []);
  const closeModal = useCallback(() => {
    anchorRef.current = null;
    setModal(null);
  }, []);

  // Freeze Phaser movement while a modal is open; contextual panels leave the world running.
  const paused = layerOf(modal) === 'modal';
  const photo = modal?.type === 'photo';
  useEffect(() => {
    // GUG-067: photo mode freezes the world without the pause checkpoint, so no save changes.
    if (photo) bridgeRef.current?.setPaused(true, { checkpoint: false });
    else bridgeRef.current?.setPaused(paused);
    // GUG-074: the ambient pad pauses with the game; interface clicks still sound.
    soundAdapter.setPaused(paused);
  }, [paused, photo, bridgeRef]);

  // Walking away: runs only when the nearby object changes, so an interaction that reports
  // its object after opening the panel doesn't close it.
  useEffect(() => {
    const anchor = anchorRef.current;
    if (anchor !== null && nearbyId !== anchor && layerOf(modal) === 'contextual') closeModal();
    // modal is read for its current value; a change of panel must not count as walking away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearbyId, closeModal]);

  useEffect(() => {
    if (!playing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTextEntryTarget(event.target)) return;
      const action = shortcutFor(event.key, modal, getLocation());
      if (!action) return;
      event.preventDefault();
      if (action.kind === 'open') openModal(action.modal);
      else if (action.kind === 'close') closeModal();
      else if (action.kind === 'zoom') onZoom?.(action.direction);
      else onToggleCamera();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // getLocation is read at key time; a new default closure each render need not re-subscribe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, modal, onToggleCamera, onZoom]);

  return { modal, openModal, closeModal };
}
