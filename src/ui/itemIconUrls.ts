import repairKit from '../assets/art/items/item-repair-kit.png?url';
import spareFuse from '../assets/art/items/item-spare-fuse.png?url';
import replacementCable from '../assets/art/items/item-replacement-cable.png?url';
import recording from '../assets/art/items/item-recording.png?url';
import receiverUpgrade from '../assets/art/items/item-receiver-upgrade.png?url';
import repairKitLarge from '../assets/art/items/item-repair-kit-large.png?url';
import spareFuseLarge from '../assets/art/items/item-spare-fuse-large.png?url';
import replacementCableLarge from '../assets/art/items/item-replacement-cable-large.png?url';
import recordingLarge from '../assets/art/items/item-recording-large.png?url';
import receiverUpgradeLarge from '../assets/art/items/item-receiver-upgrade-large.png?url';

/** GUG-049: icon ID → bundled file. */
export const ITEM_ICON_URLS: Readonly<Record<string, string>> = {
  'item-repair-kit': repairKit,
  'item-spare-fuse': spareFuse,
  'item-replacement-cable': replacementCable,
  'item-recording': recording,
  'item-receiver-upgrade': receiverUpgrade,
};

/** GUG-061: icon ID → bundled 256 px file, for the 128 px detail card. */
export const ITEM_ICON_LARGE_URLS: Readonly<Record<string, string>> = {
  'item-repair-kit': repairKitLarge,
  'item-spare-fuse': spareFuseLarge,
  'item-replacement-cable': replacementCableLarge,
  'item-recording': recordingLarge,
  'item-receiver-upgrade': receiverUpgradeLarge,
};
