import React from 'react';
import { ITEM_BY_ID } from '../content/index.ts';
import { ITEM_ICON_DISPLAY_PX, ITEM_ICON_LARGE_DISPLAY_PX } from '../content/assets/itemIcons.ts';
import { ITEM_ICON_LARGE_URLS, ITEM_ICON_URLS } from './itemIconUrls.ts';

/** An item's icon on a recessed tile. Renders nothing for an unknown item or a missing icon. */
export const ItemIcon: React.FC<{
  itemId: string;
  /** The detail-card size, from the `-large` file. */
  large?: boolean;
  /** No tile behind it (the satchel's pockets draw their own). */
  bare?: boolean;
  /** Decorative where the same item is named right beside it as a control's label. */
  decorative?: boolean;
}> = ({ itemId, large = false, bare = false, decorative = false }) => {
  const item = ITEM_BY_ID[itemId];
  const url = item ? (large ? ITEM_ICON_LARGE_URLS : ITEM_ICON_URLS)[item.icon] : undefined;
  if (!item || !url) return null;
  const size = large ? ITEM_ICON_LARGE_DISPLAY_PX : ITEM_ICON_DISPLAY_PX;
  const img = (
    <img
      src={url}
      alt={decorative ? '' : item.iconAlt}
      width={size}
      height={size}
      decoding="async"
      className="item-icon"
      data-testid={`item-icon-${itemId}${large ? '-large' : ''}`}
    />
  );
  if (bare) return img;
  return (
    <span className="item-icon-tile" style={{ width: size + 12, height: size + 12 }}>
      {img}
    </span>
  );
};
