import React from 'react';
import { ITEM_BY_ID } from '../../content/index.ts';
import type { GameState } from '../../domain/index.ts';
import { ItemIcon } from '../ItemIcon.tsx';
import { ModalFrame } from '../ModalFrame.tsx';
import { RangerCard } from '../RangerCard.tsx';

interface InventoryPanelProps {
  state: GameState;
  onClose: () => void;
}

export const InventoryPanel: React.FC<InventoryPanelProps> = ({ state, onClose }) => {
  const entries = Object.entries(state.inventory).filter(([, qty]) => qty > 0);

  return (
    <ModalFrame
      title="Utility Field Pack"
      subtitle={`${state.playerName}’s Gear · Essential Items Protected`}
      onClose={onClose}
      testId="inventory-panel"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close Pack
        </button>
      }
    >
      <RangerCard playerName={state.playerName} appearance={state.appearance ?? { outfit: 'rust', hatBadge: 'star' }} />
      {entries.length === 0 ? (
        <div className="feedback-note">
          Your utility backpack is empty. Check the Ranch Supply Locker once you’ve inspected the
          radio signal.
        </div>
      ) : (
        <div className="card-list">
          {entries.map(([itemId, qty]) => {
            const def = ITEM_BY_ID[itemId];
            return (
              <div key={itemId} className="item-card">
                <ItemIcon itemId={itemId} />
                <div className="item-card-body">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong>{def?.name ?? itemId}</strong>
                    <span className="status-chip warn">QTY ×{qty}</span>
                    {def && (
                      <span className="status-chip neutral">
                        {def.nonconsumable ? 'REUSABLE / PROTECTED' : 'FIELD COMPONENT'}
                      </span>
                    )}
                  </div>
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.86rem', color: 'var(--color-stardust)' }}>
                    {def?.description ?? 'Frontier field item.'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ModalFrame>
  );
};
