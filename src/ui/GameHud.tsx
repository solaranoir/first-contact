import React, { useEffect, useState } from 'react';
import { MAPS, MISSION_STEP_MAP, type MapInteractable } from '../content/index.ts';
import type { GameState } from '../domain/index.ts';
import type { GameSettings } from '../persistence/settingsRepository.ts';
import type { VirtualInputVector } from '../game/bridge.ts';

interface GameHudProps {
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
  onVirtualInput: (vec: VirtualInputVector) => void;
  /** Active guided landmark travel (GUG-001), or null. */
  guidedTravel?: { targetName: string | null } | null;
  onCancelTravel?: () => void;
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
  onVirtualInput,
  guidedTravel = null,
  onCancelTravel,
}) => {
  const [isSmallViewport, setIsSmallViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 760 : false,
  );

  useEffect(() => {
    const onResize = () => setIsSmallViewport(window.innerWidth <= 760);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const map = MAPS[state.location];
  const guide = MISSION_STEP_MAP[state.step];
  const interactKeyLabel = settings.keyBindings.interact.replace('Key', '');
  const showDpad =
    settings.touchControls === 'always' ||
    (settings.touchControls === 'auto' && isSmallViewport);

  const pressDir = (x: number, y: number) => () => onVirtualInput({ x, y });
  const releaseDir = () => onVirtualInput({ x: 0, y: 0 });

  return (
    <>
      <header className="hud-top" aria-label="Mission status and navigation">
        <div className="hud-objective-block">
          <div className="hud-location-row">
            <span className="hud-location-name" data-testid="hud-location">
              {map.name}
            </span>
            <span className="hud-step-pill" data-testid="hud-step">
              Beat {guide?.beatNumber ?? 1}/12 · {guide?.title ?? state.step}
            </span>
          </div>
          <p className="hud-objective-text" role="status" aria-live="polite" data-testid="hud-objective">
            {guide?.objective}
          </p>
        </div>

        <nav className="hud-nav-buttons" aria-label="Game menus">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenDirectory}
            data-testid="hud-landmarks-btn"
          >
            Landmarks [L]
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenJournal}
            data-testid="hud-journal-btn"
          >
            Journal [J]
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenMap}
            data-testid="hud-map-btn"
          >
            Map [M]
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenInventory}
            data-testid="hud-inventory-btn"
          >
            Pack [I]
          </button>
          <button
            type="button"
            className="btn btn-solar btn-sm"
            onClick={onOpenPause}
            data-testid="hud-pause-btn"
          >
            Pause [Esc]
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
          <div className="hud-controls-hint" aria-hidden="true">
            WASD/Arrows Move · Click Walk · {interactKeyLabel} Interact
          </div>
        )}

        {guidedTravel && (
          <div className="hud-interact-card" data-testid="hud-guided-travel">
            <div>
              <div style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--color-solar-bright)' }}>
                GUIDED TRAVEL
              </div>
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
            <div>
              <div style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--color-solar-bright)' }}>
                NEARBY OBJECT
              </div>
              <strong style={{ fontSize: '0.92rem' }}>{nearby.name}</strong>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onInteract}
              data-testid="hud-interact-btn"
            >
              {nearby.actionLabel} [{interactKeyLabel}]
            </button>
          </div>
        )}
      </div>
    </>
  );
};
