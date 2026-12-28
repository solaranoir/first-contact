import React from 'react';
import type { DialoguePayload } from '../../content/index.ts';
import type { GameState, Location, PennantColor, RelayChannel } from '../../domain/index.ts';
import { soundAdapter } from '../../audio/soundAdapter.ts';
import type { LandmarkTravelMode } from '../../game/bridge.ts';
import type { GameSettings } from '../../persistence/settingsRepository.ts';
import { RadioPanel } from '../../ui/panels/RadioPanel.tsx';
import { LockerPanel } from '../../ui/panels/LockerPanel.tsx';
import { NavigationPanel } from '../../ui/panels/NavigationPanel.tsx';
import { SurveyPanel } from '../../ui/panels/SurveyPanel.tsx';
import { PowerPanel } from '../../ui/panels/PowerPanel.tsx';
import { RelayPanel } from '../../ui/panels/RelayPanel.tsx';
import { ObservatoryConsolePanel } from '../../ui/panels/ObservatoryConsolePanel.tsx';
import { WorkshopPanel } from '../../ui/panels/WorkshopPanel.tsx';
import { DialoguePanel } from '../../ui/panels/DialoguePanel.tsx';
import { JournalPanel } from '../../ui/panels/JournalPanel.tsx';
import { mapFor } from '../../content/index.ts';
import { PhotoMode } from '../../ui/photo/PhotoMode.tsx';
import { InventoryPanel } from '../../ui/panels/InventoryPanel.tsx';
import { PauseSettingsPanel } from '../../ui/panels/PauseSettingsPanel.tsx';
import { STORY_PANEL_BY_ID } from '../../content/storyPanels.ts';
import { StoryPanelDialog } from '../../ui/StoryPanelView.tsx';
import { EndingPanel } from '../../ui/panels/EndingPanel.tsx';
import { AreaDirectoryPanel } from '../../ui/panels/AreaDirectoryPanel.tsx';
import { SaveConflictPanel } from '../../ui/panels/SaveConflictPanel.tsx';
import type { SavePersistence } from '../persistence/savePersistence.ts';
import { dispatchForPanel, dispatchWithFeedback } from '../session/commands.ts';
import type { ActiveModal, OpenModal } from './activeModal.ts';
import { PanelPresentationContext } from '../../ui/panelPresentation.ts';
import { presentationOf } from './presentation.ts';

/** GUG-072: the receiver speaker, bound once so the panel's effects stay stable. */
const RECEIVER_AUDIO = {
  open: (mix: Parameters<typeof soundAdapter.openReceiver>[0]) => soundAdapter.openReceiver(mix),
  update: (mix: Parameters<typeof soundAdapter.updateReceiver>[0]) => soundAdapter.updateReceiver(mix),
  close: () => soundAdapter.closeReceiver(),
};

interface ModalLayerProps {
  modal: ActiveModal;
  state: GameState;
  settings: GameSettings;
  persistence: SavePersistence;
  openModal: (modal: OpenModal) => void;
  closeModal: () => void;
  onDialogueAction: (kind: DialoguePayload['actionKind']) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onSelectLandmark: (id: string, mode: LandmarkTravelMode) => void;
  onReturnToTitle: () => void;
  /** GUG-012 conflict choices. */
  autosavePaused: boolean;
  onLoadLatestSave: () => void;
  onKeepThisTab: () => void;
  /** GUG-063: conversations seen this session, oldest first. */
  dialogueHistory?: readonly DialoguePayload[];
  /** GUG-092: letters that arrived this session, unread. */
  unreadLetters?: readonly string[];
  onReadLetters?: () => void;
  /** GUG-077: broadcasts heard in this journey, and those heard this session not yet read. */
  heardBroadcasts?: readonly string[];
  unreadBroadcasts?: readonly string[];
  onReadBroadcasts?: () => void;
  /** GUG-067 photo mode: whether the HUD is hidden, and the game canvas to capture. */
  photoHudHidden?: boolean;
  onPhotoHudHiddenChange?: (hidden: boolean) => void;
  getGameCanvas?: () => HTMLCanvasElement | null;
}

/**
 * Renders the one open in-game panel and wires its actions to commands. GUG-064: the panel
 * learns from context whether it is modal or contextual (see presentation.ts).
 */
export const ModalLayer: React.FC<ModalLayerProps> = (props) => {
  if (props.modal === null) return null;
  return (
    <PanelPresentationContext.Provider value={presentationOf(props.modal)}>
      <PanelContent {...props} />
    </PanelPresentationContext.Provider>
  );
};

const PanelContent: React.FC<ModalLayerProps> = ({
  modal,
  state,
  settings,
  persistence,
  openModal,
  closeModal,
  onDialogueAction,
  onUpdateSettings,
  onSelectLandmark,
  onReturnToTitle,
  autosavePaused,
  onLoadLatestSave,
  onKeepThisTab,
  dialogueHistory = [],
  unreadLetters,
  onReadLetters,
  heardBroadcasts,
  unreadBroadcasts,
  onReadBroadcasts,
  photoHudHidden = true,
  onPhotoHudHiddenChange,
  getGameCanvas,
}) => {
  switch (modal?.type) {
    case undefined:
      return null;
    case 'radio':
      return (
        <RadioPanel
          state={state}
          reducedMotion={settings.reducedMotion}
          onStepSound={() => soundAdapter.play('radioStep')}
          receiverAudio={RECEIVER_AUDIO}
          onIdentify={(frequencyHz, gain) => dispatchForPanel({ type: 'IDENTIFY_SIGNAL', frequencyHz, gain })}
          onClose={closeModal}
        />
      );
    case 'locker':
      return (
        <LockerPanel
          state={state}
          onCollect={(sourceId) => dispatchForPanel({ type: 'COLLECT', sourceId })}
          onClose={closeModal}
        />
      );
    case 'navigation':
      return (
        <NavigationPanel
          state={state}
          onTravel={(destination: Location) => dispatchForPanel({ type: 'TRAVEL', destination })}
          onClose={closeModal}
        />
      );
    case 'survey':
      return (
        <SurveyPanel
          state={state}
          activePostId={modal.postId}
          onSamplePost={(postId) => dispatchForPanel({ type: 'SAMPLE_POST', postId })}
          onClose={closeModal}
        />
      );
    case 'power':
      return (
        <PowerPanel
          state={state}
          onInstallFuse={() => dispatchForPanel({ type: 'INSTALL_FUSE' })}
          onInstallCable={() => dispatchForPanel({ type: 'INSTALL_CABLE' })}
          onSetSwitch={(closed) => dispatchForPanel({ type: 'SET_SWITCH', closed })}
          onClose={closeModal}
        />
      );
    case 'relay':
      return (
        <RelayPanel
          state={state}
          onSelectRelay={(channel: RelayChannel) => dispatchForPanel({ type: 'SELECT_RELAY', channel })}
          onClose={closeModal}
        />
      );
    case 'console':
      return (
        <ObservatoryConsolePanel
          state={state}
          onDecodeRecording={(order) => dispatchForPanel({ type: 'DECODE_RECORDING', order })}
          onChooseDecision={(decision) => dispatchForPanel({ type: 'CHOOSE_DECISION', decision })}
          reducedMotion={settings.reducedMotion}
          onClose={closeModal}
        />
      );
    case 'workshop':
      return (
        <WorkshopPanel
          state={state}
          onInstallUpgrade={() => dispatchForPanel({ type: 'INSTALL_UPGRADE' })}
          onSetPennant={(color: PennantColor) => {
            dispatchWithFeedback({ type: 'SET_PENNANT', color });
          }}
          onViewEnding={() => openModal({ type: 'ending' })}
          onClose={closeModal}
        />
      );
    case 'dialogue':
      return (
        <DialoguePanel
          dialogue={modal.payload}
          earlier={dialogueHistory}
          playerName={state.playerName}
          dogName={state.dogName}
          appearance={state.appearance}
          onAction={onDialogueAction}
          onClose={closeModal}
        />
      );
    case 'journal':
      return (
        <JournalPanel
          state={state}
          onClose={closeModal}
          unreadLetters={unreadLetters}
          onReadLetters={onReadLetters}
          heardBroadcasts={heardBroadcasts}
          unreadBroadcasts={unreadBroadcasts}
          onReadBroadcasts={onReadBroadcasts}
          reducedMotion={settings.reducedMotion}
        />
      );
    case 'inventory':
      return <InventoryPanel state={state} onClose={closeModal} />;
    case 'directory':
      return (
        <AreaDirectoryPanel
          state={state}
          travelMode={settings.landmarkTravel}
          onSelectLandmark={onSelectLandmark}
          onClose={closeModal}
        />
      );
    case 'pause':
      return (
        <PauseSettingsPanel
          inGame={true}
          state={state}
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onManualSave={persistence.manualSave}
          autosavePaused={autosavePaused}
          onResolveSaveConflict={() => openModal({ type: 'save-conflict' })}
          onExportSave={persistence.exportSave}
          onImportSave={persistence.importSave}
          onUpdateNames={(playerName, dogName) => {
            dispatchWithFeedback({ type: 'UPDATE_PROFILE', playerName, dogName });
          }}
          onReturnToTitle={onReturnToTitle}
          onOpenPhotoMode={() => openModal({ type: 'photo' })}
          onClose={closeModal}
        />
      );
    case 'save-conflict':
      return <SaveConflictPanel onLoadLatest={onLoadLatestSave} onKeepThisTab={onKeepThisTab} onClose={closeModal} />;
    case 'ending':
      return <EndingPanel state={state} reducedMotion={settings.reducedMotion} onContinueExploring={closeModal} onReturnToTitle={onReturnToTitle} />;
    case 'story': {
      const panel = STORY_PANEL_BY_ID.get(modal.panelId);
      if (!panel) return null;
      return <StoryPanelDialog panel={panel} names={state} reducedMotion={settings.reducedMotion} onClose={closeModal} />;
    }
    case 'photo':
      return (
        <PhotoMode
          locationName={mapFor(state.location).name}
          hudHidden={photoHudHidden}
          onHudHiddenChange={onPhotoHudHiddenChange ?? (() => {})}
          getCanvas={getGameCanvas ?? (() => null)}
          onClose={closeModal}
        />
      );
  }
};
