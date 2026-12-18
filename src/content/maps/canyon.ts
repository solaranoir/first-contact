// GUG-010 / Redshift Badlands Production Composition:
// Object positions are ground-contact points; all offsets are relative to them.
// All canonical V1 colliders, bounds, spawn, transitions, and interaction anchors are preserved
// intact; production art replaces every placeholder with B1–B4 briefs, seamless canyon terrain,
// organic ochre trails, and lore-grounded field-researcher & trail-keeper environmental storytelling.
import { LOCATION_GEOMETRY } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput, type WorldObjectInput } from '../../world/index.ts';

const GEO = LOCATION_GEOMETRY.canyon;

/** Shorthand for decorative Redshift Badlands dressing props (no colliders, so walkability is unchanged). */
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

/** Redshift Badlands environmental storytelling & natural desert pockets (all decorative, zero collider drift). */
const CANYON_DRESSING: WorldObjectInput[] = [
  // ── 1. SUBTLE TERRAIN VARIATION & DRY WASH CREEK BED DECALS ──
  // Eroded Dry Wash Basin creek bed winding beneath the southern basin overlook
  prop('canyon-wash-basin-w', 548, 788, 'art.canyon-wash-a', 160, 100, { layer: 'ground-detail', originY: 0.5, opacity: 0.86 }),
  prop('canyon-wash-basin-e', 724, 836, 'art.canyon-wash-b', 160, 100, { layer: 'ground-detail', originY: 0.5, opacity: 0.84 }),
  prop('canyon-wash-mid', 626, 686, 'art.canyon-wash-a', 160, 100, { layer: 'ground-detail', originY: 0.5, opacity: 0.62, flipX: true }),
  // Subtle sandstone & dusty soil patches across open canyon corridors
  prop('canyon-patch-nw', 392, 344, 'art.canyon-patch-soil', 120, 80, { layer: 'ground-detail', originY: 0.5, opacity: 0.45 }),
  prop('canyon-patch-mid', 660, 444, 'art.canyon-patch-terracotta', 120, 80, { layer: 'ground-detail', originY: 0.5, opacity: 0.5 }),
  prop('canyon-patch-e', 1022, 576, 'art.canyon-patch-soil', 120, 80, { layer: 'ground-detail', originY: 0.5, opacity: 0.46 }),
  prop('canyon-patch-ne', 1178, 294, 'art.canyon-patch-terracotta', 120, 80, { layer: 'ground-detail', originY: 0.5, opacity: 0.46 }),
  prop('canyon-patch-sw', 152, 744, 'art.canyon-patch-soil', 120, 80, { layer: 'ground-detail', originY: 0.5, opacity: 0.48 }),
  // Subtle boot footprint trails along key expedition corridors
  prop('canyon-prints-west', 346, 512, 'art.v3-footprints-a', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.52 }),
  prop('canyon-prints-north', 460, 354, 'art.v3-footprints-b', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.48 }),
  prop('canyon-prints-basin', 624, 636, 'art.v3-footprints-c', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.46 }),
  prop('canyon-prints-pass', 1206, 224, 'art.v3-footprints-a', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.5 }),

  // ── 2. WAYFARER EXPEDITION LANDING ZONE (west clearing staging & guidance beacons) ──
  prop('canyon-pad-beacon-n', 110, 446, 'art.canyon-trail-beacon', 26, 44),
  prop('canyon-pad-beacon-s', 344, 604, 'art.canyon-trail-beacon', 26, 44),
  prop('canyon-pad-case-open', 262, 616, 'art.canyon-datacase-open', 38, 32),
  prop('canyon-pad-case-closed', 302, 622, 'art.canyon-datacase-closed', 32, 28),
  prop('canyon-pad-sensor', 108, 622, 'art.canyon-solar-sensor', 40, 64),
  prop('canyon-pad-crates', 152, 636, 'art.kit-crates-pair', 46, 27),

  // ── 3. NORTH SPIRE OVERLOOK (northern sandstone arch + survey staging) ──
  // Natural sandstone arch framed cleanly inside the northern rim overlooking North Spire Station
  prop('canyon-north-arch', 466, 168, 'art.canyon-arch', 160, 104, { sortOffset: -12 }),
  prop('canyon-north-beacon', 394, 236, 'art.canyon-trail-beacon', 26, 44),
  prop('canyon-north-case', 524, 248, 'art.canyon-datacase-closed', 32, 28),
  prop('canyon-north-grass-w', 382, 182, 'art.canyon-grass-rocks', 64, 46),
  prop('canyon-north-grass-e', 550, 182, 'art.canyon-grass-wind', 56, 44),

  // ── 4. IRONWOOD RIDGE & ABANDONED RESEARCHER RADIO OUTPOST (central ridge) ──
  // Sheltered 2244 field-researcher canvas radio camp tucked along Red Butte's eastern lee
  prop('canyon-ridge-radio-camp', 918, 344, 'art.canyon-radio-camp', 136, 88),
  prop('canyon-ridge-wind-vane', 996, 368, 'art.canyon-wind-vane', 42, 72),
  prop('canyon-ridge-case', 798, 536, 'art.canyon-datacase-open', 38, 32),
  prop('canyon-ridge-driftwood', 882, 578, 'art.canyon-driftwood-sage', 88, 56),
  prop('canyon-ridge-beacon', 762, 476, 'art.canyon-trail-beacon', 26, 44),

  // ── 5. DRY WASH BASIN (culvert emerging from South Rim scree, bleached driftwood, desert skull) ──
  prop('canyon-basin-culvert', 494, 804, 'art.canyon-culvert', 84, 48),
  prop('canyon-basin-driftwood-1', 738, 868, 'art.canyon-driftwood-branch', 80, 48),
  prop('canyon-basin-driftwood-2', 544, 886, 'art.canyon-driftwood-grass', 80, 52),
  prop('canyon-basin-skull', 754, 782, 'art.canyon-skull', 48, 32),
  prop('canyon-basin-case', 576, 834, 'art.canyon-datacase-closed', 32, 28),
  prop('canyon-basin-cairn-low', 686, 738, 'art.canyon-cairn-low', 52, 38),

  // ── 6. NORTHEAST CONDUIT CORRIDOR & OBSERVATORY PASS APPROACH ──
  prop('canyon-ne-beacon-tower', 986, 178, 'art.canyon-beacon-tower', 72, 120),
  prop('canyon-ne-sat-relay', 1184, 172, 'art.canyon-sat-relay', 92, 108),
  prop('canyon-ne-cable-hint', 1204, 224, 'art.kit-cable-run-b', 78, 20, { layer: 'ground-detail', originY: 0.5, opacity: 0.72 }),
  prop('canyon-ne-cable-conn', 1244, 224, 'art.v3-conn-elec-a', 24, 10, { layer: 'ground-detail', originY: 0.5, opacity: 0.78 }),
  prop('canyon-ne-trail-beacon', 1286, 266, 'art.canyon-trail-beacon', 26, 44),
  // Field researcher telescope overlook camp nestled in the quiet eastern canyon alcove
  prop('canyon-east-stargaze-camp', 1388, 434, 'art.canyon-stargaze-camp', 136, 88),
  prop('canyon-east-solar', 1422, 626, 'art.canyon-solar-sensor', 40, 64),

  // ── 7. NATURAL BADLANDS GEOLOGY & FLORA POCKETS (mesa talus, cactus, ocotillo, yucca) ──
  // West Mesa base pocket
  prop('canyon-nw-gravel', 132, 266, 'art.canyon-gravel-mound', 112, 60),
  prop('canyon-nw-ocotillo', 122, 336, 'art.canyon-ocotillo', 58, 44),
  prop('canyon-nw-grass', 202, 396, 'art.canyon-grass-clump', 56, 44),
  // Red Butte northern & western scree
  prop('canyon-nc-rocks', 588, 332, 'art.canyon-rock-cluster', 92, 56),
  prop('canyon-nc-yucca', 562, 376, 'art.canyon-yucca-bloom', 50, 62),
  prop('canyon-nc-grass', 834, 276, 'art.canyon-grass-rocks', 64, 46),
  // South Rim western & southern desert cluster
  prop('canyon-sw-plant-cluster', 162, 858, 'art.canyon-plant-cluster', 96, 64),
  prop('canyon-sw-joshua', 126, 788, 'art.canyon-joshua', 68, 84, { flipX: true }),
  prop('canyon-sw-gravel', 228, 910, 'art.canyon-gravel-mound', 112, 60),
  prop('canyon-sw-cairn', 432, 632, 'art.canyon-cairn-low', 52, 38),
  // Iron Wall base talus & flora pocket
  prop('canyon-se-boulders', 862, 906, 'art.canyon-boulders', 104, 64),
  prop('canyon-se-plant-cluster', 1344, 868, 'art.canyon-plant-cluster', 96, 64, { flipX: true }),
  prop('canyon-se-ocotillo', 1396, 804, 'art.canyon-ocotillo', 58, 44),
  prop('canyon-se-rock-single', 1296, 904, 'art.canyon-rock-single', 44, 32),
  prop('canyon-se-grass', 1028, 902, 'art.canyon-grass-wind', 56, 44),
  // East Spire southern & eastern scree
  prop('canyon-e-gravel', 1372, 558, 'art.canyon-gravel-mound', 112, 60, { flipX: true }),
  prop('canyon-e-yucca', 1106, 568, 'art.canyon-yucca-bloom', 50, 62),
  prop('canyon-e-prickly', 1384, 704, 'art.canyon-prickly-pear', 46, 40),
  prop('canyon-e-rock-cluster', 1068, 636, 'art.canyon-rock-cluster', 92, 56, { flipX: true }),
  prop('canyon-e-grass', 1132, 616, 'art.canyon-grass-clump', 56, 44),
];

export const CANYON_MAP = {
  id: 'canyon',
  name: 'Redshift Badlands',
  regionLabel: 'Redshift Territory · Canyon Expedition',
  ambientDescription:
    'Rust-red sandstone canyons carved around five towering mesas, linked by ochre survey trails from the Wayfarer landing clearing to North Spire’s sandstone arch, Ironwood Ridge’s abandoned researcher camp, Dry Wash Basin’s eroded creek bed, the buried Meridian conduit, and the Observatory Pass trailhead.',
  // Bounds and default spawn are owned by the domain (single source of truth).
  bounds: { width: GEO.widthPx, height: GEO.heightPx },
  spawns: [{ id: 'default', purpose: 'default', position: GEO.spawn }],
  terrain: {
    palette: { ground: '#B96443', groundAlt: '#A85739', path: '#D2956A', cliff: '#5B2A1E', accent: '#D6A050' },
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
      // Wayfarer landing clearing & modest survey overlook turnouts
      { kind: 'courtyard', x: 222, y: 526, rx: 94, ry: 56, rotation: -0.04 },
      { kind: 'courtyard', x: 464, y: 236, rx: 58, ry: 30, rotation: 0 },
      { kind: 'courtyard', x: 842, y: 502, rx: 60, ry: 34, rotation: 0.08 },
      { kind: 'courtyard', x: 632, y: 794, rx: 62, ry: 34, rotation: -0.08 },
      { kind: 'courtyard', x: 1088, y: 224, rx: 56, ry: 26, rotation: 0 },
      // Primary Expedition Spine: Wayfarer Landing Clearing -> gentle canyon sweep -> Ironwood Ridge
      {
        kind: 'spline',
        width: 54,
        points: [
          { x: 256, y: 534 },
          { x: 376, y: 538 },
          { x: 486, y: 508 },
          { x: 606, y: 488 },
          { x: 724, y: 514 },
          { x: 834, y: 504 },
        ],
      },
      // North Spire Overlook Trail: sinuous canyon track curving between West Mesa & Red Butte
      {
        kind: 'spline',
        width: 38,
        points: [
          { x: 472, y: 510 },
          { x: 438, y: 422 },
          { x: 482, y: 328 },
          { x: 464, y: 242 },
        ],
      },
      // Dry Wash Basin Trail: winding southward down into the dry creek wash
      {
        kind: 'spline',
        width: 36,
        points: [
          { x: 598, y: 494 },
          { x: 646, y: 586 },
          { x: 606, y: 692 },
          { x: 632, y: 790 },
        ],
      },
      // Northeast Observatory Pass Track: Ironwood Ridge -> Buried Conduit -> Observatory Pass
      {
        kind: 'spline',
        width: 42,
        points: [
          { x: 846, y: 498 },
          { x: 944, y: 468 },
          { x: 974, y: 364 },
          { x: 952, y: 254 },
          { x: 1020, y: 218 },
          { x: 1114, y: 228 },
          { x: 1236, y: 216 },
          { x: 1354, y: 224 },
        ],
      },
    ],
    groundTexture: { assetId: 'art.canyon-ground-rust', tileSize: 256, opacity: 0.92 },
    pathTexture: { assetId: 'art.canyon-path-ochre', tileSize: 256, opacity: 0.74 },
  },
  objects: [
    // Perimeter cliff rims: rendered seamlessly via art.canyon-cliff-rim in WorldRenderer; colliders unchanged.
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
    // ── WAYFARER LANDING ZONE (canonical R5 production ship & pad centered cleanly inside west clearing) ──
    {
      id: 'canyon-wayfarer',
      position: { x: 112, y: 512 },
      visuals: [
        {
          assetId: 'art.wayfarer-ship',
          displaySize: { width: 328, height: 226 },
          origin: { x: 0.5, y: 0.965 },
          offset: { x: 112, y: 24 },
          sortOffset: -22,
        },
        {
          assetId: 'art.landing-pad',
          displaySize: { width: 310, height: 130 },
          origin: { x: 0.5, y: 0.5 },
          offset: { x: 108, y: 16 },
          layer: 'ground-detail',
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
        description: 'Weathered amber survey tripod overlooking the northern sandstone arch.',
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
        description: 'Central canyon survey marker humming softly with induced RF static.',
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
        description: 'Southern basin survey post anchored beside an old dry creek bed.',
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
        description: 'A braided metal conduit half-hidden in drifted rust silt along the northeast pass.',
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: -32, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    // ── B4 OBSERVATORY PASS TRAILHEAD (paired Locked / Active lamp state swap) ──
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
        description: 'Narrow sandstone switchback climbing up to the decommissioned observatory dome.',
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: -32, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    // ── EXISTING CANYON LANDMARK PROPS UPGRADED TO PRODUCTION ART ──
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
    ...CANYON_DRESSING,
  ],
  transitions: [
    { id: 'canyon-wayfarer-to-ranch', region: { x: 168, y: 456, width: 48, height: 48 }, destinationMapId: 'ranch', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-wayfarer' },
    { id: 'canyon-wayfarer-to-observatory', region: { x: 168, y: 456, width: 48, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-wayfarer' },
    { id: 'canyon-observatory-gate-to-observatory', region: { x: 1304, y: 200, width: 80, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-observatory-gate' },
  ],
} satisfies WorldMapInput;
