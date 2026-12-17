// GUG-010: generated from the v1.0 map definitions, then maintained by hand.
// Object positions are ground-contact points; all offsets are relative to them.
import { LOCATION_GEOMETRY } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput } from '../../world/index.ts';
import { ranchFence } from './ranchFence.ts';

const GEO = LOCATION_GEOMETRY.ranch;

/** Shared registration for the R9 mast layers: the base's ground contact, 97.5% down the canvas. */
const MAST_LAYER = { displaySize: { width: 90, height: 166 }, origin: { x: 0.48, y: 0.975 } } as const;

export const RANCH_MAP = {
  id: 'ranch',
  name: "Standing Wave Ranch",
  regionLabel: "Standing Wave Territory · Homestead",
  ambientDescription:
    "A sun-warmed desert homestead with a central red-dirt courtyard, radio cabin porch to the north, supply locker beside it, sun-dome greenhouse to the west, workshop to the southwest, radio mast to the northwest, and the Wayfarer landing pad to the east.",
  // Bounds and default spawn are owned by the domain (single source of truth).
  bounds: { width: GEO.widthPx, height: GEO.heightPx },
  spawns: [{ id: 'default', purpose: 'default', position: GEO.spawn }],
  terrain: {
    palette: { ground: '#D8B98E', groundAlt: '#CCA97C', path: '#C08A5E', cliff: '#8C442E', accent: '#929F87' },
    paths: [
      { x: 480, y: 448, width: 288, height: 192 },
      { x: 544, y: 320, width: 160, height: 140 },
      { x: 752, y: 480, width: 288, height: 96 },
      { x: 240, y: 480, width: 256, height: 96 },
      { x: 352, y: 608, width: 224, height: 160 },
      { x: 304, y: 272, width: 240, height: 80 },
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
      // No caption: the GUG-037 art reads as the cabin, and the porch hotspots are labelled.
      position: { x: 608, y: 288 },
      visuals: [
        // GUG-037 (R4): the porch piers touch the ground 95.8% of the way down the image.
        { assetId: 'art.ranch-cabin', displaySize: { width: 320, height: 212 }, origin: { x: 0.5, y: 0.958 } },
      ],
      colliders: [{ id: 'ranch-cabin', kind: 'rectangle', offset: { x: -160, y: -160 }, width: 320, height: 160 }],
    },
    {
      id: 'ranch-greenhouse',
      // No caption: the GUG-037 art reads as the greenhouse, and its hotspot is labelled.
      position: { x: 200, y: 560 },
      visuals: [
        // GUG-037 (R8): the dome spans the 144-wide footprint; the water tank overhangs on the
        // left. The dome is centred 54.7% across and its wall meets the ground 96.3% down.
        { assetId: 'art.greenhouse', displaySize: { width: 176, height: 122 }, origin: { x: 0.547, y: 0.963 } },
      ],
      colliders: [{ id: 'ranch-greenhouse-body', kind: 'rectangle', offset: { x: -72, y: -144 }, width: 144, height: 144 }],
      interaction: {
        interactionId: 'ranch-greenhouse',
        kind: 'greenhouse',
        name: "Sun-Dome Greenhouse",
        actionLabel: "Inspect Greenhouse",
        description: "Glass geodesic dome filled with hardy desert sage and tomatoes.",
        // GUG-037 (approved 2026-12-17): in front of the door on the dome's front face, at
        // (244, 592), instead of beside the east wall at (312, 496).
        focus: { x: 44, y: 16 },
        anchors: [{ id: 'approach', position: { x: 44, y: 32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-workshop',
      // No caption: the GUG-037 art reads as the workshop, and its hotspot is labelled.
      position: { x: 320, y: 832 },
      visuals: [
        // GUG-037 (R7): 230 wide over the 192 footprint (crates and plants overhang). The building
        // is centred 48.3% across, and its posts touch the ground 96.7% of the way down. The
        // player uses the bench from the open east end of the lean-to, so the hotspot is unchanged.
        { assetId: 'art.workshop', displaySize: { width: 230, height: 110 }, origin: { x: 0.483, y: 0.967 } },
      ],
      colliders: [{ id: 'ranch-workshop-body', kind: 'rectangle', offset: { x: -96, y: -128 }, width: 192, height: 128 }],
      interaction: {
        interactionId: 'ranch-workshop',
        kind: 'workshop',
        name: "Frontier Workshop",
        actionLabel: "Use Workshop Bench",
        description: "Workbench for receiver upgrades and ranch antenna pennant customization.",
        focus: { x: 112, y: -80 },
        anchors: [{ id: 'approach', position: { x: 136, y: -80 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-antenna',
      position: { x: 232, y: 256 },
      // GUG-037 (R9): five layers on one canvas. One mast (basic or upgraded) and one pennant are
      // visible at a time, chosen by state; the base sits on the 80 x 80 footprint.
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
        name: "Standing Wave Mast",
        actionLabel: "Inspect Radio Mast",
        description: "Tall desert radio mast flying your chosen homestead pennant.",
        focus: { x: 56, y: -24 },
        anchors: [{ id: 'approach', position: { x: 80, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-wayfarer',
      // No caption: the GUG-037 art reads as the ship, and its hotspot is labelled.
      // GUG-037 (R5, true scale, approved 2026-12-17): the hatch clears the cowgirl, so the ship is
      // cabin-sized. Moved 46 units west of v1.0's (1096, 608) to fit inside the east wall.
      // Position = the front landing feet's ground contact.
      position: { x: 1050, y: 600 },
      visuals: [
        { assetId: 'art.wayfarer-ship', displaySize: { width: 328, height: 226 }, origin: { x: 0.5, y: 0.965 } },
        // The pad is centred under the four landing feet, not under the image.
        { assetId: 'art.landing-pad', displaySize: { width: 310, height: 130 }, origin: { x: 0.5, y: 0.5 }, offset: { x: -23, y: -14 }, layer: 'ground-detail' },
      ],
      // Hull footprint between the landing feet. The ramp foot (-48, +6) stays outside it.
      colliders: [{ id: 'ranch-ship-hull', kind: 'rectangle', offset: { x: -150, y: -88 }, width: 260, height: 80 }],
      interaction: {
        interactionId: 'ranch-wayfarer',
        kind: 'wayfarer',
        name: "Wayfarer Landing Pad",
        actionLabel: "Open Wayfarer Navigation",
        description: "Your battered frontier hopper, fueled and ready for short sector hops.",
        // The foot of the boarding ramp.
        focus: { x: -48, y: 6 },
        anchors: [{ id: 'approach', position: { x: -48, y: 28 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-rock-ne',
      position: { x: 1008, y: 208 },
      visuals: [
        // GUG-037 (R10): the low outcrop, 108 wide over the 96-wide footprint.
        { assetId: 'art.outcrop-low', displaySize: { width: 108, height: 42 }, origin: { x: 0.5, y: 0.976 } },
      ],
      colliders: [{ id: 'ranch-rock-ne', kind: 'rectangle', offset: { x: -48, y: -64 }, width: 96, height: 64 }],
    },
    {
      id: 'ranch-rock-se',
      position: { x: 920, y: 816 },
      visuals: [
        // GUG-037 (R10): the tall outcrop, 132 wide over the 112-wide footprint.
        { assetId: 'art.outcrop-tall', displaySize: { width: 132, height: 74 }, origin: { x: 0.5, y: 0.973 } },
      ],
      colliders: [{ id: 'ranch-rock-se', kind: 'rectangle', offset: { x: -56, y: -64 }, width: 112, height: 64 }],
    },
    {
      id: 'ranch-radio',
      // GUG-037: x 560 → 536, in front of the console painted on the cabin porch.
      position: { x: 536, y: 304 },
      interaction: {
        interactionId: 'ranch-radio',
        kind: 'radio',
        name: "Ranch Radio Console",
        actionLabel: "Use Radio Console",
        description: "Analog shortwave receiver humming on the cabin porch.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: 32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-locker',
      // GUG-037: x 704 → 684, in front of the locker painted on the cabin porch.
      position: { x: 684, y: 304 },
      interaction: {
        interactionId: 'ranch-locker',
        kind: 'locker',
        name: "Ranch Supply Locker",
        actionLabel: "Open Supply Locker",
        description: "Weathered steel locker stocked with field repair gear and spare fuses.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: 32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-tree-1',
      position: { x: 128, y: 154 },
      visuals: [{ assetId: 'art.yucca-a', displaySize: { width: 65, height: 81 }, origin: { x: 0.555, y: 0.985 } }],
    },
    {
      id: 'ranch-tree-2',
      position: { x: 864, y: 188.6 },
      visuals: [{ assetId: 'art.yucca-c', displaySize: { width: 68, height: 88 }, origin: { x: 0.34, y: 0.985 } }],
    },
    {
      id: 'ranch-tree-3',
      position: { x: 144, y: 808.7 },
      visuals: [{ assetId: 'art.yucca-b', displaySize: { width: 78, height: 90 }, origin: { x: 0.44, y: 0.985 } }],
    },
    {
      id: 'ranch-tree-4',
      position: { x: 1088, y: 795.3 },
      visuals: [{ assetId: 'art.yucca-a', displaySize: { width: 65, height: 81 }, origin: { x: 0.445, y: 0.985 }, flipX: true }],
    },
    {
      id: 'ranch-solar-1',
      position: { x: 832, y: 292 },
      visuals: [{ assetId: 'art.solar-panel', displaySize: { width: 64, height: 42 }, origin: { x: 0.5, y: 0.98 } }],
    },
    // GUG-037 benchmark set dressing. Decoration only: no colliders, so walkability is unchanged.
    {
      id: 'ranch-lamp-w',
      position: { x: 448, y: 330 },
      visuals: [{ assetId: 'art.lamp-post', displaySize: { width: 20, height: 64 }, origin: { x: 0.74, y: 1 } }],
    },
    {
      id: 'ranch-lamp-e',
      position: { x: 846, y: 616 },
      visuals: [{ assetId: 'art.lamp-post', displaySize: { width: 20, height: 64 }, origin: { x: 0.74, y: 1 } }],
    },
    {
      id: 'ranch-barrel',
      position: { x: 786, y: 296 },
      visuals: [{ assetId: 'art.water-barrel', displaySize: { width: 24, height: 34 } }],
    },
    {
      // Shade tree in the east yard. Only the trunk blocks movement; the canopy fades when an
      // actor walks behind it. Trunk, canopy and origin share one canvas (R6).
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
      position: { x: 640, y: 799 },
      visuals: [{ assetId: 'art.barrel-cactus-red', displaySize: { width: 46, height: 40 }, origin: { x: 0.5, y: 0.98 } }],
    },
    {
      id: 'ranch-cactus-2',
      position: { x: 352, y: 381.5 },
      visuals: [{ assetId: 'art.barrel-cactus-gold', displaySize: { width: 40, height: 39 }, origin: { x: 0.5, y: 0.98 } }],
    },
    // GUG-037 (R12): sagebrush. Decoration only: no colliders.
    {
      id: 'ranch-shrub-1',
      position: { x: 760, y: 860 },
      visuals: [{ assetId: 'art.sage-shrub-tall', displaySize: { width: 55, height: 40 }, origin: { x: 0.5, y: 0.98 } }],
    },
    {
      id: 'ranch-shrub-2',
      position: { x: 1150, y: 340 },
      visuals: [{ assetId: 'art.sage-shrub-low', displaySize: { width: 58, height: 32 }, origin: { x: 0.5, y: 0.98 } }],
    },
    ...ranchFence(),
  ],
  transitions: [
    // GUG-037: regions follow the Wayfarer's new approach anchor (1002, 628).
    { id: 'ranch-wayfarer-to-canyon', region: { x: 978, y: 604, width: 48, height: 48 }, destinationMapId: 'canyon', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'ranch-wayfarer' },
    { id: 'ranch-wayfarer-to-observatory', region: { x: 978, y: 604, width: 48, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'ranch-wayfarer' },
  ],
} satisfies WorldMapInput;
