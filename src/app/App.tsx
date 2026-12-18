import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  getAntennaDialogue,
  getBuriedCableDialogue,
  getGreenhouseDialogue,
  getRanchRadioIntroDialogue,
  getStarChartDialogue,
  type DialoguePayload,
  type MapInteractable,
} from '../content/index.ts';
import {
  gameStore,
  type Appearance,
  type Command,
  type CommandResult,
  type DomainEvent,
  type Location,
  type PennantColor,
  type RelayChannel,
} from '../domain/index.ts';
import { restoreNoticeMessages, saveRepository, type SaveLoadResult } from '../persistence/saveRepository.ts';
import {
  settingsRepository,
  type GameSettings,
} from '../persistence/settingsRepository.ts';
import { soundAdapter } from '../audio/soundAdapter.ts';
import { mountFrontierGame } from '../game/createGame.ts';
import type { GameBridge, LandmarkTravelMode, NavigationUpdate, VirtualInputVector } from '../game/bridge.ts';
import { GameHud } from '../ui/GameHud.tsx';
import { TitleScreen } from '../ui/panels/TitleScreen.tsx';
import { RadioPanel } from '../ui/panels/RadioPanel.tsx';
import { LockerPanel } from '../ui/panels/LockerPanel.tsx';
import { NavigationPanel } from '../ui/panels/NavigationPanel.tsx';
import { SurveyPanel } from '../ui/panels/SurveyPanel.tsx';
import { PowerPanel } from '../ui/panels/PowerPanel.tsx';
import { RelayPanel } from '../ui/panels/RelayPanel.tsx';
import { ObservatoryConsolePanel } from '../ui/panels/ObservatoryConsolePanel.tsx';
import { WorkshopPanel } from '../ui/panels/WorkshopPanel.tsx';
import { DialoguePanel } from '../ui/panels/DialoguePanel.tsx';
import { JournalPanel } from '../ui/panels/JournalPanel.tsx';
import { InventoryPanel } from '../ui/panels/InventoryPanel.tsx';
import { PauseSettingsPanel } from '../ui/panels/PauseSettingsPanel.tsx';
import { EndingPanel } from '../ui/panels/EndingPanel.tsx';
import { AreaDirectoryPanel } from '../ui/panels/AreaDirectoryPanel.tsx';

type ActiveModal =
  | null
  | { type: 'radio' }
  | { type: 'locker' }
  | { type: 'navigation' }
  | { type: 'survey'; postId: string | null }
  | { type: 'power' }
  | { type: 'relay' }
  | { type: 'console' }
  | { type: 'workshop' }
  | { type: 'dialogue'; payload: DialoguePayload }
  | { type: 'journal' }
  | { type: 'inventory' }
  | { type: 'directory' }
  | { type: 'pause' }
  | { type: 'ending' };

declare global {
  interface Window {
    __GUG_DIAGNOSTICS__?: () => ReturnType<GameBridge['getDiagnostics']> & {
      storeListeners: { stateListeners: number; eventListeners: number };
      location: Location;
      step: string;
    };
  }
}

export const App: React.FC = () => {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot);

  const [screen, setScreen] = useState<'title' | 'playing'>('title');
  const [saveStatus, setSaveStatus] = useState<SaveLoadResult>(() => saveRepository.inspect());
  const [settings, setSettings] = useState<GameSettings>(() => settingsRepository.load());
  const [modal, setModal] = useState<ActiveModal>(null);
  const [titleSettingsOpen, setTitleSettingsOpen] = useState(false);
  const [nearby, setNearby] = useState<MapInteractable | null>(null);
  const [banner, setBanner] = useState<{ kind: 'info' | 'warning'; text: string } | null>(null);
  const [guidedTravel, setGuidedTravel] = useState<{ targetName: string | null } | null>(null);

  const phaserHostRef = useRef<HTMLDivElement>(null);
  const bridgeRef = useRef<GameBridge | null>(null);
  const allowOverwriteNewerRef = useRef(false);
  const bannerTimerRef = useRef<number | null>(null);
  const lastNoticeRef = useRef<{ text: string; at: number } | null>(null);

  const showBanner = useCallback((kind: 'info' | 'warning', text: string) => {
    setBanner({ kind, text });
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setBanner(null);
      bannerTimerRef.current = null;
    }, 6500);
  }, []);

  // GUG-001 navigation feedback: non-blocking notices, never re-announcing the same failure back-to-back.
  const handleNavigationUpdate = useCallback(
    (update: NavigationUpdate) => {
      if (update.type === 'status') {
        setGuidedTravel(update.active && update.guided ? { targetName: update.targetName } : null);
        return;
      }
      const now = Date.now();
      const last = lastNoticeRef.current;
      if (last && last.text === update.message && now - last.at < 4000) return;
      lastNoticeRef.current = { text: update.message, at: now };
      showBanner('info', update.message);
    },
    [showBanner],
  );

  // Unlock Web Audio strictly after first user interaction (never autoplay)
  useEffect(() => {
    const unlockOnce = () => {
      soundAdapter.unlock();
      soundAdapter.updateSettings(settings);
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, [settings]);

  // Apply settings updates to sound, persistence, and Phaser
  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    settingsRepository.save(next);
    soundAdapter.updateSettings(next);
    bridgeRef.current?.updateSettings(next);
  }, []);

  // Subscribe to committed domain events for autosave, audio SFX, and HUD notifications
  useEffect(() => {
    const unsub = gameStore.subscribeEvents((events: readonly DomainEvent[], committedState, command: Command) => {
      // Autosave on meaningful commands and travel
      if (command.type !== 'CHECKPOINT_POSITION' || events.length > 0) {
        const writeRes = saveRepository.save(committedState, {
          allowOverwriteNewer: allowOverwriteNewerRef.current,
        });
        if (!writeRes.ok) {
          showBanner('warning', writeRes.warning);
        }
      }

      for (const evt of events) {
        switch (evt.type) {
          case 'MISSION_STARTED':
            soundAdapter.play('signalLock');
            showBanner('info', 'Mission logged: First Contact — The Last Broadcast.');
            break;
          case 'SIGNAL_IDENTIFIED':
            soundAdapter.play('signalLock');
            showBanner('info', '7.1130 MHz distress beacon logged! Pack supplies at the Ranch Locker.');
            break;
          case 'ITEM_COLLECTED':
            soundAdapter.play('collect');
            showBanner('info', `Collected ${evt.itemId.replace(/-/g, ' ')} into your utility pack.`);
            break;
          case 'TRAVELED':
            soundAdapter.play('travel');
            showBanner('info', `Wayfarer landed safely at ${evt.to}.`);
            break;
          case 'POST_SAMPLED':
            soundAdapter.play('samplePost');
            break;
          case 'CABLE_DISCOVERED':
            soundAdapter.play('dogCue');
            showBanner('info', `${committedState.dogName} uncovered the observatory conduit route!`);
            break;
          case 'POWER_PART_INSTALLED':
            soundAdapter.play('collect');
            break;
          case 'POWER_RESTORED':
            soundAdapter.play('powerSwitch');
            showBanner('info', 'Observatory bus energized! Diagnose the east Relay Rack next.');
            break;
          case 'RELAY_SOLVED':
            soundAdapter.play('relaySuccess');
            break;
          case 'RECORDING_DECODED':
            soundAdapter.play('signalLock');
            break;
          case 'DECISION_MADE':
            soundAdapter.play('signalLock');
            break;
          case 'BADGE_AWARDED':
            soundAdapter.play('badge');
            showBanner('info', `Mission Patch Awarded: ${evt.badgeId.replace(/-/g, ' ').toUpperCase()}!`);
            break;
          case 'UPGRADE_INSTALLED':
            soundAdapter.play('upgrade');
            setModal({ type: 'ending' });
            break;
          case 'PENNANT_CHANGED':
            soundAdapter.play('uiClick');
            break;
          default:
            break;
        }
      }
    });
    return unsub;
  }, [showBanner]);

  const dispatchWithFeedback = useCallback((command: Command): CommandResult => {
    const res = gameStore.dispatch(command);
    if (!res.ok) {
      soundAdapter.play('error');
    }
    return res;
  }, []);

  const handleWorldInteract = useCallback(
    (interactable: MapInteractable) => {
      const snap = gameStore.getSnapshot();
      soundAdapter.play('uiClick');

      switch (interactable.kind) {
        case 'radio':
          if (snap.step === 'arrival') {
            setModal({ type: 'dialogue', payload: getRanchRadioIntroDialogue(snap) });
          } else {
            setModal({ type: 'radio' });
          }
          break;
        case 'locker':
          setModal({ type: 'locker' });
          break;
        case 'wayfarer':
        case 'observatory-exit':
          setModal({ type: 'navigation' });
          break;
        case 'workshop':
          setModal({ type: 'workshop' });
          break;
        case 'greenhouse':
          setModal({ type: 'dialogue', payload: getGreenhouseDialogue(snap) });
          break;
        case 'antenna':
          setModal({ type: 'dialogue', payload: getAntennaDialogue(snap) });
          break;
        case 'survey-post':
          setModal({ type: 'survey', postId: interactable.postId ?? null });
          break;
        case 'buried-cable':
          setModal({ type: 'dialogue', payload: getBuriedCableDialogue(snap) });
          break;
        case 'observatory-gate':
          if (snap.cableFound) {
            const res = dispatchWithFeedback({ type: 'TRAVEL', destination: interactable.targetLocation ?? 'observatory' });
            if (!res.ok) showBanner('warning', res.reason);
          } else {
            showBanner(
              'info',
              `The rockfall hides the trail. Finish the canyon survey and investigate the buried cable with ${snap.dogName} first.`,
            );
          }
          break;
        case 'salvage-crate': {
          const sourceId = interactable.sourceId ?? 'observatory-salvage-crate';
          if (snap.collectedSources.includes(sourceId)) {
            showBanner('info', 'Salvage crate is empty — Shielded Feeder Cable already packed.');
          } else {
            const res = dispatchWithFeedback({ type: 'COLLECT', sourceId });
            if (!res.ok) showBanner('warning', res.reason);
          }
          break;
        }
        case 'power-junction':
          setModal({ type: 'power' });
          break;
        case 'relay-rack':
          setModal({ type: 'relay' });
          break;
        case 'observatory-console':
          setModal({ type: 'console' });
          break;
        case 'star-chart':
          setModal({ type: 'dialogue', payload: getStarChartDialogue(snap) });
          break;
      }
    },
    [dispatchWithFeedback, showBanner],
  );

  // Mount Phaser scene when entering playing screen, destroy cleanly on exit
  useEffect(() => {
    if (screen !== 'playing' || !phaserHostRef.current) return;

    const bridge = mountFrontierGame(phaserHostRef.current, settings, {
      onInteract: handleWorldInteract,
      onNearbyChange: setNearby,
      onNavigation: handleNavigationUpdate,
      onAutomaticTransition: (destination) => {
        const res = dispatchWithFeedback({ type: 'TRAVEL', destination });
        if (!res.ok) showBanner('warning', res.reason);
      },
    });
    bridgeRef.current = bridge;

    window.__GUG_DIAGNOSTICS__ = () => {
      const diag = bridge.getDiagnostics();
      const snap = gameStore.getSnapshot();
      return {
        ...diag,
        storeListeners: gameStore.getListenerCounts(),
        location: snap.location,
        step: snap.step,
      };
    };

    return () => {
      delete window.__GUG_DIAGNOSTICS__;
      bridge.destroy();
      bridgeRef.current = null;
      setNearby(null);
      setGuidedTravel(null);
    };
    // Intentionally mount/unmount Phaser only on screen transition; settings update via bridge.updateSettings
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, handleWorldInteract, dispatchWithFeedback, showBanner, handleNavigationUpdate]);

  // Freeze Phaser movement whenever any modal is open
  useEffect(() => {
    bridgeRef.current?.setPaused(modal !== null);
  }, [modal]);

  // Global keyboard shortcuts while playing (J, M, I, L, Esc)
  useEffect(() => {
    if (screen !== 'playing') return;
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (event.key === 'Escape') {
        if (modal === null) {
          event.preventDefault();
          setModal({ type: 'pause' });
        }
        return;
      }

      if (modal !== null) return;

      const lower = event.key.toLowerCase();
      if (lower === 'j') {
        event.preventDefault();
        setModal({ type: 'journal' });
      } else if (lower === 'm') {
        event.preventDefault();
        setModal({ type: 'navigation' });
      } else if (lower === 'i') {
        event.preventDefault();
        setModal({ type: 'inventory' });
      } else if (lower === 'l') {
        event.preventDefault();
        setModal({ type: 'directory' });
      } else if (lower === 'v') {
        const loc = gameStore.getSnapshot().location;
        if (loc === 'ranch' || loc === 'canyon') {
          event.preventDefault();
          handleUpdateSettings({
            ...settings,
            cameraView: settings.cameraView === 'overview' ? 'closeup' : 'overview',
          });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, modal, settings, handleUpdateSettings]);

  const handleContinue = () => {
    const inspected = saveRepository.inspect();
    setSaveStatus(inspected);
    if (inspected.status === 'ok' || inspected.status === 'recovered') {
      gameStore.hydrate(inspected.envelope.state);
      const corrections = restoreNoticeMessages(inspected);
      const notices = [...(inspected.status === 'recovered' ? [inspected.warning] : []), ...corrections];
      if (notices.length) {
        showBanner('warning', notices.join(' '));
      }
      if (corrections.length) {
        // Persist the corrected save so the next Continue does not repeat the notice.
        saveRepository.save(gameStore.getSnapshot(), { allowOverwriteNewer: allowOverwriteNewerRef.current });
      }
      setScreen('playing');
    }
  };

  const handleStartNewGame = (options: {
    playerName: string;
    dogName: string;
    appearance: Appearance;
    overwriteConfirmed: boolean;
  }) => {
    allowOverwriteNewerRef.current = options.overwriteConfirmed;
    const fresh = gameStore.reset({
      playerName: options.playerName,
      dogName: options.dogName,
      appearance: options.appearance,
    });
    const res = saveRepository.save(fresh, { allowOverwriteNewer: options.overwriteConfirmed });
    if (!res.ok) {
      showBanner('warning', res.warning);
    }
    setSaveStatus(saveRepository.inspect());
    setModal(null);
    setScreen('playing');
  };

  const handleReturnToTitle = () => {
    setModal(null);
    setSaveStatus(saveRepository.inspect());
    setScreen('title');
  };

  const handleDialogueAction = (kind: DialoguePayload['actionKind']) => {
    if (kind === 'start-mission') {
      const res = dispatchWithFeedback({ type: 'START_MISSION' });
      if (res.ok) {
        setModal({ type: 'radio' });
      }
      return;
    }
    if (kind === 'investigate-cable') {
      const res = dispatchWithFeedback({ type: 'INVESTIGATE_CABLE' });
      if (res.ok) {
        setModal(null);
      }
      return;
    }
    setModal(null);
  };

  const handleVirtualInput = useCallback((vec: VirtualInputVector) => {
    bridgeRef.current?.setVirtualInput(vec);
  }, []);

  return (
    <div className="app-shell" data-reduced-motion={settings.reducedMotion ? 'true' : 'false'}>
      {screen === 'title' ? (
        <>
          <TitleScreen
            saveStatus={saveStatus}
            onContinue={handleContinue}
            onStartNewGame={handleStartNewGame}
            onOpenSettings={() => setTitleSettingsOpen(true)}
          />
          {titleSettingsOpen && (
            <PauseSettingsPanel
              inGame={false}
              state={state}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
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

          <GameHud
            state={state}
            settings={settings}
            nearby={nearby}
            banner={banner}
            onDismissBanner={() => setBanner(null)}
            onInteract={() => bridgeRef.current?.triggerInteract()}
            onOpenJournal={() => setModal({ type: 'journal' })}
            onOpenMap={() => setModal({ type: 'navigation' })}
            onOpenInventory={() => setModal({ type: 'inventory' })}
            onOpenDirectory={() => setModal({ type: 'directory' })}
            onOpenPause={() => setModal({ type: 'pause' })}
            onToggleCameraView={() =>
              handleUpdateSettings({
                ...settings,
                cameraView: settings.cameraView === 'overview' ? 'closeup' : 'overview',
              })
            }
            onVirtualInput={handleVirtualInput}
            guidedTravel={guidedTravel}
            onCancelTravel={() => bridgeRef.current?.cancelNavigation()}
          />

          {modal?.type === 'radio' && (
            <RadioPanel
              state={state}
              reducedMotion={settings.reducedMotion}
              onStepSound={() => soundAdapter.play('radioStep')}
              onIdentify={(frequencyHz) => {
                const res = dispatchWithFeedback({ type: 'IDENTIFY_SIGNAL', frequencyHz });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'locker' && (
            <LockerPanel
              state={state}
              onCollect={(sourceId) => {
                const res = dispatchWithFeedback({ type: 'COLLECT', sourceId });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'navigation' && (
            <NavigationPanel
              state={state}
              onTravel={(destination: Location) => {
                const res = dispatchWithFeedback({ type: 'TRAVEL', destination });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'survey' && (
            <SurveyPanel
              state={state}
              activePostId={modal.postId}
              onSamplePost={(postId) => {
                const res = dispatchWithFeedback({ type: 'SAMPLE_POST', postId });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'power' && (
            <PowerPanel
              state={state}
              onInstallFuse={() => {
                const res = dispatchWithFeedback({ type: 'INSTALL_FUSE' });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onInstallCable={() => {
                const res = dispatchWithFeedback({ type: 'INSTALL_CABLE' });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onSetSwitch={(closed) => {
                const res = dispatchWithFeedback({ type: 'SET_SWITCH', closed });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'relay' && (
            <RelayPanel
              state={state}
              onSelectRelay={(channel: RelayChannel) => {
                const res = dispatchWithFeedback({ type: 'SELECT_RELAY', channel });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'console' && (
            <ObservatoryConsolePanel
              state={state}
              onDecodeRecording={(order) => {
                const res = dispatchWithFeedback({ type: 'DECODE_RECORDING', order });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onChooseDecision={(decision) => {
                const res = dispatchWithFeedback({ type: 'CHOOSE_DECISION', decision });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'workshop' && (
            <WorkshopPanel
              state={state}
              onInstallUpgrade={() => {
                const res = dispatchWithFeedback({ type: 'INSTALL_UPGRADE' });
                return res.ok ? { ok: true } : { ok: false, reason: res.reason };
              }}
              onSetPennant={(color: PennantColor) => {
                dispatchWithFeedback({ type: 'SET_PENNANT', color });
              }}
              onViewEnding={() => setModal({ type: 'ending' })}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'dialogue' && (
            <DialoguePanel
              dialogue={modal.payload}
              onAction={handleDialogueAction}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'journal' && (
            <JournalPanel state={state} onClose={() => setModal(null)} />
          )}

          {modal?.type === 'inventory' && (
            <InventoryPanel state={state} onClose={() => setModal(null)} />
          )}

          {modal?.type === 'directory' && (
            <AreaDirectoryPanel
              state={state}
              travelMode={settings.landmarkTravel}
              onSelectLandmark={(id, mode: LandmarkTravelMode) => {
                setModal(null);
                bridgeRef.current?.travelToLandmark(id, mode);
              }}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'pause' && (
            <PauseSettingsPanel
              inGame={true}
              state={state}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onManualSave={() => {
                const res = saveRepository.save(gameStore.getSnapshot(), {
                  allowOverwriteNewer: allowOverwriteNewerRef.current,
                });
                return res.ok
                  ? { ok: true, text: `Saved progress at ${new Date(res.savedAt).toLocaleTimeString()}.` }
                  : { ok: false, text: res.warning };
              }}
              onExportSave={() => saveRepository.exportJson(gameStore.getSnapshot())}
              onImportSave={(raw) => {
                const res = saveRepository.importJson(raw);
                if (!res.ok) return { ok: false, text: res.reason };
                gameStore.hydrate(res.envelope.state);
                saveRepository.save(res.envelope.state, { allowOverwriteNewer: true });
                return {
                  ok: true,
                  text: ['Save JSON validated and loaded.', ...restoreNoticeMessages(res)].join(' '),
                };
              }}
              onUpdateNames={(playerName, dogName) => {
                dispatchWithFeedback({ type: 'UPDATE_PROFILE', playerName, dogName });
              }}
              onReturnToTitle={handleReturnToTitle}
              onClose={() => setModal(null)}
            />
          )}

          {modal?.type === 'ending' && (
            <EndingPanel
              state={state}
              onContinueExploring={() => setModal(null)}
              onReturnToTitle={handleReturnToTitle}
            />
          )}
        </main>
      )}
    </div>
  );
};
