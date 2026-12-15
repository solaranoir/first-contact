import ironwoodCanopy from './fixtures/ironwood-canopy.png?url';
import ironwoodShadow from './fixtures/ironwood-shadow.png?url';
import ironwoodTrunk from './fixtures/ironwood-trunk.png?url';
import workshopBasic from './fixtures/workshop-basic.png?url';

/**
 * Dev-only image URLs for the GUG-010 artwork-replacement preview. FrontierScene imports this
 * module only behind `import.meta.env.DEV`, so production builds don't bundle the images.
 */
export const GEOMETRY_KIT_IMAGE_URLS: Readonly<Record<string, string>> = {
  'kit.workshop-basic': workshopBasic,
  'kit.ironwood-shadow': ironwoodShadow,
  'kit.ironwood-trunk': ironwoodTrunk,
  'kit.ironwood-canopy': ironwoodCanopy,
};
