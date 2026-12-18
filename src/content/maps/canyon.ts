// GUG-010 / Redshift Badlands V2 Environment Composition:
// Object positions are ground-contact points; all offsets are relative to them.
// All canonical V1 colliders, bounds, spawn, transitions, and interaction anchors are preserved
// intact. V2 replaces the saturated red ground & rectangular arena border with muted dusty
// terracotta, continuous natural canyon rim extensions, an informal Wayfarer clearing,
// distinct survey station identities, flat eroded dry-wash channels, and foreground rock
// occlusion (B8.01–B8.14).
import { LOCATION_GEOMETRY } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput, type WorldObjectInput } from '../../world/index.ts';

const GEO = LOCATION_GEOMETRY.canyon;

/** Shorthand for decorative Redshift Badlands dressing & geological extension props (zero colliders). */
function prop(
  id: string,
  x: number,
  y: number,
  assetId: string,
  width: number,
  height: number,
  opts: {
    flipX?: boolean;
    layer?: 'ground-detail' | 'world-object';
    originY?: number;
    opacity?: number;
    sortOffset?: number;
  } = {},
): WorldObjectInput {
  return {
    id,
    position: { x, y },
    visuals: [
      {
        assetId,
        displaySize: { width, height },
        origin: { x: 0.5, y: opts.originY ?? 0.94 },
        ...(opts.flipX ? { flipX: true } : {}),
        ...(opts.layer ? { layer: opts.layer } : {}),
        ...(opts.opacity !== undefined ? { opacity: opts.opacity } : {}),
        ...(opts.sortOffset !== undefined ? { sortOffset: opts.sortOffset } : {}),
      },
    ],
  };
}

/** Foreground overhanging rock occlusion piece (3-layer geological depth; fades when Juno walks behind). */
function rockOccluder(
  id: string,
  x: number,
  y: number,
  assetId: 'art.canyon-v2-occluder-a' | 'art.canyon-v2-occluder-b' | 'art.canyon-v2-occluder-c',
  width: number,
  height: number,
): WorldObjectInput {
  return {
    id,
    position: { x, y },
    occlusion: [
      {
        id: `${id}-fade`,
        visual: { assetId, displaySize: { width, height }, origin: { x: 0.5, y: 0.94 } },
        region: {
          id: `${id}-region`,
          kind: 'rectangle',
          offset: { x: -Math.round(width * 0.44), y: -Math.round(height * 0.84) },
          width: Math.round(width * 0.88),
          height: Math.round(height * 0.76),
        },
        behavior: 'fade-when-actor-behind',
        minimumOpacity: 0.46,
      },
    ],
  };
}

/** Natural geological perimeter framing & continuous mesa extensions (conceals rectangular colliders). */
const CANYON_GEOLOGY_V2: WorldObjectInput[] = [
  // ── A. NORTH RIM CANYON ESCARPMENT (organic undulating cliffs replacing straight border) ──
  prop('canyon-rim-nw-corner', 46, 106, 'art.canyon-v2-cliff-end-a', 132, 116, { sortOffset: -20 }),
  prop('canyon-rim-n1', 194, 78, 'art.canyon-v2-cliff-ext-a', 240, 108, { sortOffset: -24 }),
  prop('canyon-rim-n1-spur', 278, 116, 'art.canyon-v2-cliff-end-d', 120, 116, { sortOffset: -16 }),
  prop('canyon-rim-n2', 410, 68, 'art.canyon-v2-cliff-ext-c', 240, 108, { sortOffset: -28 }),
  prop('canyon-rim-n3', 598, 92, 'art.canyon-v2-cliff-ext-b', 240, 108, { sortOffset: -24 }),
  prop('canyon-rim-n4', 796, 74, 'art.canyon-v2-cliff-ext-d', 240, 108, { sortOffset: -22 }),
  prop('canyon-rim-n4-spur', 908, 114, 'art.canyon-v2-cliff-end-b', 132, 112, { flipX: true, sortOffset: -18 }),
  prop('canyon-rim-n5', 1028, 76, 'art.canyon-v2-cliff-ext-a', 240, 108, { flipX: true, sortOffset: -26 }),
  prop('canyon-rim-n6', 1204, 96, 'art.canyon-v2-cliff-ext-c', 240, 108, { flipX: true, sortOffset: -20 }),
  prop('canyon-rim-ne-high', 1378, 84, 'art.canyon-v2-cliff-ext-b', 240, 108, { sortOffset: -28 }),
  prop('canyon-rim-ne-corner', 1506, 124, 'art.canyon-v2-cliff-end-c', 132, 112, { sortOffset: -18 }),

  // ── B. WEST BOUNDARY & WEST MESA CONTINUOUS EXTENSION (Review §2 & §3) ──
  // West Mesa connects seamlessly westward into the off-map canyon wall
  prop('canyon-west-mesa-ext-far', 14, 308, 'art.canyon-v2-cliff-ext-a', 240, 108, { sortOffset: -10 }),
  prop('canyon-west-mesa-ext-n', 112, 318, 'art.canyon-v2-cliff-ext-b', 240, 108, { flipX: true, sortOffset: -4 }),
  prop('canyon-west-mesa-ext-s', 82, 366, 'art.canyon-v2-cliff-end-b', 132, 112, { sortOffset: 6 }),
  prop('canyon-west-mesa-shelf', 112, 396, 'art.canyon-v2-shelf-a', 152, 60, { sortOffset: -6 }),
  // Subtle lower eroded shelves along western arrival margin (vast open desert feel)
  prop('canyon-rim-w-mid-n', 12, 472, 'art.canyon-v2-shelf-b', 128, 60, { sortOffset: -12 }),
  prop('canyon-rim-w-mid-s', 28, 712, 'art.canyon-v2-cliff-end-d', 120, 116, { sortOffset: -8 }),
  prop('canyon-rim-sw-wall', 64, 832, 'art.canyon-v2-cliff-end-a', 132, 116, { sortOffset: -4 }),
  prop('canyon-rim-sw-corner', 88, 956, 'art.canyon-v2-cliff-end-c', 132, 112, { sortOffset: 10 }),

  // ── C. SOUTH RIM CONTINUOUS ESCARPMENT & IRON WALL SE BARRIER (Review §2 & §3) ──
  // South Rim merges continuously into the southern & western boundaries (no isolated bottom strip)
  prop('canyon-south-rim-ext-w', 172, 912, 'art.canyon-v2-cliff-ext-d', 240, 108, { sortOffset: 8 }),
  prop('canyon-south-rim-ext-s', 344, 946, 'art.canyon-v2-cliff-ext-c', 240, 108, { sortOffset: 16 }),
  prop('canyon-south-rim-step', 488, 964, 'art.canyon-v2-cliff-end-b', 132, 112, { flipX: true, sortOffset: 14 }),
  // Low rocky dry-wash southern outflow shelves beneath Dry Wash Basin
  prop('canyon-south-wash-rim-w', 612, 998, 'art.canyon-v2-shelf-a', 152, 60, { sortOffset: 12 }),
  prop('canyon-south-wash-rim-e', 754, 994, 'art.canyon-v2-shelf-c', 128, 52, { flipX: true, sortOffset: 12 }),
  // Iron Wall reinforced as massive continuous SE geological barrier extending east & south
  prop('canyon-iron-wall-ext-s1', 936, 946, 'art.canyon-v2-cliff-ext-a', 240, 108, { sortOffset: 18 }),
  prop('canyon-iron-wall-ext-s2', 1152, 954, 'art.canyon-v2-cliff-ext-b', 240, 108, { flipX: true, sortOffset: 18 }),
  prop('canyon-iron-wall-ext-s3', 1358, 952, 'art.canyon-v2-cliff-ext-d', 240, 108, { sortOffset: 18 }),
  prop('canyon-iron-wall-ext-e', 1412, 854, 'art.canyon-v2-cliff-ext-c', 240, 108, { sortOffset: 10 }),
  prop('canyon-rim-se-corner', 1492, 946, 'art.canyon-v2-cliff-end-a', 132, 116, { flipX: true, sortOffset: 22 }),

  // ── D. EAST SPIRE RIDGES & CONTINUOUS EASTERN CANYON WALL (Review §2 & §3) ──
  // Connect East Spire continuously eastward into the eastern canyon escarpment
  prop('canyon-east-spire-ridge-e', 1396, 548, 'art.canyon-v2-cliff-end-d', 120, 116, { flipX: true, sortOffset: -4 }),
  prop('canyon-east-spire-shelf-s', 1324, 626, 'art.canyon-v2-shelf-a', 152, 60, { flipX: true }),
  prop('canyon-east-spire-shelf-n', 1364, 464, 'art.canyon-v2-shelf-c', 128, 52),
  prop('canyon-rim-e1', 1516, 396, 'art.canyon-v2-cliff-ext-d', 240, 108, { flipX: true, sortOffset: -12 }),
  prop('canyon-rim-e2', 1514, 542, 'art.canyon-v2-cliff-end-c', 132, 112),
  prop('canyon-rim-e3', 1496, 738, 'art.canyon-v2-cliff-end-a', 132, 116),
  prop('canyon-rim-e-shelf', 1464, 646, 'art.canyon-v2-shelf-b', 128, 60, { flipX: true }),

  // ── E. OBSERVATORY PASS INTEGRATED CANYON WALLS (B8.12 flanking wings, Review §2) ──
  prop('canyon-pass-wall-west', 1244, 212, 'art.canyon-v2-pass-west', 168, 136, { sortOffset: -24 }),
  prop('canyon-pass-wall-east', 1478, 242, 'art.canyon-v2-pass-east', 168, 136, { sortOffset: 8 }),
  prop('canyon-pass-approach-shelf-n', 1204, 178, 'art.canyon-v2-shelf-b', 128, 60, { sortOffset: -18 }),
  prop('canyon-pass-approach-shelf-s', 1316, 314, 'art.canyon-v2-shelf-c', 128, 52),

  // ── F. MESA-BASE TALUS & SCREE TRANSITION COLLARS (B8.05, Review §1 & §2) ──
  // West Mesa base talus
  prop('canyon-talus-west-1', 214, 386, 'art.canyon-v2-talus-c', 220, 72, { layer: 'ground-detail', originY: 0.72, opacity: 0.92 }),
  prop('canyon-talus-west-2', 352, 376, 'art.canyon-v2-talus-a', 180, 64, { layer: 'ground-detail', originY: 0.72, opacity: 0.88 }),
  // Red Butte broader central talus field (isolated navigational landmark)
  prop('canyon-talus-butte-w', 612, 366, 'art.canyon-v2-talus-b', 180, 64, { layer: 'ground-detail', originY: 0.72, opacity: 0.9 }),
  prop('canyon-talus-butte-s', 736, 390, 'art.canyon-v2-talus-c', 220, 72, { layer: 'ground-detail', originY: 0.72, opacity: 0.92 }),
  prop('canyon-talus-butte-e', 824, 358, 'art.canyon-v2-talus-a', 180, 64, { layer: 'ground-detail', originY: 0.72, opacity: 0.86, flipX: true }),
  prop('canyon-butte-shelf-w', 596, 384, 'art.canyon-v2-shelf-b', 128, 60, { sortOffset: -10 }),
  // South Rim talus
  prop('canyon-talus-south-1', 246, 876, 'art.canyon-v2-talus-c', 220, 72, { layer: 'ground-detail', originY: 0.72, opacity: 0.9 }),
  prop('canyon-talus-south-2', 466, 872, 'art.canyon-v2-talus-b', 180, 64, { layer: 'ground-detail', originY: 0.72, opacity: 0.9 }),
  // Iron Wall talus apron
  prop('canyon-talus-iron-w', 882, 864, 'art.canyon-v2-talus-c', 220, 72, { layer: 'ground-detail', originY: 0.72, opacity: 0.92 }),
  prop('canyon-talus-iron-c', 1094, 868, 'art.canyon-v2-talus-a', 180, 64, { layer: 'ground-detail', originY: 0.72, opacity: 0.9 }),
  prop('canyon-talus-iron-e', 1268, 862, 'art.canyon-v2-talus-b', 180, 64, { layer: 'ground-detail', originY: 0.72, opacity: 0.9, flipX: true }),
  // East Spire talus
  prop('canyon-talus-spire-w', 1144, 574, 'art.canyon-v2-talus-b', 180, 64, { layer: 'ground-detail', originY: 0.72, opacity: 0.9 }),
  prop('canyon-talus-spire-s', 1262, 588, 'art.canyon-v2-talus-c', 220, 72, { layer: 'ground-detail', originY: 0.72, opacity: 0.9 }),
];

/** Ground-layer sediment transitions, flat dry-wash erosion channels, and curated functional clusters. */
const CANYON_DRESSING_V2: WorldObjectInput[] = [
  // ── 1. IRREGULAR SEDIMENT TRANSITION DECALS (B8.04, Review §1) ──
  prop('canyon-sed-nw', 392, 294, 'art.canyon-v2-sediment-b', 144, 96, { layer: 'ground-detail', originY: 0.5, opacity: 0.64 }),
  prop('canyon-sed-butte-w', 554, 424, 'art.canyon-v2-sediment-c', 144, 96, { layer: 'ground-detail', originY: 0.5, opacity: 0.68 }),
  prop('canyon-sed-ridge', 838, 514, 'art.canyon-v2-sediment-d', 144, 96, { layer: 'ground-detail', originY: 0.5, opacity: 0.56 }),
  prop('canyon-sed-conduit', 1084, 232, 'art.canyon-v2-sediment-a', 144, 96, { layer: 'ground-detail', originY: 0.5, opacity: 0.72 }),
  prop('canyon-sed-pass', 1252, 224, 'art.canyon-v2-sediment-c', 144, 96, { layer: 'ground-detail', originY: 0.5, opacity: 0.68, flipX: true }),
  prop('canyon-sed-sw-open', 162, 728, 'art.canyon-v2-sediment-b', 144, 96, { layer: 'ground-detail', originY: 0.5, opacity: 0.58 }),
  prop('canyon-sed-east-open', 1028, 608, 'art.canyon-v2-sediment-d', 144, 96, { layer: 'ground-detail', originY: 0.5, opacity: 0.52, flipX: true }),

  // ── 2. NATURAL SOUTHERN DRY WASH EROSION CHANNEL (B8.09 flat ground decals, NO constructed road, Review §8) ──
  prop('canyon-wash-upper', 612, 578, 'art.canyon-v2-wash-a', 160, 72, { layer: 'ground-detail', originY: 0.5, opacity: 0.84 }),
  prop('canyon-wash-mid', 624, 672, 'art.canyon-v2-wash-b', 160, 72, { layer: 'ground-detail', originY: 0.5, opacity: 0.88, flipX: true }),
  prop('canyon-wash-basin-n', 606, 766, 'art.canyon-v2-wash-c', 176, 84, { layer: 'ground-detail', originY: 0.5, opacity: 0.92 }),
  prop('canyon-wash-basin-s', 704, 846, 'art.canyon-v2-wash-a', 160, 72, { layer: 'ground-detail', originY: 0.5, opacity: 0.86, flipX: true }),
  prop('canyon-wash-outflow', 666, 922, 'art.canyon-v2-wash-b', 160, 72, { layer: 'ground-detail', originY: 0.5, opacity: 0.78 }),

  // Subtle boot footprint hints along expedition spine and pass approach
  prop('canyon-prints-west', 346, 514, 'art.v3-footprints-a', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.44 }),
  prop('canyon-prints-north', 462, 360, 'art.v3-footprints-b', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.42 }),
  prop('canyon-prints-pass', 1204, 224, 'art.v3-footprints-a', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.46 }),

  // ── 3. WAYFARER EXPEDITION ARRIVAL ZONE (temporary staging only, Review §4 & §6) ──
  prop('canyon-arrival-beacon-n', 112, 444, 'art.canyon-trail-beacon', 26, 44),
  prop('canyon-arrival-beacon-s', 328, 586, 'art.canyon-trail-beacon', 26, 44),
  prop('canyon-arrival-crates', 152, 614, 'art.kit-crates-pair', 46, 27),
  prop('canyon-arrival-case-open', 248, 604, 'art.canyon-datacase-open', 38, 32),
  prop('canyon-arrival-case-closed', 288, 610, 'art.canyon-datacase-closed', 32, 28),

  // ── 4. NORTHERN STATION · ARCH SURVEY (sheltered beneath sandstone arch, established observation point, Review §5) ──
  prop('canyon-north-arch', 464, 178, 'art.canyon-arch', 160, 104, { sortOffset: -18 }),
  prop('canyon-north-beacon', 398, 240, 'art.canyon-trail-beacon', 26, 44),
  prop('canyon-north-case', 520, 246, 'art.canyon-datacase-closed', 32, 28),
  prop('canyon-north-cairn', 376, 208, 'art.canyon-cairn-low', 52, 38),
  prop('canyon-north-flora-w', 386, 178, 'art.canyon-v2-flora-a', 48, 44),
  prop('canyon-north-flora-e', 546, 186, 'art.canyon-v2-flora-c', 44, 52),

  // ── 5. CENTRAL STATION · OPEN BEARING SURVEY (exposed sightlines, minimal equipment, Review §5) ──
  prop('canyon-ridge-case', 804, 534, 'art.canyon-datacase-open', 38, 32),
  prop('canyon-ridge-cairn', 908, 488, 'art.canyon-cairn-low', 52, 38),

  // ── 6. SOUTHERN STATION · CANYON SURVEY (tucked against South Rim with culvert, rockfall & wash debris, Review §5) ──
  prop('canyon-basin-culvert', 506, 796, 'art.canyon-culvert', 84, 48),
  prop('canyon-basin-rockfall', 548, 868, 'art.canyon-rock-cluster', 92, 56),
  prop('canyon-basin-driftwood-1', 736, 862, 'art.canyon-driftwood-branch', 80, 48),
  prop('canyon-basin-driftwood-2', 586, 912, 'art.canyon-driftwood-grass', 80, 52),
  prop('canyon-basin-skull', 748, 774, 'art.canyon-skull', 48, 32),
  prop('canyon-basin-case', 580, 830, 'art.canyon-datacase-closed', 32, 28),
  prop('canyon-basin-conduit-stub', 562, 814, 'art.kit-cable-run-b', 78, 20, { layer: 'ground-detail', originY: 0.5, opacity: 0.68 }),

  // ── 7. BURIED CONDUIT & OBSERVATORY APPROACH (older infrastructure, conduit & route markers, Review §6) ──
  prop('canyon-ne-cable-hint', 1204, 224, 'art.kit-cable-run-b', 78, 20, { layer: 'ground-detail', originY: 0.5, opacity: 0.78 }),
  prop('canyon-ne-cable-conn', 1244, 224, 'art.v3-conn-elec-a', 24, 10, { layer: 'ground-detail', originY: 0.5, opacity: 0.84 }),
  prop('canyon-ne-trail-beacon', 1284, 256, 'art.canyon-trail-beacon', 26, 44),
  prop('canyon-ne-approach-cairn', 1176, 266, 'art.canyon-cairn-low', 52, 38),

  // ── 8. SPARSE NATURAL DESERT CLUSTERS (hugging mesa bases & washes; open desert left spacious, Review §6) ──
  // West Mesa base pocket
  prop('canyon-nw-ocotillo', 136, 366, 'art.canyon-ocotillo', 58, 44),
  prop('canyon-nw-flora', 208, 404, 'art.canyon-v2-flora-b', 46, 44),
  // Red Butte base pocket
  prop('canyon-nc-yucca', 562, 368, 'art.canyon-yucca-bloom', 50, 62),
  prop('canyon-nc-flora', 836, 294, 'art.canyon-v2-flora-a', 48, 44),
  // South Rim western pocket
  prop('canyon-sw-joshua', 124, 792, 'art.canyon-joshua', 68, 84, { flipX: true }),
  prop('canyon-sw-flora-1', 176, 848, 'art.canyon-v2-flora-b', 46, 44),
  prop('canyon-sw-flora-2', 228, 902, 'art.canyon-v2-flora-c', 44, 52),
  // Iron Wall base pocket
  prop('canyon-se-boulders', 862, 908, 'art.canyon-boulders', 104, 64),
  prop('canyon-se-ocotillo', 1358, 846, 'art.canyon-ocotillo', 58, 44),
  prop('canyon-se-flora-1', 1028, 904, 'art.canyon-v2-flora-a', 48, 44),
  prop('canyon-se-flora-2', 1304, 902, 'art.canyon-v2-flora-b', 46, 44),
  // East Spire southern scree pocket
  prop('canyon-e-yucca', 1114, 578, 'art.canyon-yucca-bloom', 50, 62),
  prop('canyon-e-flora-1', 1372, 658, 'art.canyon-v2-flora-c', 44, 52),
  prop('canyon-e-flora-2', 1152, 618, 'art.canyon-v2-flora-a', 48, 44),

  // ── 9. FOREGROUND ROCK OCCLUSION LAYER (B8.13 overhangs that fade smoothly when Juno passes behind, Review §7) ──
  rockOccluder('canyon-occluder-west-mesa', 344, 414, 'art.canyon-v2-occluder-a', 144, 108),
  rockOccluder('canyon-occluder-red-butte', 816, 410, 'art.canyon-v2-occluder-c', 144, 108),
  rockOccluder('canyon-occluder-south-rim', 474, 704, 'art.canyon-v2-occluder-a', 144, 108),
  rockOccluder('canyon-occluder-east-spire', 1126, 566, 'art.canyon-v2-occluder-b', 136, 96),
  rockOccluder('canyon-occluder-pass-ridge', 1258, 294, 'art.canyon-v2-occluder-c', 144, 108),
];

export const CANYON_MAP = {
  id: 'canyon',
  name: 'Redshift Badlands',
  regionLabel: 'Redshift Territory · Canyon Expedition',
  ambientDescription:
    'Sun-baked dusty terracotta canyons carved through continuous sandstone escarpments, where an informal Wayfarer clearing opens onto a pale compacted expedition track, a sheltered sandstone arch survey, an exposed ridge bearing post, a rocky dry-wash canyon basin, a buried Meridian conduit, and the rock-walled Observatory Pass.',
  // Bounds and default spawn are owned by the domain (single source of truth).
  bounds: { width: GEO.widthPx, height: GEO.heightPx },
  spawns: [{ id: 'default', purpose: 'default', position: GEO.spawn }],
  terrain: {
    palette: { ground: '#BA8567', groundAlt: '#AE7A5E', path: '#D9B58C', cliff: '#6A3826', accent: '#D6A050' },
    // Fallback rectangles kept for missing-texture resilience; organicPaths drives production terrain.
    paths: [
      { x: 128, y: 464, width: 640, height: 96 },
      { x: 416, y: 208, width: 96, height: 288 },
      { x: 704, y: 448, width: 256, height: 112 },
      { x: 576, y: 544, width: 112, height: 288 },
      { x: 896, y: 208, width: 112, height: 288 },
      { x: 960, y: 176, width: 416, height: 96 },
    ],
    organicPaths: [
      // Modest natural turnouts at established survey / conduit points (Wayfarer uses B8.10 clearing; Basin uses B8.09 wash)
      { kind: 'courtyard', x: 464, y: 238, rx: 52, ry: 26, rotation: 0 },
      { kind: 'courtyard', x: 844, y: 502, rx: 48, ry: 28, rotation: 0.08 },
      { kind: 'courtyard', x: 1088, y: 224, rx: 48, ry: 22, rotation: 0 },
      // Primary Expedition Route (broad compacted spine: Wayfarer Clearing -> Ironwood Ridge -> NE Conduit)
      {
        kind: 'spline',
        width: 48,
        points: [
          { x: 268, y: 528 },
          { x: 382, y: 534 },
          { x: 492, y: 506 },
          { x: 616, y: 492 },
          { x: 734, y: 512 },
          { x: 842, y: 502 },
          { x: 944, y: 468 },
          { x: 974, y: 360 },
          { x: 954, y: 252 },
          { x: 1020, y: 218 },
          { x: 1094, y: 226 },
        ],
      },
      // Observatory Pass Approach (narrower, increasingly rocky and constrained, Review §8)
      {
        kind: 'spline',
        width: 32,
        points: [
          { x: 1094, y: 226 },
          { x: 1184, y: 220 },
          { x: 1272, y: 218 },
          { x: 1352, y: 224 },
        ],
      },
      // North Spire Survey Branch (narrow irregular footpath curving between West Mesa & Red Butte, Review §8)
      {
        kind: 'spline',
        width: 28,
        points: [
          { x: 476, y: 508 },
          { x: 444, y: 422 },
          { x: 478, y: 332 },
          { x: 464, y: 244 },
        ],
      },
    ],
    groundTexture: { assetId: 'art.canyon-v2-ground', tileSize: 256, opacity: 0.96 },
    pathTexture: { assetId: 'art.canyon-v2-trail', tileSize: 256, opacity: 0.82 },
  },
  objects: [
    // Perimeter collision bounds: visually concealed by natural V2 canyon cliff extensions & shelves; colliders unchanged.
    {
      id: 'canyon-wall-n',
      position: { x: 768, y: 64 },
      colliders: [{ id: 'canyon-wall-n', kind: 'rectangle', offset: { x: -768, y: -64 }, width: 1536, height: 64 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'canyon-wall-s',
      position: { x: 768, y: 1024 },
      colliders: [{ id: 'canyon-wall-s', kind: 'rectangle', offset: { x: -768, y: -64 }, width: 1536, height: 64 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'canyon-wall-w',
      position: { x: 32, y: 960 },
      colliders: [{ id: 'canyon-wall-w', kind: 'rectangle', offset: { x: -32, y: -896 }, width: 64, height: 896 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'canyon-wall-e',
      position: { x: 1504, y: 960 },
      colliders: [{ id: 'canyon-wall-e', kind: 'rectangle', offset: { x: -32, y: -896 }, width: 64, height: 896 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    // ── FIVE B1 MAJOR GEOLOGICAL FORMATIONS (colliders 100% preserved) ──
    {
      id: 'canyon-mesa-nw',
      position: { x: 256, y: 368 },
      visuals: [
        { assetId: 'art.canyon-mesa-west', displaySize: { width: 256, height: 224 }, origin: { x: 0.5, y: 0.94 } },
      ],
      colliders: [{ id: 'canyon-mesa-nw', kind: 'rectangle', offset: { x: -96, y: -224 }, width: 192, height: 224 }],
    },
    {
      id: 'canyon-mesa-nc',
      position: { x: 712, y: 368 },
      visuals: [
        { assetId: 'art.canyon-mesa-red-butte', displaySize: { width: 264, height: 260 }, origin: { x: 0.5, y: 0.94 } },
      ],
      colliders: [{ id: 'canyon-mesa-nc', kind: 'rectangle', offset: { x: -104, y: -240 }, width: 208, height: 240 }],
    },
    {
      id: 'canyon-mesa-sw',
      position: { x: 352, y: 864 },
      visuals: [
        { assetId: 'art.canyon-mesa-south-rim', displaySize: { width: 304, height: 210 }, origin: { x: 0.5, y: 0.94 } },
      ],
      colliders: [{ id: 'canyon-mesa-sw', kind: 'rectangle', offset: { x: -128, y: -208 }, width: 256, height: 208 }],
    },
    {
      id: 'canyon-mesa-se',
      position: { x: 1056, y: 848 },
      visuals: [
        { assetId: 'art.canyon-mesa-iron-wall', displaySize: { width: 480, height: 224 }, origin: { x: 0.5, y: 0.94 } },
      ],
      colliders: [{ id: 'canyon-mesa-se', kind: 'rectangle', offset: { x: -224, y: -192 }, width: 448, height: 192 }],
    },
    {
      id: 'canyon-mesa-e',
      position: { x: 1232, y: 560 },
      visuals: [
        { assetId: 'art.canyon-mesa-east-spire', displaySize: { width: 264, height: 280 }, origin: { x: 0.5, y: 0.94 } },
      ],
      colliders: [{ id: 'canyon-mesa-e', kind: 'rectangle', offset: { x: -112, y: -208 }, width: 224, height: 208 }],
    },
    // ── WAYFARER INFORMAL EXPEDITION CLEARING (B8.10 clearing + B8.11 leg impressions + expedition-scale Wayfarer, Review §4) ──
    {
      id: 'canyon-wayfarer',
      position: { x: 112, y: 512 },
      visuals: [
        {
          assetId: 'art.canyon-v2-landing-clearing',
          displaySize: { width: 300, height: 140 },
          origin: { x: 0.5, y: 0.5 },
          offset: { x: 100, y: 12 },
          layer: 'ground-detail',
          opacity: 0.94,
        },
        {
          assetId: 'art.canyon-v2-leg-marks',
          displaySize: { width: 224, height: 96 },
          origin: { x: 0.5, y: 0.5 },
          offset: { x: 104, y: 16 },
          layer: 'ground-detail',
          opacity: 0.88,
        },
        {
          assetId: 'art.canyon-wayfarer-ship',
          displaySize: { width: 256, height: 176 },
          origin: { x: 0.5, y: 0.96 },
          offset: { x: 102, y: 20 },
          sortOffset: -22,
        },
      ],
      colliders: [{ id: 'canyon-ship', kind: 'rectangle', offset: { x: -32, y: -112 }, width: 64, height: 112 }],
      interaction: {
        interactionId: 'canyon-wayfarer',
        kind: 'wayfarer',
        name: 'Wayfarer Landing Zone',
        actionLabel: 'Open Wayfarer Navigation',
        description: 'Return to Standing Wave Ranch or hop to unlocked destinations.',
        focus: { x: 48, y: -64 },
        anchors: [{ id: 'approach', position: { x: 80, y: -32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    // ── THREE B2 SURVEY STATIONS WITH LIVE STATE-BOUND FLAGS ──
    {
      id: 'survey-post-north',
      position: { x: 464, y: 224 },
      visuals: [
        { assetId: 'art.canyon-station-north', displaySize: { width: 104, height: 96 }, origin: { x: 0.5, y: 0.92 }, offset: { x: 0, y: -8 } },
        {
          assetId: 'art.canyon-flag-unsampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: 56, y: -4 },
          visibleWhen: { key: 'survey-post-sampled', arg: 'survey-post-north', equals: false },
        },
        {
          assetId: 'art.canyon-flag-sampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: 56, y: -4 },
          visibleWhen: { key: 'survey-post-sampled', arg: 'survey-post-north', equals: true },
        },
      ],
      stateBindings: [
        { key: 'survey-post-sampled', arg: 'survey-post-north', target: 'marker' },
        { key: 'survey-post-sampled', arg: 'survey-post-north', target: 'visual' },
      ],
      interaction: {
        interactionId: 'survey-post-north',
        kind: 'survey-post',
        name: 'North Spire Survey Post',
        actionLabel: 'Sample North Spire Post',
        description: 'Established observation post sheltered beneath the northern sandstone arch.',
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: 32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
        postId: 'survey-post-north',
      },
    },
    {
      id: 'survey-post-ridge',
      position: { x: 848, y: 504 },
      visuals: [
        { assetId: 'art.canyon-station-ridge', displaySize: { width: 104, height: 96 }, origin: { x: 0.5, y: 0.92 }, offset: { x: 18, y: -6 } },
        {
          assetId: 'art.canyon-flag-unsampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: -46, y: -8 },
          visibleWhen: { key: 'survey-post-sampled', arg: 'survey-post-ridge', equals: false },
        },
        {
          assetId: 'art.canyon-flag-sampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: -46, y: -8 },
          visibleWhen: { key: 'survey-post-sampled', arg: 'survey-post-ridge', equals: true },
        },
      ],
      stateBindings: [
        { key: 'survey-post-sampled', arg: 'survey-post-ridge', target: 'marker' },
        { key: 'survey-post-sampled', arg: 'survey-post-ridge', target: 'visual' },
      ],
      interaction: {
        interactionId: 'survey-post-ridge',
        kind: 'survey-post',
        name: 'Ironwood Ridge Survey Post',
        actionLabel: 'Sample Ironwood Ridge Post',
        description: 'Exposed open-bearing survey station with clear sightlines across the central canyon.',
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: -32, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
        postId: 'survey-post-ridge',
      },
    },
    {
      id: 'survey-post-basin',
      position: { x: 632, y: 800 },
      visuals: [
        { assetId: 'art.canyon-station-basin', displaySize: { width: 104, height: 96 }, origin: { x: 0.5, y: 0.92 }, offset: { x: 0, y: 12 } },
        {
          assetId: 'art.canyon-flag-unsampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: 56, y: 12 },
          visibleWhen: { key: 'survey-post-sampled', arg: 'survey-post-basin', equals: false },
        },
        {
          assetId: 'art.canyon-flag-sampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: 56, y: 12 },
          visibleWhen: { key: 'survey-post-sampled', arg: 'survey-post-basin', equals: true },
        },
      ],
      stateBindings: [
        { key: 'survey-post-sampled', arg: 'survey-post-basin', target: 'marker' },
        { key: 'survey-post-sampled', arg: 'survey-post-basin', target: 'visual' },
      ],
      interaction: {
        interactionId: 'survey-post-basin',
        kind: 'survey-post',
        name: 'Dry Wash Basin Survey Post',
        actionLabel: 'Sample Dry Wash Basin Post',
        description: 'Canyon survey station tucked against the South Rim beside an eroded dry wash channel.',
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: -32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
        postId: 'survey-post-basin',
      },
    },
    // ── B3 BURIED CONDUIT DISCOVERY (paired Before / After state swap) ──
    {
      id: 'canyon-buried-cable',
      position: { x: 1088, y: 224 },
      visuals: [
        {
          assetId: 'art.canyon-conduit-hidden',
          displaySize: { width: 144, height: 80 },
          origin: { x: 0.5, y: 0.72 },
          visibleWhen: { key: 'cable-found', equals: false },
        },
        {
          assetId: 'art.canyon-conduit-exposed',
          displaySize: { width: 144, height: 80 },
          origin: { x: 0.5, y: 0.72 },
          visibleWhen: { key: 'cable-found', equals: true },
        },
      ],
      stateBindings: [{ key: 'cable-found', target: 'visual' }],
      interaction: {
        interactionId: 'canyon-buried-cable',
        kind: 'buried-cable',
        name: 'Buried Conduit Mound',
        actionLabel: 'Investigate Buried Cable',
        description: 'A braided metal conduit half-hidden in drifted canyon silt along the northeast pass.',
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: -32, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    // ── B4 OBSERVATORY PASS TRAILHEAD (integrated with B8.12 flanking canyon walls) ──
    {
      id: 'canyon-observatory-gate',
      position: { x: 1360, y: 224 },
      visuals: [
        {
          assetId: 'art.canyon-pass-locked',
          displaySize: { width: 192, height: 144 },
          origin: { x: 0.5, y: 0.82 },
          offset: { x: 18, y: 18 },
          visibleWhen: { key: 'cable-found', equals: false },
        },
        {
          assetId: 'art.canyon-pass-active',
          displaySize: { width: 192, height: 144 },
          origin: { x: 0.5, y: 0.82 },
          offset: { x: 18, y: 18 },
          visibleWhen: { key: 'cable-found', equals: true },
        },
      ],
      stateBindings: [{ key: 'cable-found', target: 'visual' }],
      interaction: {
        interactionId: 'canyon-observatory-gate',
        kind: 'observatory-gate',
        name: 'Observatory Pass Trailhead',
        actionLabel: 'Ascend to Redshift Observatory',
        description: 'Narrow rock-walled sandstone switchback climbing up to the decommissioned observatory dome.',
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: -32, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    // ── CANONICAL CANYON WAYFINDING CAIRNS & LANDMARK FLORA ──
    {
      id: 'canyon-tree-1',
      position: { x: 352, y: 443.3 },
      visuals: [{ assetId: 'art.canyon-joshua', displaySize: { width: 68, height: 84 }, origin: { x: 0.5, y: 0.96 } }],
    },
    {
      id: 'canyon-tree-2',
      position: { x: 752, y: 634 },
      visuals: [{ assetId: 'art.canyon-joshua', displaySize: { width: 68, height: 84 }, origin: { x: 0.5, y: 0.96 }, flipX: true }],
    },
    {
      id: 'canyon-tree-3',
      position: { x: 1024, y: 408.7 },
      visuals: [{ assetId: 'art.canyon-joshua', displaySize: { width: 68, height: 84 }, origin: { x: 0.5, y: 0.96 } }],
    },
    {
      id: 'canyon-milestone-1',
      position: { x: 544, y: 476 },
      visuals: [{ assetId: 'art.canyon-cairn', displaySize: { width: 56, height: 64 }, origin: { x: 0.5, y: 0.94 } }],
    },
    {
      id: 'canyon-milestone-2',
      position: { x: 976, y: 220 },
      visuals: [{ assetId: 'art.canyon-cairn', displaySize: { width: 56, height: 64 }, origin: { x: 0.5, y: 0.94 }, flipX: true }],
    },
    {
      id: 'canyon-cactus-1',
      position: { x: 512, y: 735 },
      visuals: [{ assetId: 'art.canyon-prickly-pear', displaySize: { width: 46, height: 40 }, origin: { x: 0.5, y: 0.94 } }],
    },
    {
      id: 'canyon-boulder-1',
      position: { x: 1248, y: 300 },
      visuals: [{ assetId: 'art.canyon-boulders', displaySize: { width: 104, height: 64 }, origin: { x: 0.5, y: 0.94 } }],
    },
    ...CANYON_GEOLOGY_V2,
    ...CANYON_DRESSING_V2,
  ],
  transitions: [
    { id: 'canyon-wayfarer-to-ranch', region: { x: 168, y: 456, width: 48, height: 48 }, destinationMapId: 'ranch', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-wayfarer' },
    { id: 'canyon-wayfarer-to-observatory', region: { x: 168, y: 456, width: 48, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-wayfarer' },
    { id: 'canyon-observatory-gate-to-observatory', region: { x: 1304, y: 200, width: 80, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-observatory-gate' },
  ],
} satisfies WorldMapInput;
