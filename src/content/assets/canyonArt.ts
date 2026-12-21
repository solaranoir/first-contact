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

  // ── Redshift Badlands V2 (B8.01–B8.14) Geology, Terrain, Clearing & Occlusion Pack ──
  art('canyon-v2-ground', 'placeholder.blank', 512, 512, 'Muted dusty terracotta seamless Badlands ground tile (B8.01).'),
  art('canyon-v2-trail', 'placeholder.blank', 512, 512, 'Pale compacted weathered sandstone seamless trail tile (B8.02).'),
  art('canyon-v2-sandstone', 'placeholder.blank', 512, 512, 'Exposed stratified sandstone seamless terrain tile (B8.03).'),

  art('canyon-v2-sediment-a', 'placeholder.blank', 288, 192, 'Irregular rust-clay sediment transition decal A (B8.04).'),
  art('canyon-v2-sediment-b', 'placeholder.blank', 288, 192, 'Irregular pale sand drift transition decal B (B8.04).'),
  art('canyon-v2-sediment-c', 'placeholder.blank', 288, 192, 'Irregular fractured sandstone shelf sediment decal C (B8.04).'),
  art('canyon-v2-sediment-d', 'placeholder.blank', 288, 192, 'Irregular windswept ochre sediment transition decal D (B8.04).'),

  art('canyon-v2-talus-a', 'placeholder.blank', 360, 128, 'Mesa-base scree and talus transition decal A (B8.05).'),
  art('canyon-v2-talus-b', 'placeholder.blank', 360, 128, 'Mesa-base scree and talus transition decal B (B8.05).'),
  art('canyon-v2-talus-c', 'placeholder.blank', 440, 144, 'Broad mesa-base boulder talus transition decal C (B8.05).'),

  art('canyon-v2-cliff-ext-a', 'placeholder.mesa', 480, 216, 'Continuous layered sandstone cliff extension module A (B8.06).'),
  art('canyon-v2-cliff-ext-b', 'placeholder.mesa', 480, 216, 'Continuous layered sandstone cliff extension module B (B8.06).'),
  art('canyon-v2-cliff-ext-c', 'placeholder.mesa', 480, 216, 'Continuous stepped sandstone cliff extension module C (B8.06).'),
  art('canyon-v2-cliff-ext-d', 'placeholder.mesa', 480, 216, 'Continuous eroded sandstone cliff extension module D (B8.06).'),

  art('canyon-v2-cliff-end-a', 'placeholder.mesa', 264, 232, 'Stepped cliff termination & corner formation A (B8.07).'),
  art('canyon-v2-cliff-end-b', 'placeholder.mesa', 264, 224, 'Rising ridge cliff termination & corner formation B (B8.07).'),
  art('canyon-v2-cliff-end-c', 'placeholder.mesa', 264, 224, 'Broad buttress cliff termination & corner formation C (B8.07).'),
  art('canyon-v2-cliff-end-d', 'placeholder.mesa', 240, 232, 'Sloping ridge cliff termination & corner formation D (B8.07).'),

  art('canyon-v2-shelf-a', 'placeholder.stone-block', 304, 120, 'Low-profile flat sandstone shelf outcrop A (B8.08).'),
  art('canyon-v2-shelf-b', 'placeholder.stone-block', 256, 120, 'Low-profile stepped sandstone shelf outcrop B (B8.08).'),
  art('canyon-v2-shelf-c', 'placeholder.stone-block', 256, 104, 'Low-profile eroded sandstone shelf outcrop C (B8.08).'),

  art('canyon-v2-wash-a', 'placeholder.blank', 320, 144, 'Flat eroded dry wash ground channel decal A (B8.09).'),
  art('canyon-v2-wash-b', 'placeholder.blank', 320, 144, 'Flat winding dry wash ground channel decal B (B8.09).'),
  art('canyon-v2-wash-c', 'placeholder.blank', 352, 168, 'Flat braided dry wash ground channel decal C (B8.09).'),

  art('canyon-v2-landing-clearing', 'placeholder.blank', 600, 280, 'Informal disturbed-sediment Wayfarer expedition landing clearing (B8.10).'),
  art('canyon-v2-leg-marks', 'placeholder.blank', 448, 192, 'Circular Wayfarer thruster and landing-leg impression overlay (B8.11).'),

  art('canyon-v2-pass-west', 'placeholder.mesa', 336, 272, 'Observatory Pass western canyon wall extension (B8.12).'),
  art('canyon-v2-pass-east', 'placeholder.mesa', 336, 272, 'Observatory Pass eastern canyon wall extension (B8.12).'),

  art('canyon-v2-occluder-a', 'placeholder.mesa', 288, 216, 'Foreground overhanging sandstone rock occlusion piece A (B8.13).'),
  art('canyon-v2-occluder-b', 'placeholder.mesa', 272, 192, 'Foreground terraced sandstone rock occlusion piece B (B8.13).'),
  art('canyon-v2-occluder-c', 'placeholder.mesa', 288, 216, 'Foreground arched sandstone rock occlusion piece C (B8.13).'),

  art('canyon-v2-flora-a', 'placeholder.blank', 96, 88, 'Small sparse desert bunchgrass tuft (B8.14).'),
  art('canyon-v2-flora-b', 'placeholder.blank', 92, 88, 'Small sparse desert sagebrush clump (B8.14).'),
  art('canyon-v2-flora-c', 'placeholder.blank', 88, 104, 'Small sparse flowering desert agave tuft (B8.14).'),

  art('canyon-wayfarer-ship', 'placeholder.wayfarer-ship', 512, 352, 'Expedition-scaled Wayfarer spacecraft for Redshift Badlands clearing.'),

  // ── Redshift Badlands V3 (B9.01–B9.05 + native high-res washes, soft clearing & 15%-larger survey anchors) ──
  art('canyon-v3-ground', 'placeholder.blank', 512, 512, 'Low-contrast dusty terracotta seamless Badlands ground tile (B9.01).'),
  art('canyon-v3-trail', 'placeholder.blank', 512, 512, 'Smooth pale compacted sandy sandstone seamless trail tile (B9.02).'),
  art('canyon-v3-sediment-broad', 'placeholder.blank', 480, 200, 'Broad soft-edged dusty terracotta sediment blending decal (B9.03).'),
  art('canyon-v3-sediment-drift', 'placeholder.blank', 400, 200, 'Elongated soft-edged pale sediment drift blending decal (B9.03).'),
  art('canyon-v3-sediment-rocky', 'placeholder.blank', 440, 208, 'Rocky-shoulder soft-edged sediment blending decal (B9.03).'),
  art('canyon-v3-clearing', 'placeholder.blank', 560, 240, 'Non-circular soft-edged disturbed sediment landing clearing for the Wayfarer.'),
  art('canyon-v3-trans-slope', 'placeholder.blank', 288, 176, 'Blended sandy slope terrain transition decal with scattered flat stones.'),
  art('canyon-v3-trans-channel', 'placeholder.blank', 288, 184, 'Soft curving sandy channel transition decal.'),
  art('canyon-v3-trans-ledge', 'placeholder.stone-block', 304, 208, 'Low eroded sandstone ledge blended seamlessly into canyon sediment.'),
  art('canyon-v3-trans-sweep', 'placeholder.blank', 304, 184, 'Wide compacted sandstone sediment bend transition decal.'),
  art('canyon-v3-escarpment-north', 'placeholder.mesa', 1120, 272, 'Large irregular undulating canyon boundary escarpment (B9.04).'),
  art('canyon-v3-escarpment-ridge', 'placeholder.mesa', 1120, 352, 'Massive stepped sandstone escarpment with climbing ridge slope (B9.04).'),
  art('canyon-v3-cliff-junction', 'placeholder.mesa', 640, 408, 'High-resolution sandstone cliff junction and canyon passage wall (B9.05).'),
  art('canyon-v3-wash-long', 'placeholder.blank', 400, 264, 'Deeply carved winding dry wash sandstone erosion channel A.'),
  art('canyon-v3-wash-fork', 'placeholder.blank', 360, 264, 'Carved bifurcating dry wash sandstone erosion channel B.'),
  art('canyon-v3-wash-bend', 'placeholder.blank', 420, 160, 'Carved curving lower dry wash sandstone erosion channel C.'),
  art('canyon-v3-station-north', 'placeholder.structure', 240, 220, 'Enlarged native-crisp North Spire directional antenna & arch survey station.'),
  art('canyon-v3-station-ridge', 'placeholder.structure', 240, 220, 'Enlarged native-crisp Ironwood Ridge open-bearing oscilloscope survey station.'),
  art('canyon-v3-station-basin', 'placeholder.structure', 240, 220, 'Enlarged native-crisp Dry Wash Basin solar telemetry survey station.'),

  // ── Redshift Badlands V4 (B9.05 variant, B9.06 Observatory Pass walls, B9.07 foreground frames, B9.08 survey rigs) ──
  art('canyon-v4-rig-yagi', 'placeholder.structure', 232, 256, 'High-contrast weathered orbital-blue & brass Yagi directional survey rig (B9.08).'),
  art('canyon-v4-rig-loop', 'placeholder.structure', 232, 248, 'High-contrast crossed copper-loop open-bearing direction-finding survey rig (B9.08).'),
  art('canyon-v4-rig-solar', 'placeholder.structure', 232, 256, 'High-contrast rugged solar-powered canyon conduit survey antenna rig (B9.08).'),
  art('canyon-v4-pass-left', 'placeholder.mesa', 720, 360, 'Purpose-built Observatory Pass western opposing canyon cliff wall (B9.06).'),
  art('canyon-v4-pass-right', 'placeholder.mesa', 720, 360, 'Purpose-built Observatory Pass eastern opposing canyon cliff wall (B9.06).'),
  art('canyon-v4-fg-left', 'placeholder.mesa', 880, 440, 'Large southwestern overhanging foreground canyon basin frame (B9.07).'),
  art('canyon-v4-fg-right', 'placeholder.mesa', 880, 440, 'Large southeastern overhanging foreground canyon basin frame (B9.07).'),
  art('canyon-v4-cliff-junction-b', 'placeholder.mesa', 640, 408, 'Stepped red sandstone cliff junction ridge formation variant (B9.05).'),
];
