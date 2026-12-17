import fenceCorner from '../../assets/art/ranch/fence-corner.png?url';
import fenceHorizontal from '../../assets/art/ranch/fence-horizontal.png?url';
import fencePost from '../../assets/art/ranch/fence-post.png?url';
import fenceVertical from '../../assets/art/ranch/fence-vertical.png?url';
import yuccaA from '../../assets/art/ranch/yucca-a.png?url';
import yuccaB from '../../assets/art/ranch/yucca-b.png?url';
import yuccaC from '../../assets/art/ranch/yucca-c.png?url';
import barrelCactusGold from '../../assets/art/ranch/barrel-cactus-gold.png?url';
import barrelCactusRed from '../../assets/art/ranch/barrel-cactus-red.png?url';
import sageShrubTall from '../../assets/art/ranch/sage-shrub-tall.png?url';
import sageShrubLow from '../../assets/art/ranch/sage-shrub-low.png?url';
import pathDirt from '../../assets/art/ranch/path-dirt.png?url';
import groundSand from '../../assets/art/ranch/ground-sand.png?url';
import greenhouse from '../../assets/art/ranch/greenhouse.png?url';
import ironwoodCanopy from '../../assets/art/ranch/ironwood-canopy.png?url';
import ironwoodTrunk from '../../assets/art/ranch/ironwood-trunk.png?url';
import lampPost from '../../assets/art/ranch/lamp-post.png?url';
import mastBasic from '../../assets/art/ranch/mast-basic.png?url';
import mastUpgraded from '../../assets/art/ranch/mast-upgraded.png?url';
import outcropLow from '../../assets/art/ranch/outcrop-low.png?url';
import outcropTall from '../../assets/art/ranch/outcrop-tall.png?url';
import pennantGold from '../../assets/art/ranch/pennant-gold.png?url';
import pennantRust from '../../assets/art/ranch/pennant-rust.png?url';
import pennantSage from '../../assets/art/ranch/pennant-sage.png?url';
import landingPad from '../../assets/art/ranch/landing-pad.png?url';
import ranchCabin from '../../assets/art/ranch/ranch-cabin.png?url';
import solarPanel from '../../assets/art/ranch/solar-panel.png?url';
import waterBarrel from '../../assets/art/ranch/water-barrel.png?url';
import wayfarerShip from '../../assets/art/ranch/wayfarer-ship.png?url';
import workshop from '../../assets/art/ranch/workshop.png?url';

/**
 * GUG-037: runtime URLs for production image assets, keyed by asset ID (the Phaser texture key).
 * FrontierScene.preload queues them, so they are ready before the first world build.
 */
export const PRODUCTION_IMAGE_URLS: Readonly<Record<string, string>> = {
  'art.ranch-cabin': ranchCabin,
  'art.workshop': workshop,
  'art.greenhouse': greenhouse,
  'art.yucca-a': yuccaA,
  'art.yucca-b': yuccaB,
  'art.yucca-c': yuccaC,
  'art.barrel-cactus-gold': barrelCactusGold,
  'art.barrel-cactus-red': barrelCactusRed,
  'art.sage-shrub-tall': sageShrubTall,
  'art.sage-shrub-low': sageShrubLow,
  'art.path-dirt': pathDirt,
  'art.ground-sand': groundSand,
  'art.fence-horizontal': fenceHorizontal,
  'art.fence-vertical': fenceVertical,
  'art.fence-post': fencePost,
  'art.fence-corner': fenceCorner,
  'art.mast-basic': mastBasic,
  'art.outcrop-low': outcropLow,
  'art.outcrop-tall': outcropTall,
  'art.mast-upgraded': mastUpgraded,
  'art.pennant-rust': pennantRust,
  'art.pennant-sage': pennantSage,
  'art.pennant-gold': pennantGold,
  'art.wayfarer-ship': wayfarerShip,
  'art.landing-pad': landingPad,
  'art.ironwood-trunk': ironwoodTrunk,
  'art.ironwood-canopy': ironwoodCanopy,
  'art.lamp-post': lampPost,
  'art.solar-panel': solarPanel,
  'art.water-barrel': waterBarrel,
  ...characterUrls(),
};

/**
 * GUG-040: character sprites, art.<file name>, e.g. art.cowgirl-sage-left. Globbed because the
 * set is outfits × facings; characterArt.test.ts checks every registered id has a file.
 */
function characterUrls(): Record<string, string> {
  const files = import.meta.glob<string>('../../assets/art/characters/*.png', { query: '?url', import: 'default', eager: true });
  return Object.fromEntries(Object.entries(files).map(([file, url]) => [`art.${file.split('/').pop()!.replace(/\.png$/, '')}`, url]));
}
