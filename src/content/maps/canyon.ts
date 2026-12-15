// GUG-010: generated from the v1.0 map definitions, then maintained by hand.
// Object positions are ground-contact points; all offsets are relative to them.
import { LOCATION_GEOMETRY } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput } from '../../world/index.ts';

const GEO = LOCATION_GEOMETRY.canyon;

export const CANYON_MAP = {
  id: 'canyon',
  name: "Redshift Badlands",
  regionLabel: "Redshift Territory · Canyon Expedition",
  ambientDescription:
    "Rust-red sandstone canyons etched with three survey post overlooks (North Spire, Ironwood Ridge, Dry Wash Basin), a Wayfarer landing zone to the west, and a buried conduit leading toward the northeast observatory pass.",
  // Bounds and default spawn are owned by the domain (single source of truth).
  bounds: { width: GEO.widthPx, height: GEO.heightPx },
  spawns: [{ id: 'default', purpose: 'default', position: GEO.spawn }],
  terrain: {
    palette: { ground: '#B96443', groundAlt: '#A85739', path: '#D2956A', cliff: '#6E2E20', accent: '#D6A050' },
    paths: [
      { x: 128, y: 464, width: 640, height: 96 },
      { x: 416, y: 208, width: 96, height: 288 },
      { x: 704, y: 448, width: 256, height: 112 },
      { x: 576, y: 544, width: 112, height: 288 },
      { x: 896, y: 208, width: 112, height: 288 },
      { x: 960, y: 176, width: 416, height: 96 },
    ],
  },
  objects: [
    {
      id: 'canyon-wall-n',
      position: { x: 768, y: 64 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 1536, height: 64 } },
      ],
      colliders: [{ id: 'canyon-wall-n', kind: 'rectangle', offset: { x: -768, y: -64 }, width: 1536, height: 64 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'canyon-wall-s',
      position: { x: 768, y: 1024 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 1536, height: 64 } },
      ],
      colliders: [{ id: 'canyon-wall-s', kind: 'rectangle', offset: { x: -768, y: -64 }, width: 1536, height: 64 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'canyon-wall-w',
      position: { x: 32, y: 960 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 64, height: 896 } },
      ],
      colliders: [{ id: 'canyon-wall-w', kind: 'rectangle', offset: { x: -32, y: -896 }, width: 64, height: 896 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'canyon-wall-e',
      position: { x: 1504, y: 960 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 64, height: 896 } },
      ],
      colliders: [{ id: 'canyon-wall-e', kind: 'rectangle', offset: { x: -32, y: -896 }, width: 64, height: 896 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'canyon-mesa-nw',
      label: "West Mesa",
      position: { x: 256, y: 368 },
      visuals: [
        { assetId: 'placeholder.mesa', displaySize: { width: 192, height: 224 } },
      ],
      colliders: [{ id: 'canyon-mesa-nw', kind: 'rectangle', offset: { x: -96, y: -224 }, width: 192, height: 224 }],
    },
    {
      id: 'canyon-mesa-nc',
      label: "Red Butte",
      position: { x: 712, y: 368 },
      visuals: [
        { assetId: 'placeholder.mesa', displaySize: { width: 208, height: 240 } },
      ],
      colliders: [{ id: 'canyon-mesa-nc', kind: 'rectangle', offset: { x: -104, y: -240 }, width: 208, height: 240 }],
    },
    {
      id: 'canyon-mesa-sw',
      label: "South Rim",
      position: { x: 352, y: 864 },
      visuals: [
        { assetId: 'placeholder.mesa', displaySize: { width: 256, height: 208 } },
      ],
      colliders: [{ id: 'canyon-mesa-sw', kind: 'rectangle', offset: { x: -128, y: -208 }, width: 256, height: 208 }],
    },
    {
      id: 'canyon-mesa-se',
      label: "Iron Wall",
      position: { x: 1056, y: 848 },
      visuals: [
        { assetId: 'placeholder.mesa', displaySize: { width: 448, height: 192 } },
      ],
      colliders: [{ id: 'canyon-mesa-se', kind: 'rectangle', offset: { x: -224, y: -192 }, width: 448, height: 192 }],
    },
    {
      id: 'canyon-mesa-e',
      label: "East Spire",
      position: { x: 1232, y: 560 },
      visuals: [
        { assetId: 'placeholder.mesa', displaySize: { width: 224, height: 208 } },
      ],
      colliders: [{ id: 'canyon-mesa-e', kind: 'rectangle', offset: { x: -112, y: -208 }, width: 224, height: 208 }],
    },
    {
      id: 'canyon-wayfarer',
      label: "Wayfarer",
      position: { x: 112, y: 512 },
      visuals: [
        { assetId: 'placeholder.wayfarer-ship', displaySize: { width: 64, height: 112 } },
        { assetId: 'placeholder.landing-pad', displaySize: { width: 96, height: 144 }, offset: { x: 0, y: 16 }, layer: 'ground-detail' },
      ],
      colliders: [{ id: 'canyon-ship', kind: 'rectangle', offset: { x: -32, y: -112 }, width: 64, height: 112 }],
      interaction: {
        interactionId: 'canyon-wayfarer',
        kind: 'wayfarer',
        name: "Wayfarer Landing Zone",
        actionLabel: "Open Wayfarer Navigation",
        description: "Return to Standing Wave Ranch or hop to unlocked destinations.",
        focus: { x: 48, y: -64 },
        anchors: [{ id: 'approach', position: { x: 80, y: -32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'survey-post-north',
      position: { x: 464, y: 224 },
      stateBindings: [{ key: 'survey-post-sampled', arg: 'survey-post-north', target: 'marker' }],
      interaction: {
        interactionId: 'survey-post-north',
        kind: 'survey-post',
        name: "North Spire Survey Post",
        actionLabel: "Sample North Spire Post",
        description: "Weathered amber survey tripod overlooking the northern sandstone arch.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: 32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
        postId: 'survey-post-north',
      },
    },
    {
      id: 'survey-post-ridge',
      position: { x: 848, y: 504 },
      stateBindings: [{ key: 'survey-post-sampled', arg: 'survey-post-ridge', target: 'marker' }],
      interaction: {
        interactionId: 'survey-post-ridge',
        kind: 'survey-post',
        name: "Ironwood Ridge Survey Post",
        actionLabel: "Sample Ironwood Ridge Post",
        description: "Central canyon survey marker humming softly with induced RF static.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: -32, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
        postId: 'survey-post-ridge',
      },
    },
    {
      id: 'survey-post-basin',
      position: { x: 632, y: 800 },
      stateBindings: [{ key: 'survey-post-sampled', arg: 'survey-post-basin', target: 'marker' }],
      interaction: {
        interactionId: 'survey-post-basin',
        kind: 'survey-post',
        name: "Dry Wash Basin Survey Post",
        actionLabel: "Sample Dry Wash Basin Post",
        description: "Southern basin survey post anchored beside an old dry creek bed.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: -32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
        postId: 'survey-post-basin',
      },
    },
    {
      id: 'canyon-buried-cable',
      position: { x: 1088, y: 224 },
      interaction: {
        interactionId: 'canyon-buried-cable',
        kind: 'buried-cable',
        name: "Buried Conduit Mound",
        actionLabel: "Investigate Buried Cable",
        description: "A braided metal conduit half-hidden in drifted rust silt along the northeast pass.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: -32, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'canyon-observatory-gate',
      position: { x: 1360, y: 224 },
      visuals: [{ assetId: 'placeholder.trailhead-gate', displaySize: { width: 34, height: 80 }, offset: { x: 1, y: 40 } }],
      stateBindings: [{ key: 'cable-found', target: 'visual' }],
      interaction: {
        interactionId: 'canyon-observatory-gate',
        kind: 'observatory-gate',
        name: "Observatory Pass Trailhead",
        actionLabel: "Ascend to Redshift Observatory",
        description: "Narrow sandstone switchback climbing up to the decommissioned observatory dome.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: -32, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'canyon-tree-1',
      position: { x: 352, y: 443.3 },
      visuals: [{ assetId: 'placeholder.joshua-tree', displaySize: { width: 46.2, height: 54.6 } }],
    },
    {
      id: 'canyon-tree-2',
      position: { x: 752, y: 634 },
      visuals: [{ assetId: 'placeholder.joshua-tree', displaySize: { width: 44, height: 52 } }],
    },
    {
      id: 'canyon-tree-3',
      position: { x: 1024, y: 408.7 },
      visuals: [{ assetId: 'placeholder.joshua-tree', displaySize: { width: 41.8, height: 49.4 } }],
    },
    {
      id: 'canyon-milestone-1',
      position: { x: 544, y: 476 },
      visuals: [{ assetId: 'placeholder.stone-block', displaySize: { width: 28, height: 24 } }],
    },
    {
      id: 'canyon-milestone-2',
      position: { x: 976, y: 220 },
      visuals: [{ assetId: 'placeholder.stone-block', displaySize: { width: 28, height: 24 } }],
    },
    {
      id: 'canyon-cactus-1',
      position: { x: 512, y: 735 },
      visuals: [{ assetId: 'placeholder.cactus', displaySize: { width: 24, height: 30 } }],
    },
    {
      id: 'canyon-boulder-1',
      position: { x: 1248, y: 300 },
      visuals: [{ assetId: 'placeholder.stone-block', displaySize: { width: 28, height: 24 } }],
    },
  ],
  transitions: [
    { id: 'canyon-wayfarer-to-ranch', region: { x: 168, y: 456, width: 48, height: 48 }, destinationMapId: 'ranch', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-wayfarer' },
    { id: 'canyon-wayfarer-to-observatory', region: { x: 168, y: 456, width: 48, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-wayfarer' },
    { id: 'canyon-observatory-gate-to-observatory', region: { x: 1304, y: 200, width: 80, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'canyon-observatory-gate' },
  ],
} satisfies WorldMapInput;
