import React, { useState } from 'react';
import type { GameState, PennantColor } from '../../domain/index.ts';
import { ModalFrame } from '../ModalFrame.tsx';

interface WorkshopPanelProps {
  state: GameState;
  onInstallUpgrade: () => { ok: boolean; reason?: string };
  onSetPennant: (color: PennantColor) => void;
  onViewEnding: () => void;
  onClose: () => void;
}

const PENNANT_OPTIONS: readonly { color: PennantColor; label: string; swatch: string }[] = [
  { color: 'rust', label: 'Redshift Rust', swatch: '#AD5035' },
  { color: 'sage', label: 'Desert Sage', swatch: '#929F87' },
  { color: 'gold', label: 'Solar Gold', swatch: '#D6A050' },
];

export const WorkshopPanel: React.FC<WorkshopPanelProps> = ({
  state,
  onInstallUpgrade,
  onSetPennant,
  onViewEnding,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const canUpgrade = state.decision !== null && !state.upgradeInstalled;

  const handleInstall = () => {
    const res = onInstallUpgrade();
    if (res.ok) {
      setFeedback('Wideband Meridian Pre-Amp installed on your Standing Wave mast!');
    } else {
      setFeedback(res.reason ?? 'Upgrade not ready yet.');
    }
  };

  return (
    <ModalFrame
      title="Standing Wave Frontier Workshop"
      subtitle="Homestead Bench · Receiver Upgrade & Antenna Pennant"
      onClose={onClose}
      testId="workshop-panel"
      footer={
        <>
          {state.upgradeInstalled && (
            <button
              type="button"
              className="btn btn-solar"
              onClick={onViewEnding}
              data-testid="view-ending-btn"
            >
              View Mission Summary &amp; Credits
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close Workshop
          </button>
        </>
      }
    >
      <div className="instrument-box">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ fontSize: '1.04rem', color: 'var(--color-stardust-light)' }}>
              Wideband Meridian Receiver Upgrade
            </h3>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.88rem', color: 'var(--color-stardust)' }}>
              {state.upgradeInstalled
                ? 'Installed! Your ranch mast now sports a parabolic wideband dish ready for the outer frontier.'
                : state.decision !== null
                  ? 'Calibration data from Redshift Observatory is ready to bolt onto your ranch antenna mast.'
                  : 'Complete your expedition to Redshift Observatory first to bring back wideband calibration specs.'}
            </p>
          </div>
          <button
            type="button"
            className={canUpgrade ? 'btn btn-primary' : 'btn btn-secondary'}
            disabled={!canUpgrade}
            onClick={handleInstall}
            data-testid="install-upgrade-btn"
          >
            {state.upgradeInstalled ? '✓ Upgrade Installed' : 'Install Receiver Upgrade'}
          </button>
        </div>
      </div>

      <div className="instrument-box">
        <h3 style={{ fontSize: '1rem', color: 'var(--color-stardust-light)', marginBottom: '0.4rem' }}>
          Ranch Antenna Pennant Color
        </h3>
        <p style={{ margin: '0 0 0.7rem', fontSize: '0.84rem', color: 'var(--text-muted-on-dark)' }}>
          Pick a weathered canvas pennant to fly atop your Standing Wave radio mast.
        </p>
        <div className="step-controls-row">
          {PENNANT_OPTIONS.map((opt) => {
            const active = state.pennant === opt.color;
            return (
              <button
                key={opt.color}
                type="button"
                className={active ? 'btn btn-solar btn-sm' : 'btn btn-secondary btn-sm'}
                onClick={() => {
                  onSetPennant(opt.color);
                  setFeedback(`Hoisted the ${opt.label} pennant on Standing Wave mast.`);
                }}
                aria-pressed={active}
                data-testid={`pennant-${opt.color}`}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    background: opt.swatch,
                    border: '1px solid #192A32',
                  }}
                />
                {opt.label} {active ? '✓' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div className="feedback-note success" role="status">
          {feedback}
        </div>
      )}
    </ModalFrame>
  );
};
