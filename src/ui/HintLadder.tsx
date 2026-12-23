import React, { useState } from 'react';

interface HintLadderProps {
  title: string;
  /** Tiers from nudge to answer. Each is revealed only when the player asks. */
  tiers: readonly React.ReactNode[];
  testId: string;
  /** Labels the last request "Show the Answer", so the player knows what it gives away. */
  finalIsAnswer?: boolean;
  /** Shown with the final tier: an action that does the step for the player (accessible fallback). */
  fallback?: React.ReactNode;
}

/**
 * GUG-018: player-requested, escalating hints. Nothing shows until the player asks; each request
 * reveals one more tier, and earlier tiers stay visible. New tiers are announced politely to
 * screen readers. Keyboard-only: every control is a native button.
 */
export const HintLadder: React.FC<HintLadderProps> = ({ title, tiers, testId, finalIsAnswer = false, fallback }) => {
  const [revealed, setRevealed] = useState(0);
  const [open, setOpen] = useState(true);
  const total = tiers.length;
  if (total === 0) return null;
  const isLastNext = revealed === total - 1;
  const nextLabel =
    revealed === 0
      ? 'Need a Hint?'
      : isLastNext && finalIsAnswer
        ? 'Show the Answer'
        : `Next Hint (${revealed + 1} of ${total})`;

  return (
    <div className="hint-ladder" data-testid={testId}>
      {revealed > 0 && open && (
        <div className="feedback-note hint" role="status" aria-live="polite">
          <strong>{title}</strong>
          <ol className="hint-ladder-tiers">
            {tiers.slice(0, revealed).map((tier, i) => (
              <li key={i} data-testid={`${testId}-tier-${i + 1}`}>
                {tier}
              </li>
            ))}
          </ol>
          {revealed === total && fallback}
        </div>
      )}
      <div className="step-controls-row">
        {revealed < total && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid={`${testId}-next`}
            onClick={() => {
              setRevealed((n) => Math.min(total, n + 1));
              setOpen(true);
            }}
          >
            {nextLabel}
          </button>
        )}
        {revealed > 0 && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-expanded={open}
            data-testid={`${testId}-toggle`}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? 'Hide Hints' : `Show Hints (${revealed} of ${total})`}
          </button>
        )}
      </div>
    </div>
  );
};
