import React, { useState } from 'react';
import {
  RELAY_CHANNELS,
  isPowerRestored,
  type GameState,
  type RelayChannel,
} from '../../domain/index.ts';
import { ModalFrame } from '../ModalFrame.tsx';

interface RelayPanelProps {
  state: GameState;
  onSelectRelay: (channel: RelayChannel) => { ok: boolean; reason?: string };
  onClose: () => void;
}

const CHANNELS: readonly RelayChannel[] = ['A', 'B', 'C'] as const;

export const RelayPanel: React.FC<RelayPanelProps> = ({ state, onSelectRelay, onClose }) => {
  const [inspected, setInspected] = useState<Record<RelayChannel, boolean>>({
    A: state.relaySolved,
    B: state.relaySolved,
    C: state.relaySolved,
  });
  const [selected, setSelected] = useState<RelayChannel>(state.relaySolved ? 'B' : 'A');
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(
    state.relaySolved
      ? {
          kind: 'success',
          text: 'Channel B routed cleanly. Magnetic tape reel loaded onto the central Telemetry Console.',
        }
      : null,
  );

  const powered = isPowerRestored(state.power);

  const handleInspect = (ch: RelayChannel) => {
    setInspected((prev) => ({ ...prev, [ch]: true }));
    setSelected(ch);
  };

  const handleConfirm = () => {
    const res = onSelectRelay(selected);
    if (res.ok) {
      setFeedback({
        kind: 'success',
        text: 'Signal routed through Channel B! Frontier Engineer badge awarded and the three-fragment tape reel is ready at the Telemetry Console.',
      });
    } else {
      setFeedback({
        kind: 'error',
        text: res.reason ?? 'Selected channel could not carry the recording.',
      });
    }
  };

  return (
    <ModalFrame
      title="Meridian Relay Rack"
      subtitle="Three-Channel Telemetry Diagnostics"
      onClose={onClose}
      testId="relay-panel"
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
              setSelected('A');
              setFeedback(null);
            }}
          >
            Reset Selection
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!powered}
            onClick={handleConfirm}
            data-testid="relay-confirm-btn"
          >
            {state.relaySolved ? 'Channel B Active' : `Route Signal via Channel ${selected}`}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      {!powered && (
        <div className="feedback-note error" role="alert">
          <strong>Observatory Bus Offline:</strong> Restore power at the Main Power Junction in the
          southwest bay before running relay diagnostics.
        </div>
      )}

      <div className="card-list">
        {CHANNELS.map((ch) => {
          const info = RELAY_CHANNELS[ch];
          const isInspected = inspected[ch];
          const isChosen = selected === ch;
          return (
            <div
              key={ch}
              className="item-card"
              style={{
                borderColor: isChosen ? 'var(--color-solar)' : undefined,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong>Channel {ch}</strong>
                  {isInspected ? (
                    <span className={`status-chip ${info.healthy ? 'ok' : 'fault'}`}>
                      {info.healthy ? '✓' : '✕'} {info.statusLabel}
                    </span>
                  ) : (
                    <span className="status-chip neutral">UNINSPECTED</span>
                  )}
                  {isChosen && <span className="status-chip warn">SELECTED</span>}
                </div>
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.86rem', color: 'var(--color-stardust)' }}>
                  {isInspected
                    ? info.diagnostic
                    : 'Run continuity & noise inspection to read this channel’s state.'}
                </p>
              </div>
              <div className="step-controls-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!powered}
                  onClick={() => handleInspect(ch)}
                  data-testid={`inspect-channel-${ch}`}
                >
                  Inspect {ch}
                </button>
                <button
                  type="button"
                  className={isChosen ? 'btn btn-solar btn-sm' : 'btn btn-secondary btn-sm'}
                  disabled={!powered}
                  onClick={() => setSelected(ch)}
                  data-testid={`select-channel-${ch}`}
                >
                  Select {ch}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {showHint && (
        <div className="feedback-note hint" role="status">
          <strong>Relay Hint:</strong> Inspect all three channels. Channel A is an open circuit and
          Channel C suffers harmonic noise—select healthy <strong>Channel B</strong> and confirm.
        </div>
      )}

      {feedback && (
        <div
          className={`feedback-note ${feedback.kind === 'error' ? 'error' : 'success'}`}
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          data-testid="relay-feedback"
        >
          {feedback.text}
        </div>
      )}
    </ModalFrame>
  );
};
