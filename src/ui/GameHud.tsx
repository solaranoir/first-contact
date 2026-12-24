import React, { useEffect, useRef, useState } from 'react';
import { MISSION_STEP_MAP, mapFor, type MapInteractable } from '../content/index.ts';
import { missionStep, type GameState } from '../domain/index.ts';
import type { GameSettings } from '../persistence/settingsRepository.ts';
import type { VirtualInputVector } from '../game/bridge.ts';
import type { CompanionStatus } from '../game/companion/companionStatus.ts';
import { companionStatusLabel } from './companionLabel.ts';
import { GAMEPAD_LABELS, type GamepadAction, type InputModeState } from '../app/input/gamepad.ts';
import { InteractionIcon } from './InteractionIcon.tsx';
import { INTERACTION_ACTION_LABEL, interactionAction } from '../world/index.ts';

interface GameHudProps {
  /** GUG-066: keyboard or controller, for prompts. */
  inputMode?: InputModeState;
  state: GameState;
  settings: GameSettings;
  nearby: MapInteractable | null;
  banner: { kind: 'info' | 'warning'; text: string } | null;
  onDismissBanner: () => void;
  onInteract: () => void;
  onOpenJournal: () => void;
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onOpenDirectory: () => void;
  onOpenPause: () => void;
  onToggleCameraView?: () => void;
  onVirtualInput: (vec: VirtualInputVector) => void;
  /** Active guided landmark travel (GUG-001), or null. */
  guidedTravel?: { targetName: string | null } | null;
  onCancelTravel?: () => void;
  /** GUG-057: Scout's coarse status from the scene. */
  companionStatus?: CompanionStatus;
}

export const GameHud: React.FC<GameHudProps> = ({
  state,
  settings,
  nearby,
  banner,
  onDismissBanner,
  onInteract,
  onOpenJournal,
  onOpenMap,
  onOpenInventory,
  onOpenDirectory,
  onOpenPause,
  onToggleCameraView,
  onVirtualInput,
  guidedTravel = null,
  onCancelTravel,
  companionStatus = 'beside',
  inputMode,
}) => {
  const step = missionStep(state);
  const [isSmallViewport, setIsSmallViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 760 : false,
  );
  // Collapsible field-guide controls: visible during intro Beat 1, tucked away cleanly afterwards
  const [controlsOverride, setControlsOverride] = useState<boolean | null>(null);
  const controlsExpanded = controlsOverride ?? step === 'arrival';

  useEffect(() => {
    const onResize = () => setIsSmallViewport(window.innerWidth <= 760);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const map = mapFor(state.location);
  const guide = MISSION_STEP_MAP[step];
  // GUG-066: prompts name controller buttons while a controller is in use.
  const padLabels = inputMode?.mode === 'gamepad' ? GAMEPAD_LABELS[inputMode.style] : null;
  const interactKeyLabel = padLabels ? padLabels.confirm : settings.keyBindings.interact.replace('Key', '');
  const hint = (action: GamepadAction, key: string) => <span className="hud-key-hint"> [{padLabels ? padLabels[action] : key}]</span>;
  const showDpad =
    settings.touchControls === 'always' ||
    (settings.touchControls === 'auto' && isSmallViewport);
  const isOverview = settings.cameraView === 'overview';

  // GUG-065: contextual panels dock just below the tool rack, which wraps to more rows at larger
  // text and HUD sizes. Publish where it ends.
  const rackRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const rack = rackRef.current;
    if (!rack || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty('--hud-rack-bottom', `${Math.ceil(rack.getBoundingClientRect().bottom)}px`);
    const observer = new ResizeObserver(publish);
    observer.observe(rack);
    window.addEventListener('resize', publish);
    publish();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', publish);
      root.style.removeProperty('--hud-rack-bottom');
    };
  }, []);

  const pressDir = (x: number, y: number) => () => onVirtualInput({ x, y });
  const releaseDir = () => onVirtualInput({ x: 0, y: 0 });

  return (
    <>
      {/* Floating corner field instruments: leaves top-center sky & northern ranch fence clear */}
      <header className="hud-top" aria-label="Mission status and navigation">
        <section
          className={`hud-mission-card analog-surface${isOverview ? ' hud-mission-card--overview' : ''}`}
          aria-label="Current mission log"
          data-mission-step={step}
        >
          <div className="hud-mission-header">
            <span className="hud-location-name" data-testid="hud-location">
              {map.name}
            </span>
          </div>
          {/* GUG-058: the beat is named, not counted. Progress lives in the journal. */}
          <div className="hud-mission-title" data-testid="hud-mission-title">
            {guide?.title ?? step}
          </div>
          <div className="hud-mission-divider" aria-hidden="true" />
          <div className="hud-objective-kicker">Current Objective</div>
          <p className="hud-objective-text" role="status" aria-live="polite" data-testid="hud-objective">
            {guide?.objective}
          </p>
          {/* GUG-057: companion status. Not a live region: it changes as Scout moves, and the
              relocation notices already announce the moments that matter. */}
          <div className="hud-companion" data-testid="hud-companion">
            <span className="hud-companion-name">{state.dogName}</span>
            <span aria-hidden="true"> · </span>
            <span className={`hud-companion-status hud-companion-status--${companionStatus}`} data-testid="hud-companion-status">
              {companionStatusLabel(companionStatus, step)}
            </span>
          </div>
        </section>

        <nav ref={rackRef} className="hud-tool-rack analog-surface" aria-label="Game menus">
          {map.definition.camera.overview && onToggleCameraView && (
            <button
              type="button"
              className="btn btn-secondary btn-sm hud-tool-btn"
              onClick={onToggleCameraView}
              aria-pressed={isOverview}
              title="Toggle between exploration framing and full-map overview (V)"
              data-testid="hud-camera-view-btn"
            >
              {isOverview ? 'Close-up' : 'Overview'}
              {hint('camera', 'V')}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm hud-tool-btn"
            onClick={onOpenDirectory}
            data-testid="hud-landmarks-btn"
          >
            Landmarks{hint('landmarks', 'L')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm hud-tool-btn"
            onClick={onOpenJournal}
            data-testid="hud-journal-btn"
          >
            Journal{hint('journal', 'J')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm hud-tool-btn"
            onClick={onOpenMap}
            data-testid="hud-map-btn"
          >
            Map{hint('map', 'M')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm hud-tool-btn"
            onClick={onOpenInventory}
            data-testid="hud-inventory-btn"
          >
            Satchel{hint('satchel', 'I')}
          </button>
          <button
            type="button"
            className="btn btn-solar btn-sm hud-tool-btn"
            onClick={onOpenPause}
            data-testid="hud-pause-btn"
          >
            Pause{hint('pause', 'Esc')}
          </button>
        </nav>
      </header>

      {banner && (
        <div
          className={`hud-toast-banner ${banner.kind === 'warning' ? 'warning' : ''}`}
          role={banner.kind === 'warning' ? 'alert' : 'status'}
          aria-live="polite"
          data-testid="hud-banner"
        >
          <span>{banner.text}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ minHeight: 28, padding: '0.15rem 0.5rem' }}
            onClick={onDismissBanner}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      <div className="hud-bottom">
        {showDpad ? (
          <div
            className="touch-dpad"
            role="group"
            aria-label="Directional touch controls"
            data-testid="touch-dpad"
          >
            <div />
            <button
              type="button"
              className="dpad-btn"
              aria-label="Move Up"
              onPointerDown={pressDir(0, -1)}
              onPointerUp={releaseDir}
              onPointerLeave={releaseDir}
              onPointerCancel={releaseDir}
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              className="dpad-btn"
              aria-label="Move Left"
              onPointerDown={pressDir(-1, 0)}
              onPointerUp={releaseDir}
              onPointerLeave={releaseDir}
              onPointerCancel={releaseDir}
            >
              ◀
            </button>
            <div />
            <button
              type="button"
              className="dpad-btn"
              aria-label="Move Right"
              onPointerDown={pressDir(1, 0)}
              onPointerUp={releaseDir}
              onPointerLeave={releaseDir}
              onPointerCancel={releaseDir}
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              className="dpad-btn"
              aria-label="Move Down"
              onPointerDown={pressDir(0, 1)}
              onPointerUp={releaseDir}
              onPointerLeave={releaseDir}
              onPointerCancel={releaseDir}
            >
              ▼
            </button>
            <div />
          </div>
        ) : (
          <div className="hud-controls-drawer" data-testid="hud-controls-guide">
            <button
              type="button"
              className="hud-controls-toggle"
              aria-expanded={controlsExpanded}
              onClick={() => setControlsOverride(!controlsExpanded)}
            >
              Field Guide {controlsExpanded ? '▾' : '▸'}
            </button>
            {controlsExpanded && (
              <div className="hud-controls-hint">
                {padLabels
                  ? `Left Stick / D-pad Move · ${padLabels.confirm} Interact · ${padLabels.back} Back · ${padLabels.pause} Pause`
                  : `WASD / Arrows Move · Click Walk · ${interactKeyLabel} Interact`}
                {map.definition.camera.overview ? ` · ${padLabels ? padLabels.camera : 'V'} View` : ''}
              </div>
            )}
          </div>
        )}

        {guidedTravel && (
          <div className="hud-interact-card" data-testid="hud-guided-travel">
            <div>
              <div className="hud-interact-kicker">GUIDED TRAVEL</div>
              <strong style={{ fontSize: '0.92rem' }}>
                {guidedTravel.targetName ? `Walking to ${guidedTravel.targetName}` : 'Walking'}
              </strong>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onCancelTravel}
              data-testid="hud-cancel-travel-btn"
            >
              Stop
            </button>
          </div>
        )}

        {nearby && !guidedTravel && (
          <div className="hud-interact-card" data-testid="hud-interact-prompt">
            <span className="hud-keycap" aria-hidden="true">
              {interactKeyLabel}
            </span>
            <div>
              <div className="hud-interact-kicker">
                {/* GUG-051: the action's icon, with its word written beside it. */}
                <span className="interaction-chip" data-action={interactionAction(nearby.kind)} data-testid="hud-interact-action">
                  <InteractionIcon action={interactionAction(nearby.kind)} size={14} decorative />
                  {INTERACTION_ACTION_LABEL[interactionAction(nearby.kind)]}
                </span>
                <span aria-hidden="true"> · </span>
                {nearby.name}
              </div>
              <strong style={{ fontSize: '0.9rem' }}>{nearby.actionLabel}</strong>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onInteract}
              data-testid="hud-interact-btn"
            >
              Interact
            </button>
          </div>
        )}
      </div>
    </>
  );
};
