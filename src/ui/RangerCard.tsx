import React from 'react';
import type { Appearance } from '../domain/index.ts';

/** Display names, shared with the title screen's choices. */
export const OUTFIT_LABEL: Record<Appearance['outfit'], string> = {
  rust: 'Redshift Rust',
  sage: 'Desert Sage',
  orbit: 'Orbit Slate',
};

export const BADGE_LABEL: Record<Appearance['hatBadge'], string> = {
  star: 'Frontier Star',
  crescent: 'Desert Moon',
  sun: 'Solar Disc',
};

/** The hat badge, large enough to read (on the 46-unit sprite it is about 2 px across). */
export const HatBadgeIcon: React.FC<{ badge: Appearance['hatBadge']; size?: number }> = ({ badge, size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="11" fill="var(--color-midnight-deep)" stroke="var(--color-solar)" strokeWidth="1.5" />
    {badge === 'star' && (
      <path d="M12 4.5l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z" fill="var(--color-solar-bright)" />
    )}
    {badge === 'crescent' && (
      <path d="M14.5 5a7.2 7.2 0 1 0 0 14a5.8 5.8 0 1 1 0-14z" fill="var(--color-solar-bright)" />
    )}
    {badge === 'sun' && (
      <g fill="var(--color-solar-bright)">
        <circle cx="12" cy="12" r="3.8" />
        {Array.from({ length: 8 }, (_, k) => (
          <rect key={k} x="11.2" y="3.6" width="1.6" height="3" rx="0.8" transform={`rotate(${k * 45} 12 12)`} />
        ))}
      </g>
    )}
  </svg>
);

/** GUG-040: the player's chosen look, shown at the top of the Pack. */
export const RangerCard: React.FC<{ playerName: string; appearance: Appearance }> = ({ playerName, appearance }) => (
  <div className="item-card ranger-card" data-testid="ranger-card">
    <HatBadgeIcon badge={appearance.hatBadge} />
    <div>
      <strong>{playerName}</strong>
      <p className="ranger-card-detail">
        Hat badge: {BADGE_LABEL[appearance.hatBadge]} · Jacket: {OUTFIT_LABEL[appearance.outfit]}
      </p>
    </div>
  </div>
);
