// GUG-010: generated from the v1.0 map definitions, then maintained by hand.
// Object positions are ground-contact points; all offsets are relative to them.
import { LOCATION_GEOMETRY } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput } from '../../world/index.ts';

const GEO = LOCATION_GEOMETRY.ranch;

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
  },
  objects: [
    {
      id: 'ranch-wall-n',
      position: { x: 640, y: 64 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 1280, height: 64 } },
      ],
      colliders: [{ id: 'ranch-wall-n', kind: 'rectangle', offset: { x: -640, y: -64 }, width: 1280, height: 64 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'ranch-wall-s',
      position: { x: 640, y: 960 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 1280, height: 64 } },
      ],
      colliders: [{ id: 'ranch-wall-s', kind: 'rectangle', offset: { x: -640, y: -64 }, width: 1280, height: 64 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'ranch-wall-w',
      position: { x: 32, y: 896 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 64, height: 832 } },
      ],
      colliders: [{ id: 'ranch-wall-w', kind: 'rectangle', offset: { x: -32, y: -832 }, width: 64, height: 832 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'ranch-wall-e',
      position: { x: 1248, y: 896 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 64, height: 832 } },
      ],
      colliders: [{ id: 'ranch-wall-e', kind: 'rectangle', offset: { x: -32, y: -832 }, width: 64, height: 832 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'ranch-cabin',
      label: "Ranch Cabin",
      position: { x: 608, y: 288 },
      visuals: [
        { assetId: 'placeholder.cabin', displaySize: { width: 320, height: 160 } },
      ],
      colliders: [{ id: 'ranch-cabin', kind: 'rectangle', offset: { x: -160, y: -160 }, width: 320, height: 160 }],
    },
    {
      id: 'ranch-greenhouse',
      label: "Greenhouse",
      position: { x: 200, y: 560 },
      visuals: [
        { assetId: 'placeholder.greenhouse', displaySize: { width: 144, height: 144 } },
      ],
      colliders: [{ id: 'ranch-greenhouse-body', kind: 'rectangle', offset: { x: -72, y: -144 }, width: 144, height: 144 }],
      interaction: {
        interactionId: 'ranch-greenhouse',
        kind: 'greenhouse',
        name: "Sun-Dome Greenhouse",
        actionLabel: "Inspect Greenhouse",
        description: "Glass geodesic dome filled with hardy desert sage and tomatoes.",
        focus: { x: 88, y: -64 },
        anchors: [{ id: 'approach', position: { x: 112, y: -64 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-workshop',
      label: "Workshop",
      position: { x: 320, y: 832 },
      visuals: [
        { assetId: 'placeholder.structure', displaySize: { width: 192, height: 128 } },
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
      visuals: [
        { assetId: 'placeholder.structure', displaySize: { width: 80, height: 80 } },
        { assetId: 'placeholder.antenna-mast', displaySize: { width: 88, height: 128 }, offset: { x: 0, y: 6 } },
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
      label: "Wayfarer",
      position: { x: 1096, y: 608 },
      visuals: [
        { assetId: 'placeholder.wayfarer-ship', displaySize: { width: 144, height: 192 } },
        { assetId: 'placeholder.landing-pad', displaySize: { width: 176, height: 224 }, offset: { x: 0, y: 16 }, layer: 'ground-detail' },
      ],
      colliders: [{ id: 'ranch-ship-hull', kind: 'rectangle', offset: { x: -72, y: -192 }, width: 144, height: 192 }],
      interaction: {
        interactionId: 'ranch-wayfarer',
        kind: 'wayfarer',
        name: "Wayfarer Landing Pad",
        actionLabel: "Open Wayfarer Navigation",
        description: "Your battered frontier hopper, fueled and ready for short sector hops.",
        focus: { x: -100, y: -96 },
        anchors: [{ id: 'approach', position: { x: -128, y: -96 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'ranch-rock-ne',
      position: { x: 1008, y: 208 },
      visuals: [
        { assetId: 'placeholder.mesa', displaySize: { width: 96, height: 64 } },
      ],
      colliders: [{ id: 'ranch-rock-ne', kind: 'rectangle', offset: { x: -48, y: -64 }, width: 96, height: 64 }],
    },
    {
      id: 'ranch-rock-se',
      position: { x: 920, y: 816 },
      visuals: [
        { assetId: 'placeholder.mesa', displaySize: { width: 112, height: 64 } },
      ],
      colliders: [{ id: 'ranch-rock-se', kind: 'rectangle', offset: { x: -56, y: -64 }, width: 112, height: 64 }],
    },
    {
      id: 'ranch-radio',
      position: { x: 560, y: 304 },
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
      position: { x: 704, y: 304 },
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
      visuals: [{ assetId: 'placeholder.joshua-tree', displaySize: { width: 44, height: 52 } }],
    },
    {
      id: 'ranch-tree-2',
      position: { x: 864, y: 188.6 },
      visuals: [{ assetId: 'placeholder.joshua-tree', displaySize: { width: 48.4, height: 57.2 } }],
    },
    {
      id: 'ranch-tree-3',
      position: { x: 144, y: 808.7 },
      visuals: [{ assetId: 'placeholder.joshua-tree', displaySize: { width: 41.8, height: 49.4 } }],
    },
    {
      id: 'ranch-tree-4',
      position: { x: 1088, y: 795.3 },
      visuals: [{ assetId: 'placeholder.joshua-tree', displaySize: { width: 46.2, height: 54.6 } }],
    },
    {
      id: 'ranch-solar-1',
      position: { x: 832, y: 292 },
      visuals: [{ assetId: 'placeholder.solar-array', displaySize: { width: 64, height: 40 } }],
    },
    {
      id: 'ranch-cactus-1',
      position: { x: 640, y: 799 },
      visuals: [{ assetId: 'placeholder.cactus', displaySize: { width: 24, height: 30 } }],
    },
    {
      id: 'ranch-cactus-2',
      position: { x: 352, y: 381.5 },
      visuals: [{ assetId: 'placeholder.cactus', displaySize: { width: 21.6, height: 27 } }],
    },
  ],
  transitions: [
    { id: 'ranch-wayfarer-to-canyon', region: { x: 944, y: 488, width: 48, height: 48 }, destinationMapId: 'canyon', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'ranch-wayfarer' },
    { id: 'ranch-wayfarer-to-observatory', region: { x: 944, y: 488, width: 48, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'ranch-wayfarer' },
  ],
} satisfies WorldMapInput;
