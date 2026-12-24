import type { AssetProvenance } from './assetRegistry.ts';

/**
 * GUG-049: the inventory icon library. One icon per item, referred to by stable ID from
 * `ItemDefinition.icon`. Icons are UI images, not world textures, so they live here rather than in
 * the world asset registry; they follow the same contract: 2× density, kebab-case IDs, provenance
 * and review status. Every icon sits beside the item's name, so a missing icon loses nothing.
 */
export const ITEM_ICON_DISPLAY_PX = 64;
export const ITEM_ICON_SOURCE_PX = ITEM_ICON_DISPLAY_PX * 2;
/** GUG-061: the satchel's detail card shows each icon larger, from its own 2× file (`<id>-large`). */
export const ITEM_ICON_LARGE_DISPLAY_PX = 128;
export const ITEM_ICON_LARGE_SOURCE_PX = ITEM_ICON_LARGE_DISPLAY_PX * 2;

export interface ItemIconDefinition {
  id: string;
  itemId: string;
  sourceSize: { width: number; height: number };
  displaySize: { width: number; height: number };
  /** The `<id>-large` file, for the detail card. */
  largeSourceSize: { width: number; height: number };
  provenance: AssetProvenance;
  status: 'draft' | 'technical-review' | 'art-review' | 'in-engine-review' | 'approved' | 'superseded';
  /** The original file the icon was prepared from. */
  original: string;
}

const provenance: AssetProvenance = {
  creatorOrTool: 'Owner-generated Cosmic Frontier Modernism artwork (GUG-049 inventory icons)',
  date: '2026-12-23',
  licenseOrUsageRights: 'Created for this project by the repository owner',
  source: 'docs/design-bible/reference/items/, prepared at 2x texel density by scripts/prepare-item-icons.mjs',
};

const icon = (itemId: string): ItemIconDefinition => ({
  id: `item-${itemId}`,
  itemId,
  sourceSize: { width: ITEM_ICON_SOURCE_PX, height: ITEM_ICON_SOURCE_PX },
  displaySize: { width: ITEM_ICON_DISPLAY_PX, height: ITEM_ICON_DISPLAY_PX },
  largeSourceSize: { width: ITEM_ICON_LARGE_SOURCE_PX, height: ITEM_ICON_LARGE_SOURCE_PX },
  provenance,
  status: 'in-engine-review',
  original: `docs/design-bible/reference/items/item-${itemId}.png`,
});

export const ITEM_ICONS: readonly ItemIconDefinition[] = [
  icon('repair-kit'),
  icon('spare-fuse'),
  icon('replacement-cable'),
  icon('recording'),
  icon('receiver-upgrade'),
];
