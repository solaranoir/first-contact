// GUG-010 / Redshift Badlands V3 Environment Composition ("Refinement Through Subtraction"):
// Object positions are ground-contact points; all offsets are relative to them.
// All canonical V1 colliders, bounds, spawn, transitions, and interaction anchors are preserved
// intact. V3 replaces upscaled B8 modular cliff strips & busy ground textures with native-downsampled
// B9 low-contrast dusty terracotta, sweeping irregular escarpments, soft-alpha sediment transitions,
// a coherent Observatory Pass canyon passage, restored navigational trail hierarchy, 15%-enlarged
// survey station anchors, carved dry-wash channels, and southern/SE foreground basin framing.
import { locationGeometry } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput, type WorldObjectInput } from '../../world/index.ts';

const GEO = locationGeometry('canyon');

/** Shorthand for decorative Redshift Badlands dressing & geological formations (zero colliders). */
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

/** Foreground canyon framing piece with Ironwood-style smooth fade when Juno passes behind (Review §10). */
function foregroundFrame(
  id: string,
  x: number,
  y: number,
  assetId: 'art.canyon-v3-cliff-junction' | 'art.canyon-v3-trans-ledge' | 'art.canyon-v4-fg-left' | 'art.canyon-v4-fg-right',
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
          offset: { x: -Math.round(width * 0.44), y: -Math.round(height * 0.82) },
          width: Math.round(width * 0.88),
          height: Math.round(height * 0.74),
        },
        behavior: 'fade-when-actor-behind',
        minimumOpacity: 0.44,
      },
    ],
  };
}

/**
 * Large irregular native-resolution canyon escarpments & purpose-built Observatory Pass walls (V4).
 * Vertically staggered, overlapping, and extending beyond map edges to disguise rectangular bounds
 * without creating a repetitive modular stone fence.
 */
const CANYON_GEOLOGY_V4: WorldObjectInput[] = [
  // ── A. ASYMMETRIC NORTHERN ESCARPMENT (3 large overlapping native B9.04 formations) ──
  prop('canyon-v3-north-west', 206, 102, 'art.canyon-v3-escarpment-north', 560, 136, { sortOffset: -26 }),
  prop('canyon-v3-north-center', 784, 128, 'art.canyon-v3-escarpment-ridge', 560, 176, { flipX: true, sortOffset: -30 }),
  prop('canyon-v3-north-east', 1326, 98, 'art.canyon-v3-escarpment-north', 560, 136, { flipX: true, sortOffset: -34 }),

  // ── B. WEST MESA CONTINUOUS WESTERN EXTENSION (distinct B9.05 stepped ridge variant) ──
  prop('canyon-v4-west-mesa-ext', 56, 376, 'art.canyon-v4-cliff-junction-b', 320, 204, { flipX: true, sortOffset: -12 }),

  // ── C. SOUTH RIM IRREGULAR BASIN EDGE & MASSIVE IRON WALL SE BARRIER ──
  prop('canyon-v3-south-rim-ext', 118, 952, 'art.canyon-v3-escarpment-ridge', 560, 176, { sortOffset: 10 }),
  prop('canyon-v3-iron-wall-ext', 1372, 912, 'art.canyon-v3-escarpment-north', 560, 136, { sortOffset: 10 }),

  // ── GUG-046 E1: THE OBSERVATORY BEYOND THE PASS ──
  // Three-quarter scale, behind the right-hand pass wall but in front of the north escarpment,
  // so the rocks hide its base and the dome rises over the pass. Decoration only: no collider.
  // It lights up once observatory power is restored.
  {
    id: 'canyon-observatory-exterior',
    position: { x: 1462, y: 150 },
    visuals: [
      { assetId: 'art.obs-exterior-dark', displaySize: { width: 144, height: 126 }, origin: { x: 0.5, y: 0.98 }, visibleWhen: { key: 'power-restored', equals: false } },
      { assetId: 'art.obs-exterior-lit', displaySize: { width: 144, height: 126 }, origin: { x: 0.5, y: 0.98 }, visibleWhen: { key: 'power-restored', equals: true } },
    ],
  },

  // ── D. OBSERVATORY PASS PURPOSE-BUILT OPPOSING CANYON WALLS (B9.06 left & right) ──
  prop('canyon-v4-pass-wall-left', 1260, 240, 'art.canyon-v4-pass-left', 360, 180, { sortOffset: -20 }),
  prop('canyon-v4-pass-wall-right', 1484, 306, 'art.canyon-v4-pass-right', 360, 180, { sortOffset: 16 }),

  // ── E. SOFT-EDGED SEDIMENT BASE BLENDING (B9.03 genuine soft alpha, concentrated at major formations) ──
  prop('canyon-v3-blend-west', 238, 372, 'art.canyon-v3-sediment-rocky', 220, 104, { layer: 'ground-detail', originY: 0.54, opacity: 0.78 }),
  prop('canyon-v3-blend-butte', 714, 378, 'art.canyon-v3-sediment-broad', 240, 100, { layer: 'ground-detail', originY: 0.54, opacity: 0.74 }),
  prop('canyon-v3-blend-butte-w', 612, 368, 'art.canyon-v3-sediment-drift', 200, 100, { layer: 'ground-detail', originY: 0.54, opacity: 0.62 }),
  prop('canyon-v3-blend-south', 372, 878, 'art.canyon-v3-sediment-rocky', 220, 104, { layer: 'ground-detail', originY: 0.54, opacity: 0.76, flipX: true }),
  prop('canyon-v3-blend-iron', 1054, 862, 'art.canyon-v3-sediment-broad', 240, 100, { layer: 'ground-detail', originY: 0.54, opacity: 0.78 }),
  prop('canyon-v3-blend-spire', 1236, 566, 'art.canyon-v3-sediment-rocky', 220, 104, { layer: 'ground-detail', originY: 0.54, opacity: 0.74 }),
  prop('canyon-v3-blend-conduit', 1096, 228, 'art.canyon-v3-sediment-drift', 200, 100, { layer: 'ground-detail', originY: 0.5, opacity: 0.7 }),
  prop('canyon-v3-blend-pass', 1262, 232, 'art.canyon-v3-trans-sweep', 152, 92, { layer: 'ground-detail', originY: 0.5, opacity: 0.76 }),
];

/**
 * Curated environmental storytelling, carved dry wash erosion channels, and bespoke B9.07
 * southern/SE overhanging foreground canyon basin frames.
 */
const CANYON_DRESSING_V4: WorldObjectInput[] = [
  // ── 1. CARVED DRY WASH EROSION CHANNEL (distinct from footpath) ──
  prop('canyon-v3-wash-upper', 618, 616, 'art.canyon-v3-wash-long', 200, 132, { layer: 'ground-detail', originY: 0.5, opacity: 0.92 }),
  prop('canyon-v3-wash-basin', 636, 760, 'art.canyon-v3-wash-fork', 180, 132, { layer: 'ground-detail', originY: 0.5, opacity: 0.94 }),
  prop('canyon-v3-wash-lower', 722, 876, 'art.canyon-v3-wash-bend', 210, 80, { layer: 'ground-detail', originY: 0.5, opacity: 0.9 }),

  // Subtle terrain transition accents strictly along route inflections
  prop('canyon-v3-turn-north', 456, 384, 'art.canyon-v3-trans-channel', 144, 92, { layer: 'ground-detail', originY: 0.5, opacity: 0.58 }),
  prop('canyon-v3-turn-ridge', 918, 466, 'art.canyon-v3-trans-slope', 144, 88, { layer: 'ground-detail', originY: 0.5, opacity: 0.52 }),

  // Subtle boot footprint hints along main expedition route
  prop('canyon-prints-west', 346, 518, 'art.v3-footprints-a', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.42 }),
  prop('canyon-prints-pass', 1196, 224, 'art.v3-footprints-a', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.44 }),

  // ── 2. WAYFARER EXPEDITION ARRIVAL (grouped unloading zone + sparse functional beacons) ──
  prop('canyon-arrival-beacon-n', 116, 452, 'art.canyon-trail-beacon', 26, 44),
  prop('canyon-arrival-beacon-s', 324, 578, 'art.canyon-trail-beacon', 26, 44),
  prop('canyon-arrival-crates', 220, 602, 'art.kit-crates-pair', 46, 27),
  prop('canyon-arrival-case-open', 258, 598, 'art.canyon-datacase-open', 38, 32),
  prop('canyon-arrival-case-closed', 292, 604, 'art.canyon-datacase-closed', 32, 28),

  // ── 3. NORTHERN STATION · ARCH SURVEY (sheltered beneath sandstone arch) ──
  prop('canyon-north-arch', 464, 174, 'art.canyon-arch', 160, 104, { sortOffset: -20 }),
  prop('canyon-north-beacon', 392, 240, 'art.canyon-trail-beacon', 26, 44),
  prop('canyon-north-case', 526, 244, 'art.canyon-datacase-closed', 32, 28),
  prop('canyon-north-flora-w', 384, 180, 'art.canyon-v2-flora-a', 48, 44),
  prop('canyon-north-flora-e', 548, 186, 'art.canyon-v2-flora-c', 44, 52),

  // ── 4. CENTRAL STATION · OPEN BEARING SURVEY (exposed sightlines, minimal clutter) ──
  prop('canyon-ridge-case', 796, 536, 'art.canyon-datacase-open', 38, 32),
  prop('canyon-ridge-cairn', 918, 488, 'art.canyon-cairn-low', 52, 38),

  // ── 5. SOUTHERN STATION · DRY WASH CANYON SURVEY (culvert, conduit & wash debris) ──
  prop('canyon-basin-culvert', 502, 796, 'art.canyon-culvert', 84, 48),
  prop('canyon-basin-conduit-stub', 562, 814, 'art.kit-cable-run-b', 78, 20, { layer: 'ground-detail', originY: 0.5, opacity: 0.72 }),
  prop('canyon-basin-driftwood-1', 744, 860, 'art.canyon-driftwood-branch', 80, 48),
  prop('canyon-basin-skull', 754, 770, 'art.canyon-skull', 48, 32),
  prop('canyon-basin-case', 576, 834, 'art.canyon-datacase-closed', 32, 28),

  // ── 6. BURIED CONDUIT & OBSERVATORY PASS APPROACH ──
  prop('canyon-ne-cable-hint', 1202, 224, 'art.kit-cable-run-b', 78, 20, { layer: 'ground-detail', originY: 0.5, opacity: 0.8 }),
  prop('canyon-ne-cable-conn', 1242, 224, 'art.v3-conn-elec-a', 24, 10, { layer: 'ground-detail', originY: 0.5, opacity: 0.86 }),
  prop('canyon-ne-trail-beacon', 1286, 258, 'art.canyon-trail-beacon', 26, 44),

  // ── 7. SPARSE DESERT FLORA CONCENTRATED AROUND MAJOR FORMATIONS (open desert kept vast) ──
  prop('canyon-nw-ocotillo', 132, 382, 'art.canyon-ocotillo', 58, 44),
  prop('canyon-nc-yucca', 566, 366, 'art.canyon-yucca-bloom', 50, 62),
  prop('canyon-sw-joshua', 122, 794, 'art.canyon-joshua', 68, 84, { flipX: true }),
  prop('canyon-sw-flora', 184, 856, 'art.canyon-v2-flora-b', 46, 44),
  prop('canyon-se-ocotillo', 1338, 854, 'art.canyon-ocotillo', 58, 44),
  prop('canyon-se-flora', 1024, 888, 'art.canyon-v2-flora-a', 48, 44),
  prop('canyon-e-yucca', 1120, 578, 'art.canyon-yucca-bloom', 50, 62),
  prop('canyon-e-flora', 1296, 594, 'art.canyon-v2-flora-c', 44, 52),

  // ── 8. BESPOKE B9.07 SOUTHERN & SOUTHEASTERN FOREGROUND CANYON FRAMING + OCCLUSION ──
  foregroundFrame('canyon-v4-fg-sw', 242, 1054, 'art.canyon-v4-fg-left', 440, 220),
  foregroundFrame('canyon-fg-frame-south-e', 854, 1012, 'art.canyon-v3-cliff-junction', 320, 204),
  foregroundFrame('canyon-v4-fg-se', 1384, 1050, 'art.canyon-v4-fg-right', 440, 220),
];

export const CANYON_MAP = {
  id: 'canyon',
  name: 'Redshift Badlands',
  regionLabel: 'Redshift Territory · Canyon Expedition',
  // Muted terracotta beyond the Badlands rim.
  camera: { overview: true, explorationZoom: 1, backdrop: '#BC7C5E' },
  ambientDescription:
    'Expansive low-contrast terracotta canyons framed by sweeping sandstone escarpments, where an informal Wayfarer clearing opens onto a clear compacted-sandstone expedition trail, a sheltered sandstone arch survey, an exposed ridge bearing post, a carved dry-wash canyon basin, a buried Meridian conduit, and the mountain-walled Observatory Pass.',
  // Bounds and default spawn are owned by the domain (single source of truth).
  bounds: { width: GEO.widthPx, height: GEO.heightPx },
  spawns: [{ id: 'default', purpose: 'default', position: GEO.spawn }],
  terrain: {
    palette: { ground: '#BC7C5E', groundAlt: '#B07255', path: '#E2BF96', cliff: '#6A3826', accent: '#D6A050' },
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
      // Modest natural turnouts at established destinations (Wayfarer uses B9 soft clearing; Basin uses carved wash)
      { kind: 'courtyard', x: 464, y: 240, rx: 48, ry: 24, rotation: 0 },
      { kind: 'courtyard', x: 844, y: 504, rx: 50, ry: 28, rotation: 0.06 },
      { kind: 'courtyard', x: 1088, y: 224, rx: 44, ry: 22, rotation: 0 },
      // Primary Expedition Route: clearly readable compacted-sandstone spine from Wayfarer ramp to NE Conduit (Review §3)
      {
        kind: 'spline',
        width: 56,
        points: [
          { x: 238, y: 526 },
          { x: 368, y: 534 },
          { x: 492, y: 504 },
          { x: 616, y: 492 },
          { x: 734, y: 512 },
          { x: 842, y: 502 },
          { x: 944, y: 468 },
          { x: 974, y: 358 },
          { x: 956, y: 252 },
          { x: 1020, y: 220 },
          { x: 1094, y: 224 },
        ],
      },
      // Narrowing Observatory Pass Approach (constrained rocky mountain entrance, Review §3 & §6)
      {
        kind: 'spline',
        width: 36,
        points: [
          { x: 1094, y: 224 },
          { x: 1184, y: 220 },
          { x: 1272, y: 220 },
          { x: 1354, y: 224 },
        ],
      },
      // North Spire Survey Branch (narrower secondary footpath between West Mesa & Red Butte, Review §3)
      {
        kind: 'spline',
        width: 28,
        points: [
          { x: 476, y: 506 },
          { x: 446, y: 422 },
          { x: 478, y: 332 },
          { x: 464, y: 244 },
        ],
      },
    ],
    groundTexture: { assetId: 'art.canyon-v3-ground', tileSize: 256, opacity: 0.98 },
    pathTexture: { assetId: 'art.canyon-v3-trail', tileSize: 256, opacity: 0.88 },
  },
  objects: [
    // Perimeter collision bounds: concealed by sweeping asymmetric escarpments; colliders unchanged.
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
    // ── FIVE B1 MAJOR GEOLOGICAL FORMATIONS (colliders 100% preserved, distinct silhouettes) ──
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
    // ── WAYFARER INFORMAL EXPEDITION CLEARING (soft non-circular sediment + leg marks + expedition ship, Review §7) ──
    {
      id: 'canyon-wayfarer',
      position: { x: 112, y: 512 },
      visuals: [
        {
          assetId: 'art.canyon-v3-clearing',
          displaySize: { width: 280, height: 120 },
          origin: { x: 0.5, y: 0.5 },
          offset: { x: 102, y: 12 },
          layer: 'ground-detail',
          opacity: 0.88,
        },
        {
          assetId: 'art.canyon-v2-leg-marks',
          displaySize: { width: 224, height: 96 },
          origin: { x: 0.5, y: 0.5 },
          offset: { x: 104, y: 16 },
          layer: 'ground-detail',
          opacity: 0.8,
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
    // ── THREE BESPOKE B9.08 HIGH-CONTRAST SURVEY ANTENNA RIGS WITH LIVE STATE-BOUND FLAGS ──
    {
      id: 'survey-post-north',
      position: { x: 464, y: 224 },
      visuals: [
        { assetId: 'art.canyon-v4-rig-yagi', displaySize: { width: 116, height: 128 }, origin: { x: 0.5, y: 0.94 }, offset: { x: 6, y: -4 } },
        {
          assetId: 'art.canyon-flag-unsampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: 62, y: -4 },
          visibleWhen: { key: 'survey-post-sampled', arg: 'survey-post-north', equals: false },
        },
        {
          assetId: 'art.canyon-flag-sampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: 62, y: -4 },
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
        description: 'Directional Yagi survey rig sheltered beneath the northern sandstone arch.',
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
        { assetId: 'art.canyon-v4-rig-loop', displaySize: { width: 116, height: 124 }, origin: { x: 0.5, y: 0.94 }, offset: { x: 20, y: -4 } },
        {
          assetId: 'art.canyon-flag-unsampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: -50, y: -6 },
          visibleWhen: { key: 'survey-post-sampled', arg: 'survey-post-ridge', equals: false },
        },
        {
          assetId: 'art.canyon-flag-sampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: -50, y: -6 },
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
        description: 'Exposed cross-loop open-bearing direction finder with clear sightlines across the canyon.',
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
        { assetId: 'art.canyon-v4-rig-solar', displaySize: { width: 116, height: 128 }, origin: { x: 0.5, y: 0.94 }, offset: { x: 4, y: 12 } },
        {
          assetId: 'art.canyon-flag-unsampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: 62, y: 12 },
          visibleWhen: { key: 'survey-post-sampled', arg: 'survey-post-basin', equals: false },
        },
        {
          assetId: 'art.canyon-flag-sampled',
          displaySize: { width: 30, height: 52 },
          origin: { x: 0.5, y: 0.94 },
          offset: { x: 62, y: 12 },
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
        description: 'Rugged solar-powered telemetry antenna tucked against the South Rim beside a carved dry wash.',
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
    // ── B4 OBSERVATORY PASS TRAILHEAD (recessed between purpose-built B9.06 opposing canyon walls) ──
    {
      id: 'canyon-observatory-gate',
      position: { x: 1360, y: 224 },
      visuals: [
        {
          assetId: 'art.canyon-pass-locked',
          displaySize: { width: 192, height: 144 },
          origin: { x: 0.5, y: 0.82 },
          offset: { x: 14, y: 18 },
          visibleWhen: { key: 'cable-found', equals: false },
        },
        {
          assetId: 'art.canyon-pass-active',
          displaySize: { width: 192, height: 144 },
          origin: { x: 0.5, y: 0.82 },
          offset: { x: 14, y: 18 },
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
    ...CANYON_GEOLOGY_V4,
    ...CANYON_DRESSING_V4,
  ],
  transitions: [
    { id: 'canyon-wayfarer-to-ranch', region: { x: 168, y: 456, width: 48, height: 48 }, destinationMapId: 'ranch', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-wayfarer' },
    { id: 'canyon-wayfarer-to-observatory', region: { x: 168, y: 456, width: 48, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-wayfarer' },
    { id: 'canyon-observatory-gate-to-observatory', region: { x: 1304, y: 200, width: 80, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-observatory-gate' },
  ],
} satisfies WorldMapInput;
