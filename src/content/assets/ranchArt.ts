import type { AssetDefinition } from './assetRegistry.ts';

/**
 * GUG-037 ranch benchmark: production art from the approved GUG-036 reference set.
 *
 * Textures are produced by `npm run art:ranch` (scripts/prepare-ranch-art.mjs) from
 * docs/design-bible/reference/, at exactly 2× their world display size (S-5). Status stays
 * 'in-engine-review' until the art director signs off the integrated scene, which is also what
 * makes the sprite-standards test enforce their texel density.
 */
const provenance = {
  creatorOrTool: 'Image-generation model, directed by the project art director (GUG-036 art brief)',
  date: '2026-12-17',
  licenseOrUsageRights: 'Commissioned for this project by the repository owner',
  source: 'docs/design-bible/reference (approved R4–R12), prepared by scripts/prepare-ranch-art.mjs',
};

const art = (
  id: string,
  fallbackAssetId: string,
  width: number,
  height: number,
  description: string,
): AssetDefinition => ({
  id: `art.${id}`,
  kind: 'image',
  fallbackAssetId,
  sourceSize: { width, height },
  provenance,
  status: 'in-engine-review',
  description,
});

export const RANCH_ART_ASSETS: readonly AssetDefinition[] = [
  art('yucca-a', 'placeholder.joshua-tree', 130, 162, 'Branching yucca tree, trunk right of centre (R12).'),
  art('yucca-b', 'placeholder.joshua-tree', 156, 180, 'Large branching yucca tree (R12).'),
  art('yucca-c', 'placeholder.joshua-tree', 136, 176, 'Leaning yucca tree (R12).'),
  art('barrel-cactus-gold', 'placeholder.cactus', 80, 78, 'Barrel cactus with gold flowers (R12).'),
  art('barrel-cactus-red', 'placeholder.cactus', 92, 80, 'Barrel cactus with red flowers (R12).'),
  art('sage-shrub-tall', 'placeholder.cactus', 110, 80, 'Tall sagebrush shrub (R12).'),
  art('sage-shrub-low', 'placeholder.cactus', 116, 64, 'Low sagebrush shrub (R12).'),
  // Drawn as a terrain fill; without it the flat path colour stays (that is its fallback).
  art('path-dirt', 'placeholder.blank', 512, 512, 'Seamless red-dirt path texture, 256 world units a repeat (R12).'),
  art('ground-sand', 'placeholder.blank', 512, 512, 'Seamless sandy ground texture, 256 world units a repeat (R12).'),
  art('fence-horizontal', 'placeholder.blank', 202, 48, 'Fence run, west-east: post on the left, rails to the right edge (R11).'),
  art('fence-vertical', 'placeholder.blank', 26, 150, 'Fence run, north-south: post at the bottom, rails to the top edge (R11).'),
  art('fence-post', 'placeholder.blank', 26, 48, 'Lone fence post, cut from the vertical run (R11).'),
  art('fence-corner', 'placeholder.blank', 136, 140, 'Fence corner: rails up and to the right (R11). Mirrored for the other side.'),
  art('outcrop-low', 'placeholder.mesa', 216, 84, 'Low layered sandstone outcrop (R10).'),
  art('outcrop-tall', 'placeholder.mesa', 264, 148, 'Taller stepped sandstone outcrop (R10).'),
  art('mast-basic', 'placeholder.antenna-mast', 180, 332, 'Standing Wave mast before the upgrade (R9).'),
  art('mast-upgraded', 'placeholder.antenna-mast', 180, 332, 'Standing Wave mast with the upgrade dish; registered to the basic mast (R9).'),
  // The fallback mast already paints the pennant from state, so pennant layers fall back to nothing.
  art('pennant-rust', 'placeholder.blank', 180, 332, 'Rust pennant at the masthead, on the mast canvas (R9).'),
  art('pennant-sage', 'placeholder.blank', 180, 332, 'Sage pennant at the masthead, on the mast canvas (R9).'),
  art('pennant-gold', 'placeholder.blank', 180, 332, 'Gold pennant at the masthead, on the mast canvas (R9).'),
  art('greenhouse', 'placeholder.greenhouse', 352, 244, 'Sun-Dome greenhouse: geodesic glass dome on a sandstone wall, door front right (R8).'),
  art('workshop', 'placeholder.structure', 460, 220, 'Workshop: corrugated shed with a lean-to workbench on the east side (R7).'),
  art('ranch-cabin', 'placeholder.cabin', 640, 424, 'Ranch cabin with porch, radio console and supply locker (R4).'),
  art('wayfarer-ship', 'placeholder.wayfarer-ship', 656, 452, 'Wayfarer, landed, ramp down (R5).'),
  art('landing-pad', 'placeholder.landing-pad', 620, 260, 'Landing pad ground decal (R5).'),
  art('ironwood-trunk', 'placeholder.joshua-tree', 384, 348, 'Ironwood trunk layer; shares its canvas and origin with the canopy (R6).'),
  art('ironwood-canopy', 'placeholder.joshua-tree', 384, 348, 'Ironwood canopy layer; fades when an actor is behind it (R6).'),
  art('lamp-post', 'placeholder.structure', 40, 128, 'Frontier lantern post (R6).'),
  art('solar-panel', 'placeholder.solar-array', 128, 84, 'Solar panel on an angled stand (R6).'),
  art('water-barrel', 'placeholder.crate-block', 48, 68, 'Water barrel with tap (R6).'),
];
