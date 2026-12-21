import type { Appearance } from '../domain/index.ts';

/** Display names for the player's look, shared by the title screen and the ranger card (GUG-040). */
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
