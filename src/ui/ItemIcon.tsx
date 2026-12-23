import React from 'react';
import { ITEM_BY_ID } from '../content/index.ts';
import { ITEM_ICON_DISPLAY_PX } from '../content/assets/itemIcons.ts';
import { ITEM_ICON_URLS } from './itemIconUrls.ts';

/** An item's icon on a recessed tile. Renders nothing for an unknown item or a missing icon. */
export const ItemIcon: React.FC<{ itemId: string; size?: number }> = ({ itemId, size = ITEM_ICON_DISPLAY_PX }) => {
  const item = ITEM_BY_ID[itemId];
  const url = item ? ITEM_ICON_URLS[item.icon] : undefined;
  if (!item || !url) return null;
  return (
    <span className="item-icon-tile" style={{ width: size + 12, height: size + 12 }}>
      <img
        src={url}
        alt={item.iconAlt}
        width={size}
        height={size}
        decoding="async"
        className="item-icon"
        data-testid={`item-icon-${itemId}`}
      />
    </span>
  );
};
