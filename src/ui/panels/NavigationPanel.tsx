import React, { useRef, useState } from 'react';
import { TERRITORIES } from '../../content/index.ts';
import { canTravelToLocation, type GameState, type Location } from '../../domain/index.ts';
import { ModalFrame } from '../ModalFrame.tsx';
import { GalacticChart } from '../chart/GalacticChart.tsx';

interface NavigationPanelProps {
  state: GameState;
  onTravel: (destination: Location) => { ok: boolean; reason?: string };
  onClose: () => void;
}

export const NavigationPanel: React.FC<NavigationPanelProps> = ({ state, onTravel, onClose }) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const cardRefs = useRef(new Map<string, HTMLDivElement>());

  /** GUG-062: choosing a territory on the chart shows its card in the list below. */
  const selectTerritory = (id: string) => {
    setSelectedId(id);
    cardRefs.current.get(id)?.scrollIntoView?.({ block: 'nearest' });
  };

  const handleLaunch = (dest: Location) => {
    const res = onTravel(dest);
    if (!res.ok) {
      setFeedback(res.reason ?? 'Cannot travel to this destination yet.');
    } else {
      onClose();
    }
  };

  return (
    <ModalFrame
      title="Wayfarer Navigation Console"
      subtitle="Outer Meridian Sector Chart · No Fuel Restrictions"
      onClose={onClose}
      testId="navigation-panel"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close Chart
        </button>
      }
    >
      <GalacticChart state={state} selectedId={selectedId} onSelect={selectTerritory} />

      {feedback && (
        <div className="feedback-note error" role="alert">
          {feedback}
        </div>
      )}

      <div className="card-list">
        {TERRITORIES.map((territory) => {
          const isCurrent = territory.playableLocation === state.location;
          const travelCheck =
            territory.playableLocation !== null
              ? canTravelToLocation(state, territory.playableLocation)
              : { allowed: false, reason: territory.lockedReason };

          return (
            <div
              key={territory.id}
              className={`item-card${territory.id === selectedId ? ' is-selected' : ''}`}
              ref={(el) => {
                if (el) cardRefs.current.set(territory.id, el);
                else cardRefs.current.delete(territory.id);
              }}
              data-testid={`territory-card-${territory.id}`}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong>{territory.name}</strong>
                  <span style={{ fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted-on-dark)' }}>
                    {territory.coordinatesLabel}
                  </span>
                  {isCurrent ? (
                    <span className="status-chip ok">● CURRENT LOCATION</span>
                  ) : territory.playableLocation === null ? (
                    <span className="status-chip neutral">FUTURE SECTOR</span>
                  ) : travelCheck.allowed ? (
                    <span className="status-chip warn">READY TO LAUNCH</span>
                  ) : (
                    <span className="status-chip fault">LOCKED</span>
                  )}
                </div>
                <p style={{ margin: '0.3rem 0 0', fontSize: '0.86rem', color: 'var(--color-stardust)' }}>
                  {territory.description}
                </p>
                {!isCurrent && !travelCheck.allowed && (
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.8rem', color: 'var(--text-muted-on-dark)' }}>
                    <em>{travelCheck.reason ?? territory.lockedReason}</em>
                  </p>
                )}
              </div>

              {territory.playableLocation !== null && (
                <button
                  type="button"
                  className={travelCheck.allowed ? 'btn btn-solar btn-sm' : 'btn btn-secondary btn-sm'}
                  disabled={isCurrent || !travelCheck.allowed}
                  onClick={() => handleLaunch(territory.playableLocation!)}
                  data-testid={`travel-${territory.playableLocation}`}
                >
                  {isCurrent ? 'Docked Here' : `Fly to ${territory.name.split(' ')[0]}`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </ModalFrame>
  );
};
