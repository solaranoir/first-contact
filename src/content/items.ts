import type { ItemDefinition } from './schemas.ts';

export const ITEMS: readonly ItemDefinition[] = [
  {
    id: 'repair-kit',
    name: 'Frontier Repair Kit',
    shortLabel: 'Repair Kit',
    category: 'tool',
    nonconsumable: true,
    description:
      'Canvas roll holding insulated drivers, a brass continuity tester, crimpers, and stubborn frontier optimism. Reusable for any field repair.',
    icon: 'item-repair-kit',
    iconAlt: 'Canvas tool roll holding two screwdrivers, a brass continuity tester and crimpers',
  },
  {
    id: 'spare-fuse',
    name: '30A Meridian Cartridge Fuse',
    shortLabel: 'Spare Fuse',
    category: 'component',
    nonconsumable: false,
    description:
      'Heavy ceramic cartridge fuse rated for legacy Meridian observatory power buses. Consumed when seated into a blown junction.',
    icon: 'item-spare-fuse',
    iconAlt: 'Cream ceramic cartridge fuse with brass end caps and a rust band',
  },
  {
    id: 'replacement-cable',
    name: 'Shielded Feeder Cable',
    shortLabel: 'Feeder Cable',
    category: 'component',
    nonconsumable: false,
    description:
      'Copper-braided high-voltage jumper salvaged from an old observatory crate. Bridges a severed power bus line.',
    icon: 'item-replacement-cable',
    iconAlt: 'Coil of teal-sheathed cable with copper braid and brass ring terminals',
  },
  {
    id: 'recording',
    name: 'Redshift Magnetic Tape Reel',
    shortLabel: 'Tape Recording',
    category: 'quest',
    nonconsumable: true,
    description:
      'Three-fragment archival recording captured on Channel B from Redshift Observatory’s last active night, forty-three years ago.',
    icon: 'item-recording',
    iconAlt: 'Teal open-reel tape spool with a blank paper tag tied to the hub',
  },
  {
    id: 'receiver-upgrade',
    name: 'Wideband Meridian Pre-Amp',
    shortLabel: 'Receiver Upgrade',
    category: 'reward',
    nonconsumable: true,
    description:
      'Calibrated wideband antenna module installed at Standing Wave Ranch. Opens clean reception across the outer frontier bands.',
    icon: 'item-receiver-upgrade',
    iconAlt: 'Brass-cornered pre-amp box with three dials, an amber lamp and a telescoping antenna',
  },
] as const;

export const ITEM_BY_ID: Record<string, ItemDefinition> = Object.fromEntries(
  ITEMS.map((item) => [item.id, item]),
);
