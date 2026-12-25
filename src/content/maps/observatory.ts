// GUG-010: generated from the v1.0 map definitions, then maintained by hand.
// Object positions are ground-contact points; all offsets are relative to them.
import { locationGeometry } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput } from '../../world/index.ts';

const GEO = locationGeometry('observatory');

type Decal = [id: string, x: number, y: number, assetId: string, width: number, height: number, opacity: number, flipX?: boolean];

/** Ground-detail decals, centred on their position; no colliders. */
function decals(list: Decal[], visibleWhen?: { key: 'power-restored'; equals: boolean }) {
  return list.map(([id, x, y, assetId, width, height, opacity, flipX]) => ({
    id,
    position: { x, y },
    visuals: [{ assetId, displaySize: { width, height }, origin: { x: 0.5, y: 0.5 }, opacity, flipX: flipX ?? false, ...(visibleWhen ? { visibleWhen } : {}) }],
    depth: { layer: 'ground-detail' as const },
  }));
}

export const OBSERVATORY_MAP = {
  id: 'observatory',
  name: "Redshift Observatory",
  regionLabel: "Redshift Crest · Decommissioned Meridian Dome",
  ambientDescription:
    "An octagonal steel-and-brass listening station beneath a giant desert moon window. Storage alcove with salvage crate to the west, main power junction to the southwest, relay rack to the east, central telemetry console ahead, and airlock exit south.",
  // Bounds and default spawn are owned by the domain (single source of truth).
  bounds: { width: GEO.widthPx, height: GEO.heightPx },
  // GUG-068 (owner decision): in a window wider than the room, the area beyond the map edge is the
  // outer wall panels’ steel (#616968) in shadow, so it reads as more wall, not a void.
  camera: { backdrop: '#3B4342' },
  spawns: [{ id: 'default', purpose: 'default', position: GEO.spawn }],
  terrain: {
    palette: { ground: '#263C46', groundAlt: '#1F333C', path: '#35505C', cliff: '#122027', accent: '#D6A050' },
    paths: [
      { x: 416, y: 288, width: 128, height: 384 },
      { x: 160, y: 352, width: 288, height: 176 },
      { x: 512, y: 352, width: 288, height: 176 },
    ],
    // GUG-046 draft art: slate deck plates, with crosswalk plating and hazard edging on the routes.
    groundTexture: { assetId: 'art.obs-floor', tileSize: 256, opacity: 1 },
    pathTexture: { assetId: 'art.obs-walkway', tileSize: 48, opacity: 0.92 },
    pathCornerRadius: 2,
    pathEdge: { color: '#E0A63C', width: 4, inset: 5, opacity: 0.85 },
  },
  objects: [
    {
      id: 'obs-wall-n',
      position: { x: 480, y: 96 },
      visuals: [
        { assetId: 'art.obs-wall-north', displaySize: { width: 960, height: 96 } },
      ],
      colliders: [{ id: 'obs-wall-n', kind: 'rectangle', offset: { x: -480, y: -96 }, width: 960, height: 96 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'obs-wall-s',
      position: { x: 480, y: 768 },
      visuals: [
        { assetId: 'art.obs-wall-south', displaySize: { width: 960, height: 64 } },
      ],
      colliders: [{ id: 'obs-wall-s', kind: 'rectangle', offset: { x: -480, y: -64 }, width: 960, height: 64 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'obs-wall-w',
      position: { x: 40, y: 704 },
      visuals: [
        { assetId: 'art.obs-wall-side', displaySize: { width: 80, height: 608 } },
      ],
      colliders: [{ id: 'obs-wall-w', kind: 'rectangle', offset: { x: -40, y: -608 }, width: 80, height: 608 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'obs-wall-e',
      position: { x: 920, y: 704 },
      visuals: [
        { assetId: 'art.obs-wall-side', displaySize: { width: 80, height: 608 }, flipX: true },
      ],
      colliders: [{ id: 'obs-wall-e', kind: 'rectangle', offset: { x: -40, y: -608 }, width: 80, height: 608 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    {
      id: 'observatory-console',
      label: "Telemetry Console",
      // Above the console, so the label never covers the screens that show the power state.
      labelOffset: { x: 0, y: -52 },
      position: { x: 480, y: 288 },
      visuals: [
        { assetId: 'art.obs-console-dark', displaySize: { width: 160, height: 88 }, visibleWhen: { key: 'power-restored', equals: false } },
        { assetId: 'art.obs-console-powered', displaySize: { width: 160, height: 88 }, visibleWhen: { key: 'power-restored', equals: true } },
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
        { assetId: 'art.obs-pillar-north', displaySize: { width: 96, height: 92 } },
      ],
      colliders: [{ id: 'obs-pillar-nw', kind: 'rectangle', offset: { x: -48, y: -96 }, width: 96, height: 96 }],
    },
    {
      id: 'obs-pillar-ne',
      position: { x: 800, y: 224 },
      visuals: [
        { assetId: 'art.obs-pillar-north', displaySize: { width: 96, height: 92 } },
      ],
      colliders: [{ id: 'obs-pillar-ne', kind: 'rectangle', offset: { x: -48, y: -96 }, width: 96, height: 96 }],
    },
    {
      id: 'obs-pillar-sw',
      position: { x: 176, y: 672 },
      visuals: [
        { assetId: 'art.obs-pillar-south', displaySize: { width: 128, height: 82 } },
      ],
      colliders: [{ id: 'obs-pillar-sw', kind: 'rectangle', offset: { x: -64, y: -80 }, width: 128, height: 80 }],
    },
    {
      id: 'obs-pillar-se',
      position: { x: 784, y: 672 },
      visuals: [
        { assetId: 'art.obs-pillar-south', displaySize: { width: 128, height: 82 } },
      ],
      colliders: [{ id: 'obs-pillar-se', kind: 'rectangle', offset: { x: -64, y: -80 }, width: 128, height: 80 }],
    },
    {
      id: 'observatory-salvage-crate',
      position: { x: 144, y: 352 },
      visuals: [{ assetId: 'art.obs-equipment-cases', displaySize: { width: 48, height: 38 } }],
      colliders: [{ id: 'obs-salvage-crate', kind: 'rectangle', offset: { x: -20, y: -12 }, width: 40, height: 12 }],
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
      visuals: [
        { assetId: 'art.obs-junction-damaged', displaySize: { width: 56, height: 78 }, visibleWhen: { key: 'power-restored', equals: false } },
        { assetId: 'art.obs-junction-repaired', displaySize: { width: 56, height: 78 }, visibleWhen: { key: 'power-restored', equals: true } },
      ],
      colliders: [{ id: 'obs-power-junction', kind: 'rectangle', offset: { x: -18, y: -14 }, width: 36, height: 14 }],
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
      visuals: [
        { assetId: 'art.obs-relay-rack', displaySize: { width: 66, height: 104 }, visibleWhen: { key: 'relay-solved', equals: false } },
        { assetId: 'art.obs-relay-rack-online', displaySize: { width: 66, height: 104 }, visibleWhen: { key: 'relay-solved', equals: true } },
      ],
      colliders: [{ id: 'obs-relay-rack', kind: 'rectangle', offset: { x: -24, y: -22 }, width: 48, height: 22 }],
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
      visuals: [{ assetId: 'art.obs-star-chart', displaySize: { width: 96, height: 75 } }],
      colliders: [{ id: 'obs-star-chart', kind: 'rectangle', offset: { x: -40, y: -22 }, width: 80, height: 22 }],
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
      // GUG-046: the backup battery bank feeding the power junction (Battery → Fuse → Switch → Bus).
      id: 'obs-battery-bank',
      position: { x: 136, y: 448 },
      visuals: [
        { assetId: 'art.obs-battery-dark', displaySize: { width: 84, height: 60 }, visibleWhen: { key: 'power-restored', equals: false } },
        { assetId: 'art.obs-battery-lit', displaySize: { width: 84, height: 60 }, visibleWhen: { key: 'power-restored', equals: true } },
      ],
      colliders: [{ id: 'obs-battery-bank', kind: 'rectangle', offset: { x: -32, y: -16 }, width: 64, height: 16 }],
    },
    {
      // GUG-046 (owner-approved addition): the observatory telescope, aimed at the moon window.
      // The window itself is now part of the north wall art; v1.0 hid it beneath the wall.
      id: 'obs-telescope',
      position: { x: 330, y: 190 },
      visuals: [{ assetId: 'art.obs-telescope', displaySize: { width: 76, height: 74 } }],
      colliders: [{ id: 'obs-telescope', kind: 'rectangle', offset: { x: -20, y: -16 }, width: 40, height: 16 }],
    },
    {
      id: 'obs-crates',
      position: { x: 240, y: 252 },
      visuals: [{ assetId: 'art.obs-toolbox', displaySize: { width: 32, height: 28 } }],
    },
    // GUG-046 furniture, against the walls of the maintenance bays.
    {
      id: 'obs-utility-shelf',
      position: { x: 124, y: 300 },
      visuals: [{ assetId: 'art.obs-utility-shelf', displaySize: { width: 80, height: 78 } }],
      colliders: [{ id: 'obs-utility-shelf', kind: 'rectangle', offset: { x: -32, y: -14 }, width: 64, height: 14 }],
    },
    {
      id: 'obs-workbench',
      position: { x: 820, y: 300 },
      visuals: [{ assetId: 'art.obs-workbench', displaySize: { width: 96, height: 84 } }],
      colliders: [{ id: 'obs-workbench', kind: 'rectangle', offset: { x: -36, y: -14 }, width: 72, height: 14 }],
    },
    {
      id: 'obs-trolley',
      position: { x: 846, y: 520 },
      visuals: [{ assetId: 'art.obs-trolley', displaySize: { width: 52, height: 56 } }],
      colliders: [{ id: 'obs-trolley', kind: 'rectangle', offset: { x: -18, y: -12 }, width: 36, height: 12 }],
    },
    // Small props without footprints.
    {
      id: 'obs-diagnostic-instrument',
      position: { x: 846, y: 452 },
      visuals: [{ assetId: 'art.obs-diagnostic-instrument', displaySize: { width: 26, height: 28 } }],
    },
    {
      // The disconnected feeder cable lies by the junction until power is restored.
      id: 'obs-cable-bundle',
      position: { x: 102, y: 562 },
      visuals: [{ assetId: 'art.obs-cable-bundle', displaySize: { width: 36, height: 30 }, visibleWhen: { key: 'power-restored', equals: false } }],
    },
    {
      id: 'obs-emergency-light-w',
      position: { x: 72, y: 420 },
      visuals: [{ assetId: 'art.obs-emergency-light', displaySize: { width: 24, height: 31 } }],
      depth: { layer: 'terrain', sortOffset: 11 },
    },
    {
      id: 'obs-emergency-light-e',
      position: { x: 888, y: 420 },
      visuals: [{ assetId: 'art.obs-emergency-light', displaySize: { width: 24, height: 31 }, flipX: true }],
      depth: { layer: 'terrain', sortOffset: 11 },
    },
    // Floor decals (T3 drifted sand, T5 wear), the floor hatch, and light: daylight through the moon
    // window always; lamp pools only once power is restored.
    ...decals([
      ['obs-sand-drift-a', 452, 686, 'art.obs-sand-b', 96, 46, 0.9],
      ['obs-sand-drift-b', 522, 662, 'art.obs-sand-a', 88, 55, 0.85],
      ['obs-sand-drift-c', 430, 640, 'art.obs-sand-c', 96, 46, 0.7, true],
      ['obs-scuff-console', 480, 326, 'art.obs-scuff-patch', 112, 44, 0.55],
      ['obs-scuff-junction', 198, 500, 'art.obs-scuff-grid', 96, 44, 0.5],
      ['obs-scuff-relay', 760, 432, 'art.obs-scuff-grid', 96, 44, 0.45, true],
      ['obs-floor-hatch', 640, 616, 'art.obs-floor-hatch', 72, 36, 1],
      ['obs-window-light', 480, 150, 'art.obs-window-light', 144, 64, 0.55],
    ]),
    // T6: grime where the floor meets the walls; rust-red sand along the airlock wall.
    ...decals([
      ['obs-grime-n1', 172, 107, 'art.obs-grime-north', 188, 22, 0.9],
      ['obs-grime-n2', 340, 107, 'art.obs-grime-north', 188, 22, 0.9, true],
      ['obs-grime-n3', 480, 107, 'art.obs-grime-north', 188, 22, 0.9],
      ['obs-grime-n4', 620, 107, 'art.obs-grime-north', 188, 22, 0.9, true],
      ['obs-grime-n5', 788, 107, 'art.obs-grime-north', 188, 22, 0.9],
      ['obs-grime-s1', 172, 694, 'art.obs-grime-south', 188, 22, 0.9],
      ['obs-grime-s2', 788, 694, 'art.obs-grime-south', 188, 22, 0.9, true],
      ['obs-grime-r1', 336, 695, 'art.obs-grime-rust', 188, 20, 0.9],
      ['obs-grime-r2', 480, 695, 'art.obs-grime-rust', 188, 20, 0.9, true],
      ['obs-grime-r3', 624, 695, 'art.obs-grime-rust', 188, 20, 0.9],
      ...[152, 258, 364, 470, 576, 682].flatMap((y, i): Decal[] => [
        [`obs-grime-w${i + 1}`, 91, y, 'art.obs-grime-side', 22, 112, 0.9, true],
        [`obs-grime-e${i + 1}`, 869, y, 'art.obs-grime-side', 22, 112, 0.9],
      ]),
    ]),
    // Dormant: the feeder channel cut open, and red glow under the emergency lights.
    ...decals(
      [
        ['obs-feeder-run', 250, 548, 'art.obs-feeder-broken', 160, 36, 1],
        ['obs-emergency-glow-west', 132, 444, 'art.obs-emergency-glow', 96, 35, 0.8],
        ['obs-emergency-glow-east', 828, 444, 'art.obs-emergency-glow', 96, 35, 0.8, true],
      ],
      { key: 'power-restored', equals: false },
    ),
    ...decals([['obs-feeder-run-spliced', 250, 548, 'art.obs-feeder-spliced', 160, 36, 1]], { key: 'power-restored', equals: true }),
    ...decals(
      [
        ['obs-lamp-pool-1', 122, 130, 'art.obs-light-pool-medium', 88, 41, 0.5],
        ['obs-lamp-pool-2', 286, 130, 'art.obs-light-pool-medium', 88, 41, 0.5],
        ['obs-lamp-pool-3', 674, 130, 'art.obs-light-pool-medium', 88, 41, 0.5],
        ['obs-lamp-pool-4', 838, 130, 'art.obs-light-pool-medium', 88, 41, 0.5],
        ['obs-lamp-pool-room', 480, 440, 'art.obs-light-pool-large', 240, 108, 0.4],
      ],
      { key: 'power-restored', equals: true },
    ),
  ],
  transitions: [
    { id: 'observatory-exit-to-canyon', region: { x: 456, y: 624, width: 48, height: 80 }, destinationMapId: 'canyon', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'observatory-exit' },
  ],
} satisfies WorldMapInput;
