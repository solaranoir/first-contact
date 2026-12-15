import React, { useState } from 'react';
import { evaluatePowerCircuit, type GameState } from '../../domain/index.ts';
import { ModalFrame } from '../ModalFrame.tsx';

interface PowerPanelProps {
  state: GameState;
  onInstallFuse: () => { ok: boolean; reason?: string };
  onInstallCable: () => { ok: boolean; reason?: string };
  onSetSwitch: (closed: boolean) => { ok: boolean; reason?: string };
  onClose: () => void;
}

export const PowerPanel: React.FC<PowerPanelProps> = ({
  state,
  onInstallFuse,
  onInstallCable,
  onSetSwitch,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [showHint, setShowHint] = useState(false);

  const evalPower = evaluatePowerCircuit(state.power);
  const hasFuse = (state.inventory['spare-fuse'] ?? 0) >= 1;
  const hasCable = (state.inventory['replacement-cable'] ?? 0) >= 1;
  const hasKit = (state.inventory['repair-kit'] ?? 0) >= 1;

  const runAction = (fn: () => { ok: boolean; reason?: string }, okText: string) => {
    const res = fn();
    if (res.ok) {
      setFeedback({ kind: 'success', text: okText });
    } else {
      setFeedback({ kind: 'error', text: res.reason ?? 'Action blocked.' });
    }
  };

  return (
    <ModalFrame
      title="Observatory Main Power Junction"
      subtitle={`Circuit Schematic · ${evalPower.statusLabel}`}
      onClose={onClose}
      testId="power-panel"
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowHint((h) => !h)}
          >
            {showHint ? 'Hide Hint' : 'Show Hint'}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setFeedback(null);
              if (!evalPower.powered && state.power.switchClosed) {
                onSetSwitch(false);
              }
            }}
          >
            Reset Diagnostics
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close Panel
          </button>
        </>
      }
    >
      <p style={{ margin: 0, fontSize: '0.92rem' }}>{evalPower.summary}</p>

      {/* Battery -> Fuse -> Switch -> Observatory Bus Schematic */}
      <div className="circuit-chain" role="list" aria-label="Power circuit components">
        <div className="circuit-node healthy" role="listitem">
          <span className="readout-label">1. Battery Bank</span>
          <strong>24V Solar Cells</strong>
          <span className="status-chip ok">✓ NOMINAL</span>
          <span style={{ fontSize: '0.78rem', color: 'var(--color-stardust)' }}>
            Steady reserve charge holding at 24.4V.
          </span>
        </div>

        <div
          className={`circuit-node ${evalPower.fuseInstalled ? 'healthy' : 'faulted'}`}
          role="listitem"
        >
          <span className="readout-label">2. Main Fuse</span>
          <strong>30A Cartridge</strong>
          <span className={`status-chip ${evalPower.fuseInstalled ? 'ok' : 'fault'}`}>
            {evalPower.fuseInstalled ? '✓ INSTALLED' : '✕ BLOWN'}
          </span>
          <button
            type="button"
            className={evalPower.fuseInstalled ? 'btn btn-secondary btn-sm' : 'btn btn-solar btn-sm'}
            onClick={() =>
              runAction(onInstallFuse, 'Seated fresh 30A cartridge fuse into the main holder.')
            }
            data-testid="install-fuse-btn"
          >
            {evalPower.fuseInstalled ? 'Fuse Seated' : hasFuse ? 'Replace Fuse' : 'Need Spare Fuse'}
          </button>
        </div>

        <div
          className={`circuit-node ${evalPower.cableInstalled ? 'healthy' : 'faulted'}`}
          role="listitem"
        >
          <span className="readout-label">3. Feeder Cable</span>
          <strong>Bus Jumper</strong>
          <span className={`status-chip ${evalPower.cableInstalled ? 'ok' : 'fault'}`}>
            {evalPower.cableInstalled ? '✓ SPLICED' : '✕ SEVERED'}
          </span>
          <button
            type="button"
            className={evalPower.cableInstalled ? 'btn btn-secondary btn-sm' : 'btn btn-solar btn-sm'}
            onClick={() =>
              runAction(onInstallCable, 'Spliced shielded replacement feeder cable onto the bus.')
            }
            data-testid="install-cable-btn"
          >
            {evalPower.cableInstalled
              ? 'Cable Spliced'
              : hasCable
                ? 'Install Cable'
                : 'Need Salvage Cable'}
          </button>
        </div>

        <div
          className={`circuit-node ${evalPower.powered ? 'healthy' : 'faulted'}`}
          role="listitem"
        >
          <span className="readout-label">4. Breaker &amp; Bus</span>
          <strong>Observatory Bus</strong>
          <span className={`status-chip ${evalPower.powered ? 'ok' : 'warn'}`}>
            {evalPower.powered ? '✓ ENERGIZED' : evalPower.switchClosed ? 'CLOSED' : '○ OPEN'}
          </span>
          <button
            type="button"
            className={evalPower.powered ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm'}
            onClick={() =>
              runAction(
                () => onSetSwitch(true),
                'Main breaker closed! Observatory console and relay rack are now online.',
              )
            }
            data-testid="close-switch-btn"
          >
            {evalPower.powered ? 'Bus Online' : 'Close Breaker Switch'}
          </button>
        </div>
      </div>

      <div className="instrument-box" style={{ fontSize: '0.84rem' }}>
        <strong>Supplies Checked:</strong> Repair Kit ({hasKit ? 'Ready' : 'Missing'}) · Spare Fuse (
        {evalPower.fuseInstalled ? 'Installed' : hasFuse ? 'In Pack' : 'Missing'}) · Replacement
        Cable (
        {evalPower.cableInstalled
          ? 'Installed'
          : hasCable
            ? 'In Pack'
            : 'Check West Storage Bay Salvage Crate'}
        )
      </div>

      {showHint && (
        <div className="feedback-note hint" role="status">
          <strong>Engineering Hint:</strong> First grab the Shielded Feeder Cable from the Salvage
          Crate in the west storage bay if you haven’t already. Replace both the Blown Fuse and
          Severed Cable, then click <strong>Close Breaker Switch</strong>. Invalid attempts never
          waste your supplies.
        </div>
      )}

      {feedback && (
        <div
          className={`feedback-note ${feedback.kind === 'error' ? 'error' : 'success'}`}
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          data-testid="power-feedback"
        >
          {feedback.text}
        </div>
      )}
    </ModalFrame>
  );
};
