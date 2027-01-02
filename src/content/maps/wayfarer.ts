// GUG-044: the inside of the Wayfarer, built from the owner's asset sheet.
// Object positions are ground-contact points; all offsets are relative to them.
// A compact cabin (12 × 9 tiles): the bow wall and canopy at the north, the helm, chart table and
// comm rack along it, a bunk, galley and repair bench along the sides, and the boarding hatch in the
// stern wall to the south. The centre lane from the hatch to the helm stays clear.
import { locationGeometry } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput } from '../../world/index.ts';

const GEO = locationGeometry('wayfarer');

type Decal = [id: string, x: number, y: number, assetId: string, width: number, height: number, opacity: number, flipX?: boolean];

/** Floor decals, centred on their position; no colliders. */
function decals(list: Decal[], layer: 'ground-detail' | 'atmosphere' = 'ground-detail') {
  return list.map(([id, x, y, assetId, width, height, opacity, flipX]) => ({
    id,
    position: { x, y },
    visuals: [{ assetId, displaySize: { width, height }, origin: { x: 0.5, y: 0.5 }, opacity, flipX: flipX ?? false }],
    depth: { layer },
  }));
}

/** A piece of furniture: its art, a footprint at its base, and (optionally) a fitting to inspect. */
function fitting(
  id: string,
  position: { x: number; y: number },
  visuals: { assetId: string; width: number; height: number; offset?: { x: number; y: number } }[],
  footprint: { width: number; depth: number },
  inspect?: { name: string; description: string; anchor: { x: number; y: number }; focus?: { x: number; y: number } },
) {
  return {
    id,
    position,
    visuals: visuals.map((v) => ({
      assetId: v.assetId,
      displaySize: { width: v.width, height: v.height },
      origin: { x: 0.5, y: 1 },
      ...(v.offset ? { offset: v.offset } : {}),
    })),
    colliders: [{ id: `${id}-base`, kind: 'rectangle' as const, offset: { x: -footprint.width / 2, y: -footprint.depth }, width: footprint.width, height: footprint.depth }],
    ...(inspect
      ? {
          interaction: {
            interactionId: id,
            kind: 'ship-fitting' as const,
            name: inspect.name,
            actionLabel: `Look at the ${inspect.name}`,
            description: inspect.description,
            focus: inspect.focus ?? { x: 0, y: -footprint.depth / 2 },
            anchors: [{ id: 'approach', position: inspect.anchor }],
            activationRange: DEFAULT_ACTIVATION_RANGE,
          },
        }
      : {}),
  };
}

export const WAYFARER_MAP = {
  id: 'wayfarer',
  name: 'The Wayfarer',
  regionLabel: 'Standing Wave Ranch · Landing Pad',
  ambientDescription:
    'A small, well-used frontier cabin with the flight deck at the bow: a mended pilot seat and a helm under the canopy, a chart table, a bunk under a patchwork quilt, a galley nook with a kettle, and the boarding hatch at the stern. Everything is patched, mended or mismatched, and it all hums quietly.',
  bounds: { width: GEO.widthPx, height: GEO.heightPx },
  // Beyond the cabin is the hull's dark interior, so a wide window reads as more ship, not a void.
  camera: { backdrop: '#2B2622', explorationZoom: 2.2 },
  spawns: [{ id: 'default', purpose: 'default', position: GEO.spawn }],
  terrain: {
    palette: { ground: '#3F3A35', groundAlt: '#36312D', path: '#5A3A30', cliff: '#1A1512', accent: '#E0A63C' },
    paths: [],
    groundTexture: { assetId: 'art.wayfarer-floor', tileSize: 96, opacity: 1 },
  },
  objects: [
    // Walls: the bow wall and its canopy, ribs and bulkheads, and the side and stern limits.
    {
      id: 'wf-wall-n',
      position: { x: 192, y: 66 },
      visuals: [{ assetId: 'art.wayfarer-bow', displaySize: { width: 179, height: 66 }, origin: { x: 0.5, y: 1 } }],
      colliders: [{ id: 'wf-wall-n', kind: 'rectangle', offset: { x: -192, y: -66 }, width: 384, height: 66 }],
      depth: { layer: 'terrain', sortOffset: 10 },
    },
    ...(
      [
        ['wf-bulkhead-w', 41, 'art.wayfarer-bulkhead-west', 32, 61],
        ['wf-rib-w', 80, 'art.wayfarer-rib-west', 46, 62],
        ['wf-rib-e', 303, 'art.wayfarer-rib-east', 45, 62],
        ['wf-bulkhead-e', 342, 'art.wayfarer-bulkhead-east', 32, 61],
      ] as const
    ).map(([id, x, assetId, width, height]) => ({
      id,
      position: { x, y: 66 },
      visuals: [{ assetId, displaySize: { width, height }, origin: { x: 0.5, y: 1 } }],
      depth: { layer: 'terrain' as const, sortOffset: 10 },
    })),
    {
      id: 'wf-wall-w',
      position: { x: 0, y: 288 },
      // The domain keeps a player 1.5 tiles (48) inside every edge, so the walls are that thick.
      colliders: [{ id: 'wf-wall-w', kind: 'rectangle', offset: { x: 0, y: -288 }, width: 48, height: 288 }],
    },
    {
      id: 'wf-wall-e',
      position: { x: 384, y: 288 },
      colliders: [{ id: 'wf-wall-e', kind: 'rectangle', offset: { x: -48, y: -288 }, width: 48, height: 288 }],
    },
    {
      // The stern band: the galley and bench sit in it, seen but reached from the north.
      id: 'wf-wall-s',
      position: { x: 0, y: 288 },
      colliders: [{ id: 'wf-wall-s', kind: 'rectangle', offset: { x: 0, y: -48 }, width: 384, height: 48 }],
    },
    {
      id: 'wf-stern',
      position: { x: 192, y: 288 },
      visuals: [{ assetId: 'art.wayfarer-stern', displaySize: { width: 153, height: 56 }, origin: { x: 0.5, y: 1 } }],
      colliders: [{ id: 'wf-stern', kind: 'rectangle', offset: { x: -80, y: -56 }, width: 160, height: 56 }],
      depth: { layer: 'world-object', sortOffset: 40 },
    },
    // The boarding hatch: stepping off returns to the ranch.
    {
      id: 'wayfarer-exit',
      position: { x: 192, y: 232 },
      interaction: {
        interactionId: 'wayfarer-exit',
        kind: 'wayfarer-exit',
        name: 'Boarding Hatch',
        actionLabel: 'Step Off the Wayfarer',
        description: 'The boarding hatch at the stern. The ranch is just outside.',
        focus: { x: 0, y: 8 },
        anchors: [{ id: 'approach', position: { x: 0, y: -18 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    // The helm opens the same navigation panel as the landing pad.
    {
      ...fitting(
        'wayfarer-helm',
        { x: 192, y: 126 },
        [
          { assetId: 'art.wayfarer-helm', width: 97, height: 56 },
          { assetId: 'art.wayfarer-plant', width: 23, height: 31, offset: { x: 34, y: -30 } },
        ],
        { width: 97, depth: 34 },
      ),
      interaction: {
        interactionId: 'wayfarer-helm',
        kind: 'wayfarer' as const,
        name: 'Wayfarer Helm',
        actionLabel: 'Open Wayfarer Navigation',
        description: 'The helm: flight controls, with the screens left dark.',
        focus: { x: 0, y: -20 },
        anchors: [{ id: 'approach', position: { x: 0, y: 24 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    fitting('wf-seat', { x: 192, y: 176 }, [{ assetId: 'art.wayfarer-seat', width: 43, height: 59 }], { width: 28, depth: 14 }, { name: 'Pilot Seat', description: 'The pilot seat. Someone mended the leather with a patch and kept flying.', anchor: { x: 36, y: -6 } }),
    fitting(
      'wf-chart-table',
      { x: 310, y: 136 },
      [
        { assetId: 'art.wayfarer-chart-table', width: 93, height: 54 },
        { assetId: 'art.wayfarer-lantern', width: 19, height: 30, offset: { x: -24, y: -26 } },
        { assetId: 'art.wayfarer-mug-blue', width: 20, height: 17, offset: { x: 24, y: -22 } },
      ],
      { width: 93, depth: 34 },
      { name: 'Chart Table', description: 'A chart table under a brass dome, with a lantern and a mug someone forgot.', anchor: { x: -12, y: 24 } },
    ),
    fitting('wf-rack', { x: 52, y: 132 }, [{ assetId: 'art.wayfarer-rack-lit', width: 41, height: 64 }], { width: 41, depth: 28 }, { name: 'Comm Rack', description: 'A comm rack, warm and humming quietly to itself.', anchor: { x: 12, y: 22 } }),
    fitting(
      'wf-bunk',
      { x: 78, y: 208 },
      [{ assetId: 'art.wayfarer-bunk', width: 102, height: 59 }],
      { width: 102, depth: 34 },
      { name: 'Bunk', description: 'A bunk under a patchwork quilt, every patch a different year.', anchor: { x: 66, y: -10 }, focus: { x: 30, y: -17 } },
    ),
    fitting('wf-galley', { x: 74, y: 284 }, [{ assetId: 'art.wayfarer-galley', width: 96, height: 77 }], { width: 96, depth: 40 }, { name: 'Galley Nook', description: 'A galley nook: a kettle on the stove and mismatched mugs on hooks.', anchor: { x: 0, y: -56 } }),
    fitting('wf-locker', { x: 342, y: 200 }, [{ assetId: 'art.wayfarer-locker', width: 31, height: 76 }], { width: 31, depth: 22 }, { name: 'Storage Locker', description: 'A storage locker. It sticks a little, and stays shut.', anchor: { x: -32, y: -10 } }),
    fitting('wf-bench', { x: 318, y: 284 }, [{ assetId: 'art.wayfarer-bench', width: 101, height: 75 }], { width: 101, depth: 38 }, { name: 'Repair Bench', description: 'A repair bench with a work lamp, pliers on a rack and a coil of cable.', anchor: { x: 0, y: -56 } }),
    // Floor pieces: a dog bed and a boot, walked over rather than around.
    {
      id: 'wf-dog-bed',
      position: { x: 312, y: 206 },
      visuals: [{ assetId: 'art.wayfarer-dog-bed', displaySize: { width: 58, height: 37 }, origin: { x: 0.5, y: 0.7 } }],
      depth: { layer: 'ground-detail' },
      interaction: {
        interactionId: 'wf-dog-bed',
        kind: 'ship-fitting',
        name: 'Dog Bed',
        actionLabel: 'Look at the Dog Bed',
        description: 'A round dog bed with a bone in it. It has the shape of someone who turns around three times first.',
        focus: { x: 0, y: 0 },
        anchors: [{ id: 'approach', position: { x: 0, y: 20 } }],
        activationRange: DEFAULT_ACTIVATION_RANGE,
      },
    },
    {
      id: 'wf-boot',
      position: { x: 114, y: 230 },
      visuals: [{ assetId: 'art.wayfarer-boot', displaySize: { width: 24, height: 24 }, origin: { x: 0.5, y: 0.9 } }],
    },
    // Floor: the runner down the centre lane, scuffs and the wall-base strips.
    ...decals([['wf-rug', 192, 206, 'art.wayfarer-rug', 30, 60, 1]]),
    ...decals([
      ['wf-scuff-1', 132, 168, 'art.wayfarer-scuff', 53, 42, 0.45],
      ['wf-scuff-2', 262, 232, 'art.wayfarer-scuff', 53, 42, 0.4, true],
      ['wf-scuff-3', 234, 120, 'art.wayfarer-scuff', 53, 42, 0.3],
    ]),
    ...decals(
      [56, 118, 180, 242, 304].map((x, i): Decal => [`wf-wall-base-${i + 1}`, x, 71, 'art.wayfarer-wall-base', 62, 10, 0.9]),
    ),
    // Light: the canopy falling across the deck, and warm lamp glows above the scene.
    ...decals([['wf-canopy-light', 192, 168, 'art.wayfarer-canopy-light', 121, 48, 0.35]]),
    ...decals(
      [
        ['wf-glow-lantern', 286, 104, 'art.wayfarer-glow', 62, 54, 0.55],
        ['wf-glow-rack', 52, 100, 'art.wayfarer-glow', 62, 54, 0.4],
        ['wf-glow-bench', 292, 248, 'art.wayfarer-glow', 62, 54, 0.4],
        ['wf-glow-galley', 60, 250, 'art.wayfarer-glow', 62, 54, 0.35],
      ],
      'atmosphere',
    ),
  ],
  transitions: [
    { id: 'wayfarer-exit-to-ranch', region: { x: 168, y: 216, width: 48, height: 32 }, destinationMapId: 'ranch', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'wayfarer-exit' },
  ],
} satisfies WorldMapInput;
