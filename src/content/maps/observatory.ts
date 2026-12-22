// GUG-010: generated from the v1.0 map definitions, then maintained by hand.
// Object positions are ground-contact points; all offsets are relative to them.
import { locationGeometry } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput } from '../../world/index.ts';

const GEO = locationGeometry('observatory');

export const OBSERVATORY_MAP = {
  id: 'observatory',
  name: "Redshift Observatory",
  regionLabel: "Redshift Crest · Decommissioned Meridian Dome",
  ambientDescription:
    "An octagonal steel-and-brass listening station beneath a giant desert moon window. Storage alcove with salvage crate to the west, main power junction to the southwest, relay rack to the east, central telemetry console ahead, and airlock exit south.",
  // Bounds and default spawn are owned by the domain (single source of truth).
  bounds: { width: GEO.widthPx, height: GEO.heightPx },
  spawns: [{ id: 'default', purpose: 'default', position: GEO.spawn }],
  terrain: {
    palette: { ground: '#263C46', groundAlt: '#1F333C', path: '#35505C', cliff: '#122027', accent: '#D6A050' },
    paths: [
      { x: 416, y: 288, width: 128, height: 384 },
      { x: 160, y: 352, width: 288, height: 176 },
      { x: 512, y: 352, width: 288, height: 176 },
    ],
  },
  objects: [
    {
      id: 'obs-wall-n',
      position: { x: 480, y: 96 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 960, height: 96 } },
      ],
      colliders: [{ id: 'obs-wall-n', kind: 'rectangle', offset: { x: -480, y: -96 }, width: 960, height: 96 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'obs-wall-s',
      position: { x: 480, y: 768 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 960, height: 64 } },
      ],
      colliders: [{ id: 'obs-wall-s', kind: 'rectangle', offset: { x: -480, y: -64 }, width: 960, height: 64 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'obs-wall-w',
      position: { x: 40, y: 704 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 80, height: 608 } },
      ],
      colliders: [{ id: 'obs-wall-w', kind: 'rectangle', offset: { x: -40, y: -608 }, width: 80, height: 608 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'obs-wall-e',
      position: { x: 920, y: 704 },
      visuals: [
        { assetId: 'placeholder.wall', displaySize: { width: 80, height: 608 } },
      ],
      colliders: [{ id: 'obs-wall-e', kind: 'rectangle', offset: { x: -40, y: -608 }, width: 80, height: 608 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'observatory-console',
      label: "Telemetry Console",
      position: { x: 480, y: 288 },
      visuals: [
        { assetId: 'placeholder.console-desk', displaySize: { width: 160, height: 80 } },
      ],
      colliders: [{ id: 'obs-console-desk', kind: 'rectangle', offset: { x: -80, y: -80 }, width: 160, height: 80 }],
      stateBindings: [{ key: 'power-restored', target: 'visual' }],
      interaction: {
        interactionId: 'observatory-console',
        kind: 'observatory-console',
        name: "Observatory Telemetry Console",
        actionLabel: "Use Telemetry Console",
        description: "Central tape playback deck and Meridian network transmitter controls.",
        focus: { x: 0, y: 16 },
        anchors: [{ id: 'approach', position: { x: 0, y: 48 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'obs-pillar-nw',
      position: { x: 160, y: 224 },
      visuals: [
        { assetId: 'placeholder.structure', displaySize: { width: 96, height: 96 } },
      ],
      colliders: [{ id: 'obs-pillar-nw', kind: 'rectangle', offset: { x: -48, y: -96 }, width: 96, height: 96 }],
    },
    {
      id: 'obs-pillar-ne',
      position: { x: 800, y: 224 },
      visuals: [
        { assetId: 'placeholder.structure', displaySize: { width: 96, height: 96 } },
      ],
      colliders: [{ id: 'obs-pillar-ne', kind: 'rectangle', offset: { x: -48, y: -96 }, width: 96, height: 96 }],
    },
    {
      id: 'obs-pillar-sw',
      position: { x: 176, y: 672 },
      visuals: [
        { assetId: 'placeholder.structure', displaySize: { width: 128, height: 80 } },
      ],
      colliders: [{ id: 'obs-pillar-sw', kind: 'rectangle', offset: { x: -64, y: -80 }, width: 128, height: 80 }],
    },
    {
      id: 'obs-pillar-se',
      position: { x: 784, y: 672 },
      visuals: [
        { assetId: 'placeholder.structure', displaySize: { width: 128, height: 80 } },
      ],
      colliders: [{ id: 'obs-pillar-se', kind: 'rectangle', offset: { x: -64, y: -80 }, width: 128, height: 80 }],
    },
    {
      id: 'observatory-salvage-crate',
      position: { x: 144, y: 352 },
      interaction: {
        interactionId: 'observatory-salvage-crate',
        kind: 'salvage-crate',
        name: "Storage Bay Salvage Crate",
        actionLabel: "Search Salvage Crate",
        description: "Dust-coated Meridian spares crate left in the west maintenance bay.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 40, y: 16 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
        sourceId: 'observatory-salvage-crate',
      },
    },
    {
      id: 'observatory-power',
      position: { x: 144, y: 512 },
      stateBindings: [{ key: 'power-restored', target: 'marker' }],
      interaction: {
        interactionId: 'observatory-power',
        kind: 'power-junction',
        name: "Main Power Junction",
        actionLabel: "Inspect Power Circuit",
        description: "Battery → Fuse → Switch → Observatory Bus distribution panel.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 40, y: -16 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'observatory-relay',
      position: { x: 800, y: 416 },
      interaction: {
        interactionId: 'observatory-relay',
        kind: 'relay-rack',
        name: "Meridian Relay Rack",
        actionLabel: "Diagnose Relay Channels",
        description: "Three-channel analog telemetry rack (Channels A, B, and C).",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: -40, y: 0 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'observatory-chart',
      position: { x: 688, y: 240 },
      interaction: {
        interactionId: 'observatory-chart',
        kind: 'star-chart',
        name: "Meridian Star Chart",
        actionLabel: "Examine Star Chart",
        description: "Vintage screen-printed brass map of the outer frontier sectors.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: 40 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'observatory-exit',
      position: { x: 480, y: 680 },
      interaction: {
        interactionId: 'observatory-exit',
        kind: 'observatory-exit',
        name: "South Airlock & Wayfarer Comms",
        actionLabel: "Depart Observatory",
        description: "Return down the canyon switchback or hail the Wayfarer navigation panel.",
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: -32 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'obs-window',
      position: { x: 480, y: 84 },
      visuals: [{ assetId: 'placeholder.moon-window', displaySize: { width: 360, height: 70 } }],
      // v1.0 parity: the moon window was drawn beneath the north wall (depth 4 < 5) and never
      // visible. Kept beneath the wall here; exposing it is a visual change for a later art pass.
      depth: { layer: 'terrain', sortOffset: 5 },
    },
    {
      id: 'obs-crates',
      position: { x: 240, y: 252 },
      visuals: [{ assetId: 'placeholder.crate-block', displaySize: { width: 28, height: 24 } }],
    },
  ],
  transitions: [
    { id: 'observatory-exit-to-canyon', region: { x: 456, y: 624, width: 48, height: 80 }, destinationMapId: 'canyon', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'observatory-exit' },
  ],
} satisfies WorldMapInput;
