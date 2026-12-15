import React, { useState } from 'react';
import {
  CANONICAL_RECORDING_FRAGMENTS,
  isPowerRestored,
  type Decision,
  type GameState,
} from '../../domain/index.ts';
import { ModalFrame } from '../ModalFrame.tsx';

interface ObservatoryConsolePanelProps {
  state: GameState;
  onDecodeRecording: (order: number[]) => { ok: boolean; reason?: string };
  onChooseDecision: (decision: Decision) => { ok: boolean; reason?: string };
  onClose: () => void;
}

const SCRAMBLED_INITIAL: number[] = [2, 3, 1];

export const ObservatoryConsolePanel: React.FC<ObservatoryConsolePanelProps> = ({
  state,
  onDecodeRecording,
  onChooseDecision,
  onClose,
}) => {
  const [order, setOrder] = useState<number[]>(
    state.recordingDecoded ? [1, 2, 3] : [...SCRAMBLED_INITIAL],
  );
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const powered = isPowerRestored(state.power);

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    setOrder((prev) => {
      const next = [...prev];
      const temp = next[index]!;
      next[index] = next[target]!;
      next[target] = temp;
      return next;
    });
    setFeedback(null);
  };

  const handleDecode = () => {
    const res = onDecodeRecording(order);
    if (res.ok) {
      setFeedback({
        kind: 'success',
        text: 'Archival tape decoded cleanly. Review the full transcript and choose Redshift Observatory’s directive below.',
      });
    } else {
      setFeedback({
        kind: 'error',
        text: res.reason ?? 'Fragment sequence is out of order.',
      });
    }
  };

  const handleDecision = (decision: Decision) => {
    const res = onChooseDecision(decision);
    if (res.ok) {
      setFeedback({
        kind: 'success',
        text:
          decision === 'reconnect'
            ? 'Directive logged: Redshift Observatory reconnected to the Meridian Line. Three settlement indicators flickered back online—and a new unknown signal just surfaced. Return to Standing Wave Ranch workshop to upgrade your receiver.'
            : 'Directive logged: Redshift Observatory isolated safely offline. Local recording archived and a quiet research marker placed. Return to Standing Wave Ranch workshop to upgrade your receiver.',
      });
    } else {
      setFeedback({
        kind: 'error',
        text: res.reason ?? 'Could not commit directive.',
      });
    }
  };

  return (
    <ModalFrame
      title="Observatory Telemetry Console"
      subtitle="Redshift Dome · Archive Deck & Meridian Directive"
      onClose={onClose}
      testId="observatory-console-panel"
      footer={
        <>
          {state.relaySolved && !state.recordingDecoded && (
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
                  setOrder([...SCRAMBLED_INITIAL]);
                  setFeedback(null);
                }}
              >
                Reset Order
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleDecode}
                data-testid="decode-confirm-btn"
              >
                Play &amp; Verify Sequence
              </button>
            </>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Step Back
          </button>
        </>
      }
    >
      {!powered ? (
        <div className="feedback-note error" role="alert">
          <strong>Console Dark:</strong> Restore observatory bus power at the southwest Power
          Junction first.
        </div>
      ) : !state.relaySolved ? (
        <div className="feedback-note hint" role="status">
          <strong>Awaiting Clean Signal:</strong> Power is up, but no tape feed is arriving. Visit
          the <strong>Meridian Relay Rack</strong> on the east wall and route through the healthy
          channel.
        </div>
      ) : !state.recordingDecoded ? (
        <>
          <p style={{ margin: 0, fontSize: '0.92rem' }}>
            Three numbered fragments spooled off the 43-year-old magnetic reel out of sequence. Use
            the accessible Up / Down buttons to place them in chronological order, then verify
            playback.
          </p>

          <div className="card-list" role="list" aria-label="Recording fragments">
            {order.map((fragId, index) => {
              const frag = CANONICAL_RECORDING_FRAGMENTS.find((f) => f.id === fragId)!;
              return (
                <div key={frag.id} className="item-card" role="listitem" data-testid={`frag-slot-${index}`}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span className="status-chip warn">
                        #{frag.id} · {frag.code}
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--text-muted-on-dark)' }}>
                        {frag.timestamp} · Slot {index + 1}
                      </span>
                    </div>
                    <p style={{ margin: '0.4rem 0 0', fontSize: '0.96rem', fontStyle: 'italic' }}>
                      “{frag.text}”
                    </p>
                  </div>
                  <div className="step-controls-row">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={index === 0}
                      onClick={() => moveItem(index, -1)}
                      aria-label={`Move fragment ${frag.id} up`}
                      data-testid={`frag-${frag.id}-up`}
                    >
                      ↑ Up
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={index === order.length - 1}
                      onClick={() => moveItem(index, 1)}
                      aria-label={`Move fragment ${frag.id} down`}
                      data-testid={`frag-${frag.id}-down`}
                    >
                      ↓ Down
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {showHint && (
            <div className="feedback-note hint" role="status">
              <strong>Decoding Hint:</strong> Order by the fragment index &amp; timestamps:
              <strong> #1</strong> (“Meridian control...”), then <strong>#2</strong> (“The signal is
              not coming...”), then <strong>#3</strong> (“Something beyond the line is answering.”).
            </div>
          )}
        </>
      ) : (
        <>
          <div className="instrument-box">
            <div className="readout-label" style={{ marginBottom: '0.45rem' }}>
              Decoded Archival Broadcast · 43 Years Ago
            </div>
            {CANONICAL_RECORDING_FRAGMENTS.map((frag) => (
              <p key={frag.id} style={{ margin: '0.35rem 0', fontSize: '0.95rem' }}>
                <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-solar-bright)' }}>
                  [{frag.id}]
                </strong>{' '}
                “{frag.text}”
              </p>
            ))}
          </div>

          {state.decision === null ? (
            <>
              <p style={{ margin: 0, fontSize: '0.92rem' }}>
                Redshift’s transmitter is still capable of joining the Meridian Line—or staying dark
                while you archive the discovery privately. Both paths award full expedition honors;
                choose what kind of frontier network comes next.
              </p>

              <div className="decision-grid">
                <div className="decision-card">
                  <div>
                    <span className="status-chip warn">OPTION A · OPEN RELAY</span>
                    <h3 style={{ marginTop: '0.55rem', fontSize: '1.08rem', color: 'var(--color-stardust-light)' }}>
                      Reconnect Station
                    </h3>
                    <p style={{ fontSize: '0.86rem', color: 'var(--color-stardust)', margin: '0.5rem 0 0' }}>
                      Tie Redshift Observatory back onto the aging Meridian relay backbone. Nearby
                      frontier settlements regain signal coverage, and whatever answered from beyond
                      the line stays audible on open bands.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-solar"
                    onClick={() => handleDecision('reconnect')}
                    data-testid="decision-reconnect-btn"
                  >
                    Reconnect Observatory
                  </button>
                </div>

                <div className="decision-card">
                  <div>
                    <span className="status-chip ok">OPTION B · QUIET ARCHIVE</span>
                    <h3 style={{ marginTop: '0.55rem', fontSize: '1.08rem', color: 'var(--color-stardust-light)' }}>
                      Isolate Station
                    </h3>
                    <p style={{ fontSize: '0.86rem', color: 'var(--color-stardust)', margin: '0.5rem 0 0' }}>
                      Keep Redshift Observatory disconnected from the public network, preserve the
                      local tape archive safely, and log a discreet research marker so the frontier
                      can study the reply cautiously.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleDecision('isolate')}
                    data-testid="decision-isolate-btn"
                  >
                    Isolate Observatory
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="feedback-note success" role="status" data-testid="decision-committed">
              <strong>
                Committed Directive:{' '}
                {state.decision === 'reconnect' ? 'Meridian Line Reconnected' : 'Station Isolated'}
              </strong>
              <p style={{ margin: '0.4rem 0 0' }}>
                {state.decision === 'reconnect'
                  ? 'Three outer settlement indicators are glowing green across the console, accompanied by a calm, unfamiliar harmonic drifting in from beyond the Meridian Line.'
                  : 'Redshift Observatory rests quietly offline. Your local magnetic recording is preserved intact and a private frontier research marker is logged.'}
              </p>
              {!state.upgradeInstalled && (
                <p style={{ margin: '0.45rem 0 0' }}>
                  <strong>Next Step:</strong> Fly back to Standing Wave Ranch via the Wayfarer Map
                  [M] and visit your <strong>Frontier Workshop</strong> to install the Wideband
                  Receiver Upgrade.
                </p>
              )}
            </div>
          )}
        </>
      )}

      {feedback && (
        <div
          className={`feedback-note ${feedback.kind === 'error' ? 'error' : 'success'}`}
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          data-testid="console-feedback"
        >
          {feedback.text}
        </div>
      )}
    </ModalFrame>
  );
};
