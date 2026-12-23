import repairKit from '../assets/art/items/item-repair-kit.png?url';
import spareFuse from '../assets/art/items/item-spare-fuse.png?url';
import replacementCable from '../assets/art/items/item-replacement-cable.png?url';
import recording from '../assets/art/items/item-recording.png?url';
import receiverUpgrade from '../assets/art/items/item-receiver-upgrade.png?url';

/** GUG-049: icon ID → bundled file. */
export const ITEM_ICON_URLS: Readonly<Record<string, string>> = {
  'item-repair-kit': repairKit,
  'item-spare-fuse': spareFuse,
  'item-replacement-cable': replacementCable,
  'item-recording': recording,
  'item-receiver-upgrade': receiverUpgrade,
};
