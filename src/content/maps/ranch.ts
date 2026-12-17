// GUG-010 / GUG-037 / V2 Ranch Composition:
// Object positions are ground-contact points; all offsets are relative to them.
// All approved V1 building footprints, colliders, and interaction anchors are preserved intact;
// V2 adds organic footpaths, functional districts, natural desert clusters, and environmental dressing.
import { LOCATION_GEOMETRY } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput, type WorldObjectInput } from '../../world/index.ts';
import { ranchFence } from './ranchFence.ts';

const GEO = LOCATION_GEOMETRY.ranch;

/** Shared registration for the R9 mast layers: the base's ground contact, 97.5% down the canvas. */
const MAST_LAYER = { displaySize: { width: 90, height: 166 }, origin: { x: 0.48, y: 0.975 } } as const;

/** Shorthand for decorative V2 dressing props (no colliders, so walkability is unchanged). */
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

/** V2 environmental dressing organised by functional district & natural desert clusters. */
const RANCH_V2_DRESSING: WorldObjectInput[] = [
  // ── 1. CENTRAL COURTYARD (gathering point, Scout's bowl, bench, warm lantern) ──
  prop('ranch-courtyard-bench', 548, 480, 'art.kit-bench', 76, 25),
  prop('ranch-scout-bowl', 534, 526, 'art.kit-scout-bowl', 44, 22),
  prop('ranch-courtyard-lantern', 676, 498, 'art.kit-courtyard-lantern', 24, 33),
  prop('ranch-courtyard-patch', 654, 578, 'art.kit-ground-patch-a', 62, 18, { layer: 'ground-detail', originY: 0.5 }),

  // ── 2. HOMESTEAD (cabin porch supplies, ironwood shade seating, wired solar array) ──
  prop('ranch-porch-crates', 436, 288, 'art.kit-crates-pair', 46, 27),
  prop('ranch-porch-table', 796, 326, 'art.kit-work-table', 62, 25),
  prop('ranch-shade-bench', 852, 466, 'art.kit-bench', 76, 25),
  prop('ranch-solar-cable', 794, 274, 'art.kit-cable-run-b', 78, 20, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-solar-elec', 764, 266, 'art.kit-elec-box', 30, 48),
  prop('ranch-porch-grass-w', 462, 314, 'art.kit-grass-tuft-a', 28, 23),
  prop('ranch-porch-grass-e', 754, 314, 'art.kit-grass-tuft-b', 26, 27),

  // ── 3. RADIO YARD (cable runs from mast to cabin, equipment boxes, test bench, reels) ──
  prop('ranch-radio-cable-1', 308, 262, 'art.kit-cable-run-a', 96, 22, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-radio-cable-2', 394, 276, 'art.kit-cable-run-b', 78, 20, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-radio-cable-3', 466, 294, 'art.kit-cable-run-corner', 104, 27, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-radio-elec', 178, 262, 'art.kit-elec-box', 30, 48),
  prop('ranch-radio-sensor', 162, 206, 'art.kit-sensor-post', 24, 58),
  prop('ranch-radio-dish', 332, 178, 'art.kit-ground-dish', 38, 58),
  prop('ranch-radio-bench', 348, 232, 'art.kit-radio-bench', 62, 39),
  prop('ranch-radio-reel', 290, 296, 'art.kit-cable-reel-a', 44, 34),
  prop('ranch-radio-coil', 252, 310, 'art.kit-cable-coil', 34, 20, { layer: 'ground-detail', originY: 0.65 }),

  // ── 4. GROWING YARD (tomatoes, greens, sage & succulent beds, water storage, tools) ──
  prop('ranch-bed-tomatoes', 142, 628, 'art.kit-bed-tomatoes', 72, 35),
  prop('ranch-bed-greens', 220, 654, 'art.kit-bed-greens', 68, 34),
  prop('ranch-bed-sage', 144, 412, 'art.kit-bed-sage', 62, 37),
  prop('ranch-bed-succulents', 226, 404, 'art.kit-bed-succulents', 64, 30),
  prop('ranch-garden-barrels', 108, 566, 'art.kit-fuel-barrels', 52, 34),
  prop('ranch-garden-tools', 284, 548, 'art.kit-toolbox-open', 30, 21),
  prop('ranch-garden-grass-1', 106, 636, 'art.kit-grass-tuft-a', 28, 23),
  prop('ranch-garden-grass-2', 268, 656, 'art.kit-grass-tuft-b', 26, 27),

  // ── 5. MAINTENANCE YARD (crates, cable spools, tool chest, gas tanks, spare parts) ──
  prop('ranch-maint-chest', 442, 720, 'art.kit-tool-chest', 48, 36),
  prop('ranch-maint-rack', 208, 728, 'art.kit-storage-rack', 40, 40),
  prop('ranch-maint-tanks', 204, 826, 'art.kit-gas-tanks', 32, 41),
  prop('ranch-maint-spool', 466, 822, 'art.kit-cable-reel-spool', 54, 27),
  prop('ranch-maint-parts', 396, 860, 'art.kit-parts-crate', 38, 29),
  prop('ranch-maint-crates', 252, 864, 'art.kit-crates-stack', 52, 28),
  prop('ranch-maint-cart', 332, 864, 'art.kit-service-cart', 42, 37),
  prop('ranch-maint-box', 488, 782, 'art.kit-toolbox-closed', 32, 19),

  // ── 6. FLIGHT OPERATIONS (landing lights, windsock, weather post, cargo, fuel barrels) ──
  prop('ranch-pad-light-nw', 880, 536, 'art.kit-light-beacon', 26, 33),
  prop('ranch-pad-light-ne', 1178, 536, 'art.kit-light-beacon', 26, 33),
  prop('ranch-pad-light-sw', 884, 650, 'art.kit-light-dome', 26, 13, { layer: 'ground-detail', originY: 0.6 }),
  prop('ranch-pad-light-se', 1174, 650, 'art.kit-light-dome', 26, 13, { layer: 'ground-detail', originY: 0.6 }),
  prop('ranch-pad-light-ramp', 954, 646, 'art.kit-light-amber', 24, 18),
  prop('ranch-windsock', 1172, 466, 'art.kit-windsock', 42, 59),
  prop('ranch-weather-post', 1120, 452, 'art.kit-weather-post', 30, 46),
  prop('ranch-flight-cargo', 922, 678, 'art.kit-crates-tarp', 54, 33),
  prop('ranch-flight-barrels', 1126, 682, 'art.kit-fuel-barrels', 52, 34),
  prop('ranch-flight-jerry', 1176, 672, 'art.kit-crates-tall', 40, 27),
  prop('ranch-flight-reel', 886, 604, 'art.kit-cable-reel-b', 44, 34),

  // ── 7. SOUTHERN ARRIVAL GATE & WEATHERED RANCH SIGN ──
  prop('ranch-entrance-gate', 622, 922, 'art.kit-ranch-gate', 196, 72, { originY: 0.92 }),
  prop('ranch-entrance-sign', 762, 888, 'art.kit-ranch-sign', 118, 53),
  prop('ranch-gate-rock-w', 514, 896, 'art.kit-rock-agave', 48, 27),
  prop('ranch-gate-grass-e', 704, 896, 'art.kit-grass-wide', 42, 27),

  // ── 8. NATURAL DESERT CLUSTERS (grouped pockets with open breathing room between them) ──
  // NW Mesa Pocket
  prop('ranch-nw-rock', 112, 166, 'art.kit-rock-scatter-b', 58, 28),
  prop('ranch-nw-shrub', 94, 212, 'art.kit-desert-shrub-b', 34, 35),
  prop('ranch-nw-grass', 152, 164, 'art.kit-grass-wide', 42, 27),
  // NE Outcrop Pocket (framing ranch-rock-ne)
  prop('ranch-ne-rock-2', 1074, 224, 'art.kit-rock-scatter-a', 64, 32),
  prop('ranch-ne-agave', 954, 218, 'art.kit-rock-agave', 48, 27),
  prop('ranch-ne-grass-1', 1034, 232, 'art.kit-grass-tuft-a', 28, 23),
  prop('ranch-ne-grass-2', 1132, 212, 'art.kit-grass-tuft-b', 26, 27),
  prop('ranch-ne-patch', 986, 244, 'art.kit-ground-patch-b', 68, 19, { layer: 'ground-detail', originY: 0.5 }),
  // SW Scrub Pocket
  prop('ranch-sw-rock', 112, 838, 'art.kit-rock-scatter-c', 52, 30),
  prop('ranch-sw-shrub', 162, 858, 'art.kit-desert-shrub-a', 44, 39),
  prop('ranch-sw-grass', 142, 790, 'art.kit-grass-wide', 42, 27),
  // SE Tall-Outcrop Pocket (framing ranch-rock-se)
  prop('ranch-se-rock-2', 996, 834, 'art.kit-rock-scatter-b', 58, 28, { flipX: true }),
  prop('ranch-se-agave', 874, 836, 'art.kit-rock-agave', 48, 27),
  prop('ranch-se-grass-1', 946, 846, 'art.kit-grass-wide', 42, 27),
  prop('ranch-se-grass-2', 1054, 822, 'art.kit-grass-tuft-a', 28, 23),
  prop('ranch-se-patch', 1026, 858, 'art.kit-ground-patch-a', 62, 18, { layer: 'ground-detail', originY: 0.5 }),
];

export const RANCH_MAP = {
  id: 'ranch',
  name: 'Standing Wave Ranch',
  regionLabel: 'Standing Wave Territory · Homestead',
  ambientDescription:
    'A lived-in desert homestead arranged around a cozy worn-dirt courtyard with Scout’s water bowl, connecting organic footpaths to the radio cabin porch, northwest radio yard, west growing yard, southwest maintenance workshop, east Wayfarer flight pad, and southern timber arrival gate.',
  // Bounds and default spawn are owned by the domain (single source of truth).
  bounds: { width: GEO.widthPx, height: GEO.heightPx },
  spawns: [{ id: 'default', purpose: 'default', position: GEO.spawn }],
  terrain: {
    palette: { ground: '#D8B98E', groundAlt: '#CCA97C', path: '#C08A5E', cliff: '#8C442E', accent: '#929F87' },
    // Fallback rectangles kept compact; V2 organicPaths takes visual precedence on ranch.
    paths: [
      { x: 528, y: 484, width: 160, height: 112 },
    ],
    organicPaths: [
      // Cozy central ranch courtyard & porch apron
      { kind: 'courtyard', x: 608, y: 534, rx: 86, ry: 58, rotation: -0.06 },
      { kind: 'courtyard', x: 610, y: 326, rx: 108, ry: 34, rotation: 0 },
      // Primary footpath: Courtyard -> Cabin Porch (Radio & Locker)
      {
        kind: 'spline',
        width: 68,
        points: [
          { x: 608, y: 524 },
          { x: 602, y: 432 },
          { x: 612, y: 332 },
        ],
      },
      // Primary footpath: Courtyard -> Wayfarer Boarding Ramp (gently skirts Ironwood tree)
      {
        kind: 'spline',
        width: 66,
        points: [
          { x: 656, y: 542 },
          { x: 760, y: 552 },
          { x: 874, y: 586 },
          { x: 998, y: 626 },
        ],
      },
      // Primary footpath: Courtyard -> Frontier Workshop Maintenance Yard
      {
        kind: 'spline',
        width: 62,
        points: [
          { x: 582, y: 562 },
          { x: 534, y: 642 },
          { x: 482, y: 726 },
          { x: 452, y: 760 },
        ],
      },
      // Primary arrival trail: Southern Ranch Gate -> Central Courtyard
      {
        kind: 'spline',
        width: 66,
        points: [
          { x: 622, y: 906 },
          { x: 618, y: 760 },
          { x: 606, y: 648 },
          { x: 608, y: 558 },
        ],
      },
      // Secondary garden footpath: Courtyard -> Sun-Dome Greenhouse Door
      {
        kind: 'spline',
        width: 44,
        points: [
          { x: 544, y: 538 },
          { x: 422, y: 554 },
          { x: 322, y: 584 },
          { x: 248, y: 594 },
        ],
      },
      // Secondary utility footpath: Cabin Porch -> Standing Wave Radio Yard
      {
        kind: 'spline',
        width: 40,
        points: [
          { x: 518, y: 322 },
          { x: 426, y: 312 },
          { x: 344, y: 284 },
          { x: 304, y: 256 },
        ],
      },
    ],
    groundTexture: { assetId: 'art.ground-sand', tileSize: 256, opacity: 0.6 },
    pathTexture: { assetId: 'art.path-dirt', tileSize: 256, opacity: 0.9 },
  },
  objects: [
    {
      id: 'ranch-wall-n',
      position: { x: 640, y: 64 },
      // GUG-037: drawn by the R11 fence (ranchFence.ts); the band keeps its collider.
      colliders: [{ id: 'ranch-wall-n', kind: 'rectangle', offset: { x: -640, y: -64 }, width: 1280, height: 64 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'ranch-wall-s',
      position: { x: 640, y: 960 },
      // GUG-037: drawn by the R11 fence (ranchFence.ts); the band keeps its collider.
      colliders: [{ id: 'ranch-wall-s', kind: 'rectangle', offset: { x: -640, y: -64 }, width: 1280, height: 64 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'ranch-wall-w',
      position: { x: 32, y: 896 },
      // GUG-037: drawn by the R11 fence (ranchFence.ts); the band keeps its collider.
      colliders: [{ id: 'ranch-wall-w', kind: 'rectangle', offset: { x: -32, y: -832 }, width: 64, height: 832 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'ranch-wall-e',
      position: { x: 1248, y: 896 },
      // GUG-037: drawn by the R11 fence (ranchFence.ts); the band keeps its collider.
      colliders: [{ id: 'ranch-wall-e', kind: 'rectangle', offset: { x: -32, y: -832 }, width: 64, height: 832 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'ranch-cabin',
      position: { x: 608, y: 288 },
      visuals: [
        // GUG-037 (R4): the porch piers touch the ground 95.8% of the way down the image.
        { assetId: 'art.ranch-cabin', displaySize: { width: 320, height: 212 }, origin: { x: 0.5, y: 0.958 } },
      ],
      colliders: [{ id: 'ranch-cabin', kind: 'rectangle', offset: { x: -160, y: -160 }, width: 320, height: 160 }],
    },
    {
      id: 'ranch-greenhouse',
      position: { x: 200, y: 560 },
      visuals: [
        // GUG-037 (R8): the dome spans the 144-wide footprint; water tank overhangs left.
        { assetId: 'art.greenhouse', displaySize: { width: 176, height: 122 }, origin: { x: 0.547, y: 0.963 } },
      ],
      colliders: [{ id: 'ranch-greenhouse-body', kind: 'rectangle', offset: { x: -72, y: -144 }, width: 144, height: 144 }],
      interaction: {
        interactionId: 'ranch-greenhouse',
        kind: 'greenhouse',
        name: 'Sun-Dome Greenhouse',
        actionLabel: 'Inspect Greenhouse',
        description: 'Glass geodesic dome filled with hardy desert sage and tomatoes.',
        focus: { x: 44, y: 16 },
        anchors: [{ id: 'approach', position: { x: 44, y: 32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-workshop',
      position: { x: 320, y: 832 },
      visuals: [
        // GUG-037 (R7): 230 wide over the 192 footprint.
        { assetId: 'art.workshop', displaySize: { width: 230, height: 110 }, origin: { x: 0.483, y: 0.967 } },
      ],
      colliders: [{ id: 'ranch-workshop-body', kind: 'rectangle', offset: { x: -96, y: -128 }, width: 192, height: 128 }],
      interaction: {
        interactionId: 'ranch-workshop',
        kind: 'workshop',
        name: 'Frontier Workshop',
        actionLabel: 'Use Workshop Bench',
        description: 'Workbench for receiver upgrades and ranch antenna pennant customization.',
        focus: { x: 112, y: -80 },
        anchors: [{ id: 'approach', position: { x: 136, y: -80 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-antenna',
      position: { x: 232, y: 256 },
      visuals: [
        { assetId: 'art.mast-basic', ...MAST_LAYER, visibleWhen: { key: 'upgrade-installed', equals: false } },
        { assetId: 'art.mast-upgraded', ...MAST_LAYER, visibleWhen: { key: 'upgrade-installed', equals: true } },
        { assetId: 'art.pennant-rust', ...MAST_LAYER, visibleWhen: { key: 'pennant', equals: 'rust' } },
        { assetId: 'art.pennant-sage', ...MAST_LAYER, visibleWhen: { key: 'pennant', equals: 'sage' } },
        { assetId: 'art.pennant-gold', ...MAST_LAYER, visibleWhen: { key: 'pennant', equals: 'gold' } },
      ],
      colliders: [{ id: 'ranch-antenna-base', kind: 'rectangle', offset: { x: -40, y: -80 }, width: 80, height: 80 }],
      stateBindings: [{ key: 'pennant', target: 'visual' }, { key: 'upgrade-installed', target: 'visual' }],
      interaction: {
        interactionId: 'ranch-antenna',
        kind: 'antenna',
        name: 'Standing Wave Mast',
        actionLabel: 'Inspect Radio Mast',
        description: 'Tall desert radio mast flying your chosen homestead pennant.',
        focus: { x: 56, y: -24 },
        anchors: [{ id: 'approach', position: { x: 80, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-wayfarer',
      position: { x: 1050, y: 600 },
      visuals: [
        { assetId: 'art.wayfarer-ship', displaySize: { width: 328, height: 226 }, origin: { x: 0.5, y: 0.965 } },
        { assetId: 'art.landing-pad', displaySize: { width: 310, height: 130 }, origin: { x: 0.5, y: 0.5 }, offset: { x: -23, y: -14 }, layer: 'ground-detail' },
      ],
      colliders: [{ id: 'ranch-ship-hull', kind: 'rectangle', offset: { x: -150, y: -88 }, width: 260, height: 80 }],
      interaction: {
        interactionId: 'ranch-wayfarer',
        kind: 'wayfarer',
        name: 'Wayfarer Landing Pad',
        actionLabel: 'Open Wayfarer Navigation',
        description: 'Your battered frontier hopper, fueled and ready for short sector hops.',
        focus: { x: -48, y: 6 },
        anchors: [{ id: 'approach', position: { x: -48, y: 28 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-rock-ne',
      position: { x: 1008, y: 208 },
      visuals: [
        { assetId: 'art.outcrop-low', displaySize: { width: 108, height: 42 }, origin: { x: 0.5, y: 0.976 } },
      ],
      colliders: [{ id: 'ranch-rock-ne', kind: 'rectangle', offset: { x: -48, y: -64 }, width: 96, height: 64 }],
    },
    {
      id: 'ranch-rock-se',
      position: { x: 920, y: 816 },
      visuals: [
        { assetId: 'art.outcrop-tall', displaySize: { width: 132, height: 74 }, origin: { x: 0.5, y: 0.973 } },
      ],
      colliders: [{ id: 'ranch-rock-se', kind: 'rectangle', offset: { x: -56, y: -64 }, width: 112, height: 64 }],
    },
    {
      id: 'ranch-radio',
      position: { x: 536, y: 304 },
      interaction: {
        interactionId: 'ranch-radio',
        kind: 'radio',
        name: 'Ranch Radio Console',
        actionLabel: 'Use Radio Console',
        description: 'Analog shortwave receiver humming on the cabin porch.',
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: 32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-locker',
      position: { x: 684, y: 304 },
      interaction: {
        interactionId: 'ranch-locker',
        kind: 'locker',
        name: 'Ranch Supply Locker',
        actionLabel: 'Open Supply Locker',
        description: 'Weathered steel locker stocked with field repair gear and spare fuses.',
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: 32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    // Desert vegetation regrouped into natural pockets (no isolated grid spacing)
    {
      id: 'ranch-tree-1',
      position: { x: 118, y: 146 },
      visuals: [{ assetId: 'art.yucca-a', displaySize: { width: 65, height: 81 }, origin: { x: 0.555, y: 0.985 } }],
    },
    {
      id: 'ranch-tree-2',
      position: { x: 938, y: 186 },
      visuals: [{ assetId: 'art.yucca-c', displaySize: { width: 68, height: 88 }, origin: { x: 0.34, y: 0.985 } }],
    },
    {
      id: 'ranch-tree-3',
      position: { x: 122, y: 804 },
      visuals: [{ assetId: 'art.yucca-b', displaySize: { width: 78, height: 90 }, origin: { x: 0.44, y: 0.985 } }],
    },
    {
      id: 'ranch-tree-4',
      position: { x: 1034, y: 810 },
      visuals: [{ assetId: 'art.yucca-a', displaySize: { width: 65, height: 81 }, origin: { x: 0.445, y: 0.985 }, flipX: true }],
    },
    {
      id: 'ranch-solar-1',
      position: { x: 846, y: 278 },
      visuals: [{ assetId: 'art.solar-panel', displaySize: { width: 64, height: 42 }, origin: { x: 0.5, y: 0.98 } }],
    },
    {
      id: 'ranch-lamp-w',
      position: { x: 448, y: 330 },
      visuals: [{ assetId: 'art.lamp-post', displaySize: { width: 20, height: 64 }, origin: { x: 0.74, y: 1 } }],
    },
    {
      id: 'ranch-lamp-e',
      position: { x: 850, y: 616 },
      visuals: [{ assetId: 'art.lamp-post', displaySize: { width: 20, height: 64 }, origin: { x: 0.74, y: 1 } }],
    },
    {
      id: 'ranch-barrel',
      position: { x: 778, y: 294 },
      visuals: [{ assetId: 'art.water-barrel', displaySize: { width: 24, height: 34 } }],
    },
    {
      id: 'ranch-ironwood',
      position: { x: 880, y: 440 },
      visuals: [{ assetId: 'art.ironwood-trunk', displaySize: { width: 192, height: 174 }, origin: { x: 0.5, y: 0.895 } }],
      colliders: [{ id: 'ranch-ironwood-trunk', kind: 'rectangle', offset: { x: -12, y: -10 }, width: 24, height: 10 }],
      occlusion: [
        {
          id: 'ranch-ironwood-canopy',
          visual: { assetId: 'art.ironwood-canopy', displaySize: { width: 192, height: 174 }, origin: { x: 0.5, y: 0.895 } },
          region: { id: 'ranch-ironwood-canopy-region', kind: 'rectangle', offset: { x: -88, y: -112 }, width: 176, height: 84 },
          behavior: 'fade-when-actor-behind',
          minimumOpacity: 0.45,
        },
      ],
    },
    {
      id: 'ranch-cactus-1',
      position: { x: 896, y: 848 },
      visuals: [{ assetId: 'art.barrel-cactus-red', displaySize: { width: 46, height: 40 }, origin: { x: 0.5, y: 0.98 } }],
    },
    {
      id: 'ranch-cactus-2',
      position: { x: 162, y: 144 },
      visuals: [{ assetId: 'art.barrel-cactus-gold', displaySize: { width: 40, height: 39 }, origin: { x: 0.5, y: 0.98 } }],
    },
    {
      id: 'ranch-shrub-1',
      position: { x: 1084, y: 842 },
      visuals: [{ assetId: 'art.sage-shrub-tall', displaySize: { width: 55, height: 40 }, origin: { x: 0.5, y: 0.98 } }],
    },
    {
      id: 'ranch-shrub-2',
      position: { x: 1126, y: 204 },
      visuals: [{ assetId: 'art.sage-shrub-low', displaySize: { width: 58, height: 32 }, origin: { x: 0.5, y: 0.98 } }],
    },
    ...RANCH_V2_DRESSING,
    ...ranchFence(),
  ],
  transitions: [
    { id: 'ranch-wayfarer-to-canyon', region: { x: 978, y: 604, width: 48, height: 48 }, destinationMapId: 'canyon', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'ranch-wayfarer' },
    { id: 'ranch-wayfarer-to-observatory', region: { x: 978, y: 604, width: 48, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'ranch-wayfarer' },
  ],
} satisfies WorldMapInput;
