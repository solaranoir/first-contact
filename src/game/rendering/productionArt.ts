import fenceCorner from '../../assets/art/ranch/fence-corner.png?url';
import fenceHorizontal from '../../assets/art/ranch/fence-horizontal.png?url';
import fencePost from '../../assets/art/ranch/fence-post.png?url';
import fenceVertical from '../../assets/art/ranch/fence-vertical.png?url';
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
};
