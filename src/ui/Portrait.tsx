import React from 'react';
import type { Appearance } from '../domain/index.ts';
import {
  COWGIRL_BADGE_ANCHOR,
  EXPRESSION_DESCRIPTION,
  PORTRAIT_DISPLAY_PX,
  PORTRAIT_LARGE_DISPLAY_PX,
  portraitId,
  type CowgirlExpression,
  type ScoutExpression,
} from '../content/assets/portraits.ts';
import { PORTRAIT_LARGE_URLS, PORTRAIT_URLS } from './portraitUrls.ts';
import { HatBadgeIcon } from './RangerCard.tsx';

/** The pinned badge is a little wider than the painted star, so the star doesn't show around it. */
const BADGE_COVER = 1.7;

type PortraitProps = {
  /** The character's current name, for the alt text. */
  name: string;
  /** 128 px from the `-large` file; otherwise 64 px. */
  large?: boolean;
  /** Decorative where the same name is shown right beside it (the usual case). */
  decorative?: boolean;
} & (
  | { character: 'cowgirl'; expression: CowgirlExpression; appearance: Appearance }
  | { character: 'scout'; expression: ScoutExpression }
);

/**
 * GUG-050: a character portrait. The cowgirl's shows the player's jacket set and hat badge: the
 * portraits are drawn with the star, so a crescent or sun badge is pinned over it. Renders
 * nothing if the file is missing.
 */
export const Portrait: React.FC<PortraitProps> = (props) => {
  const { name, large = false, decorative = true, character, expression } = props;
  const appearance = props.character === 'cowgirl' ? props.appearance : null;
  const id = portraitId(character, expression, appearance?.outfit);
  const url = (large ? PORTRAIT_LARGE_URLS : PORTRAIT_URLS)[id];
  if (!url) return null;
  const size = large ? PORTRAIT_LARGE_DISPLAY_PX : PORTRAIT_DISPLAY_PX;
  const anchor = props.character === 'cowgirl' ? COWGIRL_BADGE_ANCHOR[props.expression] : null;
  const pinned = appearance && anchor && appearance.hatBadge !== 'star' ? appearance.hatBadge : null;
  // Sized as a share of the portrait, so it scales wherever the portrait is shown smaller.
  const badgeShare = anchor ? `${anchor.size * BADGE_COVER * 100}%` : '0';
  const badgePx = anchor ? Math.round(anchor.size * size * BADGE_COVER) : 0;

  return (
    <span
      className="portrait"
      style={{ '--portrait-size': `${size}px` } as React.CSSProperties}
      data-testid={`portrait-${character}`}
    >
      <img
        src={url}
        alt={decorative ? '' : `${name}, ${EXPRESSION_DESCRIPTION[expression]}`}
        width={size}
        height={size}
        decoding="async"
        data-testid={`portrait-${character}-${expression}`}
        data-portrait-id={id}
      />
      {pinned && anchor && (
        <span
          className="portrait-badge"
          style={{ left: `${anchor.x * 100}%`, top: `${anchor.y * 100}%`, width: badgeShare, height: badgeShare }}
          data-testid={`portrait-badge-${pinned}`}
        >
          <HatBadgeIcon badge={pinned} size={badgePx} />
        </span>
      )}
    </span>
  );
};
