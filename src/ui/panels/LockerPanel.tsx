import React, { useState } from 'react';
import { ITEM_BY_ID } from '../../content/index.ts';
import { isStepAtLeast, missionStep, type GameState } from '../../domain/index.ts';
import { ItemIcon } from '../ItemIcon.tsx';
import { ModalFrame } from '../ModalFrame.tsx';

interface LockerPanelProps {
  state: GameState;
  onCollect: (sourceId: string) => { ok: boolean; reason?: string };
  onClose: () => void;
}

const LOCKER_ENTRIES = [
  { sourceId: 'ranch-locker-kit', itemId: 'repair-kit' },
  { sourceId: 'ranch-locker-fuse', itemId: 'spare-fuse' },
] as const;

export const LockerPanel: React.FC<LockerPanelProps> = ({ state, onCollect, onClose }) => {
  const [message, setMessage] = useState<string | null>(null);
  const unlocked = isStepAtLeast(missionStep(state), 'prepare');

  const handleCollect = (sourceId: string) => {
    const res = onCollect(sourceId);
    if (!res.ok) {
      setMessage(res.reason ?? 'Could not collect item right now.');
    } else {
      setMessage('Packed safely into your field pack.');
    }
  };

  return (
    <ModalFrame
      title="Ranch Supply Locker"
      subtitle="Standing Wave Ranch · Field Gear"
      onClose={onClose}
      testId="locker-panel"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close Locker
        </button>
      }
    >
      {!unlocked && (
        <div className="feedback-note hint" role="status">
          Identify the distress signal at the Ranch Radio Console first so you know what parts to
          pack for the badlands.
        </div>
      )}

      <div className="card-list">
        {LOCKER_ENTRIES.map(({ sourceId, itemId }) => {
          const item = ITEM_BY_ID[itemId]!;
          const collected = state.collectedSources.includes(sourceId);
          return (
            <div key={sourceId} className="item-card">
              <ItemIcon itemId={itemId} />
              <div className="item-card-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong>{item.name}</strong>
                  <span className={`status-chip ${collected ? 'ok' : 'warn'}`}>
                    {collected ? '✓ COLLECTED' : 'AVAILABLE'}
                  </span>
                </div>
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.88rem', color: 'var(--color-stardust)' }}>
                  {item.description}
                </p>
              </div>
              <button
                type="button"
                className={collected ? 'btn btn-secondary btn-sm' : 'btn btn-solar btn-sm'}
                disabled={!unlocked}
                onClick={() => handleCollect(sourceId)}
                data-testid={`collect-${sourceId}`}
              >
                {collected ? 'Already Packed' : `Collect ${item.shortLabel}`}
              </button>
            </div>
          );
        })}
      </div>

      {message && (
        <div className="feedback-note success" role="status">
          {message}
        </div>
      )}
    </ModalFrame>
  );
};
