import { useCallback, useEffect, useState, type MutableRefObject } from 'react';
import { gameStore, type Location } from '../../domain/index.ts';
import type { GameBridge } from '../../game/bridge.ts';
import type { ActiveModal, OpenModal } from './activeModal.ts';
import { isTextEntryTarget, shortcutFor } from './shortcuts.ts';

interface ModalControllerOptions {
  /** Shortcuts are live only while the world is on screen. */
  playing: boolean;
  bridgeRef: MutableRefObject<GameBridge | null>;
  onToggleCamera: () => void;
  getLocation?: () => Location;
}

/**
 * Modal controller: the single open panel, the world pause that goes with it, and
 * the global keyboard shortcuts. openModal and closeModal keep their identity across
 * renders, so ModalFrame's focus trap is set up once per open panel.
 */
export function useModalController({
  playing,
  bridgeRef,
  onToggleCamera,
  getLocation = () => gameStore.getSnapshot().location,
}: ModalControllerOptions) {
  const [modal, setModal] = useState<ActiveModal>(null);

  const openModal = useCallback((next: OpenModal) => setModal(next), []);
  const closeModal = useCallback(() => setModal(null), []);

  // Freeze Phaser movement whenever any modal is open.
  useEffect(() => {
    bridgeRef.current?.setPaused(modal !== null);
  }, [modal, bridgeRef]);

  useEffect(() => {
    if (!playing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTextEntryTarget(event.target)) return;
      const action = shortcutFor(event.key, modal !== null, getLocation());
      if (!action) return;
      event.preventDefault();
      if (action.kind === 'open') setModal(action.modal);
      else onToggleCamera();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // getLocation is read at key time; a new default closure each render need not re-subscribe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, modal, onToggleCamera]);

  return { modal, openModal, closeModal };
}
