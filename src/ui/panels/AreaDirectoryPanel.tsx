import React from 'react';
import { mapFor } from '../../content/index.ts';
import type { GameState } from '../../domain/index.ts';
import type { LandmarkTravelMode } from '../../game/bridge.ts';
import { ModalFrame } from '../ModalFrame.tsx';
import { InteractionIcon } from '../InteractionIcon.tsx';
import { INTERACTION_ACTION_LABEL, interactionAction } from '../../world/index.ts';

interface AreaDirectoryPanelProps {
  state: GameState;
  /** The player's saved preference; the other mode stays one click away on every row. */
  travelMode: LandmarkTravelMode;
  onSelectLandmark: (interactableId: string, mode: LandmarkTravelMode) => void;
  onClose: () => void;
}

export const AreaDirectoryPanel: React.FC<AreaDirectoryPanelProps> = ({
  state,
  travelMode,
  onSelectLandmark,
  onClose,
}) => {
  const map = mapFor(state.location);
  const altMode: LandmarkTravelMode = travelMode === 'direct' ? 'guided' : 'direct';

  return (
    <ModalFrame
      title={`${map.name} — Area Landmarks`}
      subtitle="Keyboard-Accessible Scene Directory & Textual Description"
      onClose={onClose}
      testId="area-directory-panel"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close Directory
        </button>
      }
    >
      <div className="instrument-box">
        <div className="readout-label">{map.regionLabel}</div>
        <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem' }}>{map.ambientDescription}</p>
        <p style={{ margin: '0.45rem 0 0', fontSize: '0.82rem', color: 'var(--text-muted-on-dark)' }}>
          Companion: {state.dogName} is traveling safely beside {state.playerName}.
        </p>
        <p style={{ margin: '0.45rem 0 0', fontSize: '0.82rem', color: 'var(--text-muted-on-dark)' }} data-testid="landmark-travel-mode">
          {travelMode === 'direct'
            ? 'Landmark travel: Direct. Choosing a landmark takes you straight there. Use “Walk there” to travel on foot.'
            : 'Landmark travel: Guided walk. Choosing a landmark walks you there; any movement key stops the walk. Use “Go directly” to skip the walk.'}{' '}
          Change the default in Settings.
        </p>
      </div>

      <div className="card-list" role="list" aria-label="Interactive objects in current scene">
        {map.interactables.map((obj) => (
          <div key={obj.id} className="item-card" role="listitem">
            <div>
              <span className="interaction-chip" data-action={interactionAction(obj.kind)} data-testid={`landmark-action-${obj.id}`}>
                <InteractionIcon action={interactionAction(obj.kind)} size={16} decorative />
                {INTERACTION_ACTION_LABEL[interactionAction(obj.kind)]}
              </span>
              <strong style={{ display: 'block' }}>{obj.name}</strong>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--color-stardust)' }}>
                {obj.description}
              </p>
            </div>
            <div className="landmark-actions">
              <button
                type="button"
                className="btn btn-solar btn-sm"
                onClick={() => onSelectLandmark(obj.id, travelMode)}
                data-testid={`landmark-go-${obj.id}`}
              >
                {obj.actionLabel}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onSelectLandmark(obj.id, altMode)}
                aria-label={`${altMode === 'guided' ? 'Walk to' : 'Go directly to'} ${obj.name}`}
                data-testid={`landmark-${altMode}-${obj.id}`}
              >
                {altMode === 'guided' ? 'Walk there' : 'Go directly'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </ModalFrame>
  );
};
