import type { AssetDefinition } from './assetRegistry.ts';

/**
 * Redshift Badlands production art (B1–B4 briefs + Badlands terrain, flora, and props).
 *
 * Prepared by `scripts/prepare-canyon-art.py` from `art/` at exact 2× world display size
 * (GUG-035 / GUG-036 sprite standards). Every asset names a procedural fallback so gameplay
 * and collision never depend on image loading (GUG-010 missing-artwork policy).
 */
const provenance = {
  creatorOrTool: 'Commissioned Cosmic Frontier Modernism artwork (feat/redshift_assets B1–B4 briefs & prop sheets)',
  date: '2026-12-17',
  licenseOrUsageRights: 'Commissioned for this project by the repository owner',
  source: 'art/ (feat/redshift_assets), prepared at 2x texel density by scripts/prepare-canyon-art.py',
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
  status: 'approved',
  description,
});

export const CANYON_ART_ASSETS: readonly AssetDefinition[] = [
  // Seamless terrain & canyon cliff tiles (512x512 @2x -> 256 world repeat)
  art('canyon-ground-rust', 'placeholder.blank', 512, 512, 'Seamless Redshift rust sandstone canyon floor tile.'),
  art('canyon-path-ochre', 'placeholder.blank', 512, 512, 'Seamless ochre Badlands trail dirt tile.'),
  art('canyon-cliff-rim', 'placeholder.wall', 512, 512, 'Seamless marbled dark sandstone canyon cliff wall texture.'),

  // Ground variation & Dry Wash Basin decals
  art('canyon-wash-a', 'placeholder.blank', 320, 200, 'Eroded dry desert wash creek-bed terrain decal A.'),
  art('canyon-wash-b', 'placeholder.blank', 320, 200, 'Winding eroded dry desert wash terrain decal B.'),
  art('canyon-patch-terracotta', 'placeholder.blank', 240, 160, 'Feathered terracotta halftone sandstone terrain patch.'),
  art('canyon-patch-soil', 'placeholder.blank', 240, 160, 'Feathered sandy desert soil terrain variation patch.'),

  // B1 Major Geological Formations (all 5 Badlands mesas & spires)
  art('canyon-mesa-west', 'placeholder.mesa', 512, 448, 'West Mesa layered flat-topped sandstone formation (B1).'),
  art('canyon-mesa-red-butte', 'placeholder.mesa', 528, 520, 'Red Butte tall stepped sandstone formation (B1).'),
  art('canyon-mesa-south-rim', 'placeholder.mesa', 608, 420, 'South Rim broad broken canyon escarpment (B1).'),
  art('canyon-mesa-iron-wall', 'placeholder.mesa', 960, 448, 'Iron Wall imposing iron-banded cliff escarpment (B1).'),
  art('canyon-mesa-east-spire', 'placeholder.mesa', 528, 560, 'East Spire dramatic sandstone pinnacle cluster (B1).'),

  // B2 Survey Stations & Paired State Markers/Props
  art('canyon-station-north', 'placeholder.structure', 208, 192, 'North Spire directional antenna & tarp survey station (B2).'),
  art('canyon-station-ridge', 'placeholder.structure', 208, 192, 'Ironwood Ridge field receiver & oscilloscope survey station (B2).'),
  art('canyon-station-basin', 'placeholder.structure', 208, 192, 'Dry Wash Basin environmental sensor & solar survey station (B2).'),
  art('canyon-flag-unsampled', 'placeholder.blank', 60, 104, 'Rust star survey flag indicating unsampled station (B2).'),
  art('canyon-flag-sampled', 'placeholder.blank', 60, 104, 'Gold checkmark survey flag indicating sampled station (B2).'),
  art('canyon-datacase-closed', 'placeholder.crate-block', 64, 56, 'Weathered Meridian field data case, closed (B2).'),
  art('canyon-datacase-open', 'placeholder.crate-block', 76, 64, 'Weathered Meridian field data case, open with tape logs (B2).'),
  art('canyon-trail-beacon', 'placeholder.structure', 52, 88, 'Tripod amber Badlands trail-keeper beacon lantern (B2).'),

  // B3 Buried Conduit Discovery (paired Before / After states)
  art('canyon-conduit-hidden', 'placeholder.stone-block', 288, 160, 'Subtle half-buried Meridian conduit mound before discovery (B3).'),
  art('canyon-conduit-exposed', 'placeholder.stone-block', 288, 160, 'Exposed braided Meridian conduit junction leading toward Observatory Pass (B3).'),

  // B4 Observatory Pass Trailhead (paired Locked / Active states)
  art('canyon-pass-locked', 'placeholder.trailhead-gate', 384, 288, 'Observatory Pass canyon arch with unlit hanging lamp (B4).'),
  art('canyon-pass-active', 'placeholder.trailhead-gate', 384, 288, 'Observatory Pass canyon arch with active warm amber lamp (B4).'),

  // Badlands Landmarks, Field Camps & Infrastructure
  art('canyon-arch', 'placeholder.mesa', 320, 208, 'Natural weathered sandstone arch overlooking the northern canyon.'),
  art('canyon-beacon-tower', 'placeholder.antenna-mast', 144, 240, 'Weathered Meridian solar-powered desert relay beacon tower.'),
  art('canyon-radio-camp', 'placeholder.structure', 272, 176, 'Abandoned field researcher canvas-canopy radio outpost camp.'),
  art('canyon-stargaze-camp', 'placeholder.structure', 272, 176, 'Field researcher telescope overlook camp setup.'),
  art('canyon-sat-relay', 'placeholder.structure', 184, 216, 'Weathered Meridian parabolic ground satellite relay dish.'),
  art('canyon-cairn', 'placeholder.stone-block', 112, 128, 'Trail-keeper stacked stone survey cairn with weathered pennant.'),
  art('canyon-cairn-low', 'placeholder.stone-block', 104, 76, 'Low stacked sandstone wayfinding cairn.'),
  art('canyon-culvert', 'placeholder.stone-block', 168, 96, 'Rusted corrugated drainage culvert embedded in canyon silt.'),
  art('canyon-solar-sensor', 'placeholder.solar-array', 80, 128, 'Compact Badlands solar telemetry sensor post.'),
  art('canyon-wind-vane', 'placeholder.structure', 84, 144, 'Weathered frontier wind vane and anemometer tower.'),

  // Badlands Geology, Driftwood & Sparse Desert Flora
  art('canyon-boulders', 'placeholder.stone-block', 208, 128, 'Layered red sandstone canyon boulder formation.'),
  art('canyon-gravel-mound', 'placeholder.stone-block', 224, 120, 'Weathered red sandstone gravel and talus mound.'),
  art('canyon-rock-cluster', 'placeholder.stone-block', 184, 112, 'Stepped red sandstone canyon rock pile.'),
  art('canyon-rock-single', 'placeholder.stone-block', 88, 64, 'Single weathered Badlands sandstone rock.'),
  art('canyon-driftwood-sage', 'placeholder.blank', 176, 112, 'Sun-bleached desert driftwood tangled in sagebrush.'),
  art('canyon-driftwood-branch', 'placeholder.blank', 160, 96, 'Twisted sun-bleached desert driftwood branch.'),
  art('canyon-driftwood-grass', 'placeholder.blank', 160, 104, 'Twisted desert driftwood resting among dry grasses.'),
  art('canyon-skull', 'placeholder.blank', 96, 64, 'Sun-bleached frontier skull resting in red gravel.'),
  art('canyon-joshua', 'placeholder.joshua-tree', 136, 168, 'Gnarled Badlands Joshua tree.'),
  art('canyon-yucca-bloom', 'placeholder.cactus', 100, 124, 'Flowering Badlands yucca rosette.'),
  art('canyon-ocotillo', 'placeholder.cactus', 116, 88, 'Red-tipped desert ocotillo shrub.'),
  art('canyon-prickly-pear', 'placeholder.cactus', 92, 80, 'Fruiting desert prickly pear cactus.'),
  art('canyon-plant-cluster', 'placeholder.cactus', 192, 128, 'Clustered desert agave, barrel cactus, and sagebrush.'),
  art('canyon-grass-rocks', 'placeholder.blank', 128, 92, 'Dry Badlands grass tuft anchored by sandstone pebbles.'),
  art('canyon-grass-clump', 'placeholder.blank', 112, 88, 'Sparse dry desert grass clump.'),
  art('canyon-grass-wind', 'placeholder.blank', 112, 88, 'Wind-bent dry Badlands grass tuft.'),
];
