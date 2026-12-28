import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { DialoguePayload, MapInteractable } from '../content/index.ts';
import { gameStore, isPowerRestored, type Location } from '../domain/index.ts';
import type { SaveLoadResult } from '../persistence/saveRepository.ts';
import { saveSlots, type SaveSlotId, type SlotSummary } from '../persistence/saveSlots.ts';
import { soundAdapter } from '../audio/soundAdapter.ts';
import { PANEL_FOLEY } from '../audio/foley.ts';
import { scoutCueForDialogue } from '../audio/scout.ts';
import { ambienceFor } from '../audio/ambience.ts';
import { musicFor } from '../audio/music.ts';
import { stationFor } from '../content/stations.ts';
import type { GameBridge, LandmarkTravelMode, VirtualInputVector } from '../game/bridge.ts';
import { GameHud } from '../ui/GameHud.tsx';
import { TitleScreen } from '../ui/panels/TitleScreen.tsx';
import { PauseSettingsPanel } from '../ui/panels/PauseSettingsPanel.tsx';
import { ModalLayer } from './modals/ModalLayer.tsx';
import { routeInteraction } from './modals/interactionRouter.ts';
import { useModalController } from './modals/useModalController.ts';
import { useDialogueHistory } from './session/useDialogueHistory.ts';
import { createSavePersistence, type NewGameOptions } from './persistence/savePersistence.ts';
import { useSaveLifecycle } from './persistence/useSaveLifecycle.ts';
import { dispatchWithFeedback } from './session/commands.ts';
import { useDomainFeedback } from './session/useDomainFeedback.ts';
import { useGameSession } from './session/useGameSession.ts';
import { useNotices } from './session/useNotices.ts';
import { zoomLabel } from '../ui/cameraZoom.ts';
import { useCorrespondence } from './session/useCorrespondence.ts';
import { useBroadcasts } from './session/useBroadcasts.ts';
import { useStoryPanels } from './session/useStoryPanels.ts';
import { broadcastLog } from '../persistence/broadcastLog.ts';
import { layerOf } from './modals/presentation.ts';
import { useSettingsController } from './settings/useSettingsController.ts';
import { useDisplayScale } from './settings/useDisplayScale.ts';
import { useGamepad } from './input/useGamepad.ts';

/**
 * Composition root. Each concern lives in its own controller (GUG-007):
 * - session (`session/`): screen, Phaser lifetime, notices, domain-event feedback
 * - settings (`settings/`): apply and persist settings, audio unlock
 * - persistence (`persistence/`): continue, new game, autosave, manual save, import/export
 * - modals (`modals/`): the open panel, world pause, shortcuts, interaction routing
 */
export const App: React.FC = () => {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot);

  const phaserHostRef = useRef<HTMLDivElement>(null);
  const bridgeRef = useRef<GameBridge | null>(null);

  const persistence = useMemo(() => createSavePersistence(saveSlots, gameStore), []);
  const [saveStatus, setSaveStatus] = useState<SaveLoadResult>(() => persistence.inspect());
  // GUG-014: every expedition slot, for the title screen.
  const [slotList, setSlotList] = useState<SlotSummary[]>(() => persistence.listSlots());
  const refreshSaves = useCallback(() => {
    setSaveStatus(persistence.inspect());
    setSlotList(persistence.listSlots());
  }, [persistence]);
  const [titleSettingsOpen, setTitleSettingsOpen] = useState(false);
  const saveConflict = useSyncExternalStore(persistence.subscribeConflict, persistence.getConflict);

  const { notice, showNotice, dismissNotice, showNavigationNotice } = useNotices();
  const { settings, updateSettings, toggleCameraView, zoomCamera } = useSettingsController(bridgeRef);
  useDisplayScale(settings);

  const runCommand = useCallback(
    (command: Parameters<typeof dispatchWithFeedback>[0]) => {
      const res = dispatchWithFeedback(command);
      if (!res.ok) showNotice('warning', res.reason);
    },
    [showNotice],
  );

  const session = useGameSession(phaserHostRef, bridgeRef, settings, {
    onInteract: (interactable) => handleWorldInteract(interactable),
    onAutomaticTransition: (destination: Location) => runCommand({ type: 'TRAVEL', destination }),
    onNavigationNotice: showNavigationNotice,
  });

  const { modal, openModal, closeModal } = useModalController({
    playing: session.screen === 'playing',
    bridgeRef,
    onToggleCamera: toggleCameraView,
    // GUG-068: - and + step the zoom, with a notice so the change is announced, not only seen.
    onZoom: (direction) => {
      const before = settings;
      const next = zoomCamera(direction);
      if (before.cameraView === 'overview') showNotice('info', 'Close-up view. Press - or + again to zoom.');
      else if (next.cameraZoom === before.cameraZoom) showNotice('info', `Zoom is already ${zoomLabel(next.cameraZoom).toLowerCase()}.`);
      else showNotice('info', `Zoom: ${zoomLabel(next.cameraZoom)}.`);
    },
    nearbyId: session.nearby?.id ?? null,
  });

  // GUG-070: the territory soundscape follows the player, and the observatory's power.
  const ambience = session.screen === 'playing' ? ambienceFor(state.location, isPowerRestored(state.power)) : null;
  useEffect(() => {
    soundAdapter.setAmbience(ambience);
    // GUG-075: the music follows the place too, the title screen and the decision.
    // GUG-076: at the ranch, a station on the ranch radio takes the place of the ranch music.
    const station = session.screen === 'playing' ? stationFor(settings.radioStation, state.location) : null;
    soundAdapter.setStation(station);
    soundAdapter.setMusic(station ? null : musicFor(ambience, state.decision));
  }, [ambience, state.decision, state.location, settings.radioStation, session.screen]);

  const [photoHudHidden, setPhotoHudHidden] = useState(true);
  // GUG-067: "Hide HUD" in photo mode also hides the world's interaction markers.
  const photoClean = modal?.type === 'photo' && photoHudHidden;
  useEffect(() => {
    bridgeRef.current?.setWorldMarkersHidden(photoClean);
  }, [photoClean, bridgeRef]);
  const dialogueHistory = useDialogueHistory(modal, session.screen === 'playing');
  // GUG-092: letters from the radio correspondents arrive as the story reaches them.
  const correspondence = useCorrespondence(state, session.screen === 'playing', showNotice);
  const story = useStoryPanels(state, session.screen === 'playing');
  // GUG-077: broadcasts are heard by playing their station at the ranch while the world runs.
  const broadcasts = useBroadcasts({
    state,
    station: settings.radioStation,
    slot: persistence.activeSlot(),
    listening: session.screen === 'playing' && layerOf(modal) !== 'modal',
    showNotice,
  });
  // GUG-066: controller input, and whether prompts show controller buttons.
  const inputMode = useGamepad(bridgeRef, session.screen === 'playing');

  // GUG-054: a story moment waits until nothing else is open, then shows once.
  useEffect(() => {
    if (story.next && modal === null && session.screen === 'playing') {
      openModal({ type: 'story', panelId: story.next });
      story.consume();
    }
  }, [story, modal, openModal, session.screen]);

  const openEnding = useCallback(() => openModal({ type: 'ending' }), [openModal]);
  useDomainFeedback(persistence, showNotice, openEnding);
  useSaveLifecycle(persistence, bridgeRef, session.screen === 'playing');

  // GUG-071: opening the locker, satchel or workshop makes its handling sound.
  const modalType = modal?.type ?? null;
  useEffect(() => {
    const cue = modalType ? PANEL_FOLEY[modalType] : undefined;
    if (cue) soundAdapter.play(cue);
  }, [modalType]);

  // GUG-073: a dialogue that shows Scout plays his cue for the expression he's shown with.
  const dialogueCue = modal?.type === 'dialogue' ? scoutCueForDialogue(modal.payload) : null;
  const dialogueId = modal?.type === 'dialogue' ? modal.payload.id : null;
  useEffect(() => {
    if (dialogueCue) soundAdapter.play(dialogueCue);
  }, [dialogueId, dialogueCue]);

  // GUG-012: ask as soon as another tab's save is detected; the open panel pauses the world.
  useEffect(() => {
    if (saveConflict.conflict && session.screen === 'playing') openModal({ type: 'save-conflict' });
  }, [saveConflict, session.screen, openModal]);

  const handleWorldInteract = (interactable: MapInteractable) => {
    soundAdapter.play('uiClick');
    const outcome = routeInteraction(interactable, gameStore.getSnapshot());
    if (outcome.kind === 'modal') openModal(outcome.modal, interactable.id);
    else if (outcome.kind === 'dispatch') runCommand(outcome.command);
    else showNotice('info', outcome.text);
  };

  const handleContinue = (slot?: SaveSlotId) => {
    const outcome = persistence.continueSaved(slot);
    setSaveStatus(outcome.status);
    setSlotList(persistence.listSlots());
    if (outcome.warning) showNotice('warning', outcome.warning);
    if (outcome.started) session.setScreen('playing');
  };

  /** Conflict choice: tear the world down first, so its exit checkpoint can't land on the loaded save. */
  const handleLoadLatestSave = () => {
    closeModal();
    flushSync(() => session.setScreen('title'));
    handleContinue();
  };

  const handleKeepThisTab = () => {
    const res = persistence.keepThisTabsProgress();
    showNotice(res.ok ? 'info' : 'warning', res.text);
    if (res.ok) closeModal();
  };

  const handleStartNewGame = (options: NewGameOptions) => {
    const outcome = persistence.startNewGame(options);
    if (outcome.warning) showNotice('warning', outcome.warning);
    // GUG-077: a new journey starts with no broadcasts heard.
    broadcastLog.clear(persistence.activeSlot());
    broadcasts.reload();
    setSaveStatus(outcome.status);
    setSlotList(persistence.listSlots());
    closeModal();
    session.setScreen('playing');
  };

  const handleRenameSlot = (slot: SaveSlotId, name: string) => {
    const res = persistence.renameSlot(slot, name);
    refreshSaves();
    return res;
  };

  const handleDeleteSlot = (slot: SaveSlotId) => {
    const res = persistence.deleteSlot(slot);
    if (res.ok) {
      broadcastLog.clear(slot);
      broadcasts.reload();
    }
    refreshSaves();
    return res;
  };

  const handleReturnToTitle = () => {
    closeModal();
    refreshSaves();
    session.setScreen('title');
  };

  const handleDialogueAction = (kind: DialoguePayload['actionKind']) => {
    if (kind === 'start-mission') {
      if (dispatchWithFeedback({ type: 'START_MISSION' }).ok) openModal({ type: 'radio' });
      return;
    }
    if (kind === 'investigate-cable') {
      if (dispatchWithFeedback({ type: 'INVESTIGATE_CABLE' }).ok) closeModal();
      return;
    }
    closeModal();
  };

  const handleSelectLandmark = (id: string, mode: LandmarkTravelMode) => {
    closeModal();
    bridgeRef.current?.travelToLandmark(id, mode);
  };

  const handleVirtualInput = useCallback((vec: VirtualInputVector) => {
    bridgeRef.current?.setVirtualInput(vec);
  }, []);

  return (
    <div className="app-shell" data-reduced-motion={settings.reducedMotion ? 'true' : 'false'}>
      {session.screen === 'title' ? (
        <>
          <TitleScreen
            saveStatus={saveStatus}
            slots={slotList}
            activeSlot={persistence.activeSlot()}
            newGameSlot={persistence.newGameSlot()}
            onRenameSlot={handleRenameSlot}
            onDeleteSlot={handleDeleteSlot}
            onContinue={handleContinue}
            onStartNewGame={handleStartNewGame}
            onOpenSettings={() => setTitleSettingsOpen(true)}
          />
          {titleSettingsOpen && (
            <PauseSettingsPanel
              inGame={false}
              state={state}
              settings={settings}
              onUpdateSettings={updateSettings}
              onClose={() => setTitleSettingsOpen(false)}
            />
          )}
        </>
      ) : (
        <main className="game-stage" aria-label="Giddy Up Galaxy interactive world">
          <div
            ref={phaserHostRef}
            className="phaser-host"
            aria-label={`Top-down map of ${state.location}. Use WASD or Arrow keys to walk, or press L for a keyboard-accessible landmark directory.`}
          />

          {/* GUG-067: photo mode can hide the HUD for a clean shot. */}
          {!(modal?.type === 'photo' && photoHudHidden) && (
          <GameHud
            inputMode={inputMode}
            state={state}
            settings={settings}
            nearby={session.nearby}
            banner={notice}
            onDismissBanner={dismissNotice}
            onInteract={() => bridgeRef.current?.triggerInteract()}
            onOpenJournal={() => openModal({ type: 'journal' })}
            onOpenMap={() => openModal({ type: 'navigation' })}
            onOpenInventory={() => openModal({ type: 'inventory' })}
            onOpenDirectory={() => openModal({ type: 'directory' })}
            onOpenPause={() => openModal({ type: 'pause' })}
            onToggleCameraView={toggleCameraView}
            onVirtualInput={handleVirtualInput}
            guidedTravel={session.guidedTravel}
            companionStatus={session.companionStatus}
            onCancelTravel={() => bridgeRef.current?.cancelNavigation()}
          />
          )}

          <ModalLayer
            modal={modal}
            state={state}
            settings={settings}
            persistence={persistence}
            openModal={openModal}
            closeModal={closeModal}
            onDialogueAction={handleDialogueAction}
            onUpdateSettings={updateSettings}
            onSelectLandmark={handleSelectLandmark}
            onReturnToTitle={handleReturnToTitle}
            autosavePaused={saveConflict.conflict}
            onLoadLatestSave={handleLoadLatestSave}
            onKeepThisTab={handleKeepThisTab}
            dialogueHistory={dialogueHistory}
            unreadLetters={correspondence.unread}
            onReadLetters={correspondence.markRead}
            heardBroadcasts={broadcasts.heard}
            unreadBroadcasts={broadcasts.unread}
            onReadBroadcasts={broadcasts.markRead}
            photoHudHidden={photoHudHidden}
            onPhotoHudHiddenChange={setPhotoHudHidden}
            getGameCanvas={() => bridgeRef.current?.getCanvas() ?? null}
          />
        </main>
      )}
    </div>
  );
};
