import React from 'react';
import { INTERACTION_ACTION_LABEL, INTERACTION_ICON_PATHS, type InteractionAction } from '../world/index.ts';

/**
 * GUG-051: an interaction icon. By default it is a labelled image ("Inspect"); pass `decorative`
 * where the same word is already written beside it.
 */
export const InteractionIcon: React.FC<{ action: InteractionAction; size?: number; decorative?: boolean }> = ({
  action,
  size = 20,
  decorative = false,
}) => (
  <svg
    className="interaction-icon"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    focusable="false"
    data-action={action}
    data-testid={`interaction-icon-${action}`}
    {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': INTERACTION_ACTION_LABEL[action] })}
  >
    {INTERACTION_ICON_PATHS[action].map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);
