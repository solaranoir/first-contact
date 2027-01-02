// GUG-010 / GUG-037 / V2 Ranch Composition:
// Object positions are ground-contact points; all offsets are relative to them.
// All approved V1 building footprints, colliders, and interaction anchors are preserved intact;
// V2 adds organic footpaths, functional districts, natural desert clusters, and environmental dressing.
import { locationGeometry } from '../../domain/index.ts';
import { DEFAULT_ACTIVATION_RANGE, type WorldMapInput, type WorldObjectInput } from '../../world/index.ts';
import { ranchFence } from './ranchFence.ts';

const GEO = locationGeometry('ranch');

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

/** V3 environmental storytelling & terrain variation organized by functional district and natural desert pockets. */
const RANCH_V3_DRESSING: WorldObjectInput[] = [
  // ── 1. SUBTLE TERRAIN VARIATION DECALS (windblown sand, gravel scatter, boot footprint trails) ──
  // Open desert windblown sand ripples (low opacity so they blend naturally into the sand base)
  prop('ranch-sand-nw', 392, 166, 'art.v3-sand-a', 96, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.48 }),
  prop('ranch-sand-ne', 874, 176, 'art.v3-sand-b', 96, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.46 }),
  prop('ranch-sand-e', 1118, 356, 'art.v3-sand-c', 96, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.46 }),
  prop('ranch-sand-w', 116, 368, 'art.v3-sand-b', 96, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.45, flipX: true }),
  prop('ranch-sand-se', 824, 774, 'art.v3-sand-a', 96, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.44 }),
  prop('ranch-sand-sw', 488, 868, 'art.v3-sand-c', 96, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.42 }),
  // Irregular desert gravel pockets near outcrops and yard transitions
  prop('ranch-gravel-nw', 148, 314, 'art.v3-gravel-a', 48, 32, { layer: 'ground-detail', originY: 0.5, opacity: 0.62 }),
  prop('ranch-gravel-ne', 976, 252, 'art.v3-gravel-b', 48, 32, { layer: 'ground-detail', originY: 0.5, opacity: 0.6 }),
  prop('ranch-gravel-mid', 724, 566, 'art.v3-gravel-c', 48, 32, { layer: 'ground-detail', originY: 0.5, opacity: 0.54 }),
  prop('ranch-gravel-se', 968, 760, 'art.v3-gravel-a', 48, 32, { layer: 'ground-detail', originY: 0.5, opacity: 0.58, flipX: true }),
  prop('ranch-gravel-gate', 558, 858, 'art.v3-gravel-b', 48, 32, { layer: 'ground-detail', originY: 0.5, opacity: 0.56 }),
  // Boot footprint trails along the gently curved arrival spine & garden path
  prop('ranch-prints-gate', 628, 842, 'art.v3-footprints-a', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.72 }),
  prop('ranch-prints-spine', 592, 622, 'art.v3-footprints-b', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.68 }),
  prop('ranch-prints-porch', 614, 428, 'art.v3-footprints-c', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.64 }),
  prop('ranch-prints-garden', 354, 498, 'art.v3-footprints-b', 32, 64, { layer: 'ground-detail', originY: 0.5, opacity: 0.62, flipX: true }),

  // ── 2. HOMESTEAD DOMESTIC YARD (cabin porch supplies, Scout's water bowl, wired solar array) ──
  prop('ranch-porch-crates', 442, 296, 'art.kit-crates-pair', 46, 27),
  prop('ranch-scout-bowl', 746, 324, 'art.kit-scout-bowl', 44, 22),
  prop('ranch-porch-table', 798, 324, 'art.kit-work-table', 62, 25),
  prop('ranch-solar-cable', 814, 276, 'art.kit-cable-run-b', 78, 20, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-solar-conn', 782, 274, 'art.v3-conn-elec-a', 24, 10, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-solar-elec', 768, 268, 'art.kit-elec-box', 30, 48),
  prop('ranch-porch-lantern', 678, 366, 'art.kit-courtyard-lantern', 24, 33),
  prop('ranch-porch-grass-w', 462, 316, 'art.kit-grass-tuft-a', 28, 23),
  prop('ranch-porch-grass-e', 724, 310, 'art.kit-grass-tuft-b', 26, 27),

  // ── 3. IRONWOOD SHADED RESTING NOOK (quiet seat tucked deep under canopy, separate from flight ops) ──
  prop('ranch-shade-bench', 864, 448, 'art.kit-bench', 76, 25),
  prop('ranch-shade-lantern', 812, 452, 'art.kit-courtyard-lantern', 24, 33),
  prop('ranch-shade-grass-w', 824, 466, 'art.kit-grass-tuft-a', 28, 23),
  prop('ranch-shade-grass-e', 926, 456, 'art.kit-grass-tuft-b', 26, 27),

  // ── 4. CONSOLIDATED RADIO YARD (equipment clustered at mast; unbroken cables terminating at endpoints) ──
  prop('ranch-radio-conn-mast', 208, 268, 'art.v3-conn-elec-elbow', 20, 14, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-radio-cable-1', 264, 270, 'art.kit-cable-run-a', 96, 22, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-radio-cable-2', 342, 276, 'art.kit-cable-run-b', 78, 20, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-radio-cable-3', 416, 286, 'art.kit-cable-run-corner', 104, 27, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-radio-conn-cabin', 446, 290, 'art.v3-conn-elec-a', 24, 10, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-radio-elec', 192, 266, 'art.kit-elec-box', 30, 48),
  prop('ranch-radio-sensor', 184, 214, 'art.kit-sensor-post', 24, 58),
  prop('ranch-radio-dish', 292, 216, 'art.kit-ground-dish', 38, 58),
  prop('ranch-radio-bench', 310, 248, 'art.kit-radio-bench', 62, 39),
  prop('ranch-radio-reel', 266, 290, 'art.kit-cable-reel-a', 44, 34),
  prop('ranch-radio-coil', 236, 294, 'art.kit-cable-coil', 34, 20, { layer: 'ground-detail', originY: 0.65 }),

  // ── 5. SUN-DOME KITCHEN GARDEN (coherent 2x2 beds with narrow aisles, edging, and tank hose) ──
  // Irrigation hose terminating at greenhouse water tank
  prop('ranch-garden-hose-elbow', 116, 566, 'art.v3-conn-hose-elbow', 18, 14, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-garden-hose-end', 132, 578, 'art.v3-conn-hose-a', 24, 10, { layer: 'ground-detail', originY: 0.5 }),
  // North stone border (leaving east entry aisle clear from greenhouse door)
  prop('ranch-garden-edge-nw', 90, 594, 'art.v3-edge-stone-corner', 20, 16),
  prop('ranch-garden-edge-n1', 124, 592, 'art.v3-edge-stone-straight', 36, 16),
  prop('ranch-garden-edge-n2', 162, 592, 'art.v3-edge-stone-straight', 36, 16),
  prop('ranch-garden-edge-n3', 194, 592, 'art.v3-edge-stone-single', 14, 14),
  // Organized 2x2 raised planting beds with narrow central aisle
  prop('ranch-bed-tomatoes', 134, 626, 'art.kit-bed-tomatoes', 72, 35),
  prop('ranch-bed-sage', 218, 626, 'art.kit-bed-sage', 62, 37),
  prop('ranch-bed-greens', 134, 670, 'art.kit-bed-greens', 68, 34),
  prop('ranch-bed-succulents', 218, 670, 'art.kit-bed-succulents', 64, 30),
  // South timber border & east stone accent framing the enclosed kitchen garden
  prop('ranch-garden-edge-sw', 90, 684, 'art.v3-edge-wood-corner', 20, 16),
  prop('ranch-garden-edge-s1', 124, 686, 'art.v3-edge-wood-straight', 36, 14),
  prop('ranch-garden-edge-s2', 166, 686, 'art.v3-edge-wood-straight', 36, 14),
  prop('ranch-garden-edge-s3', 208, 686, 'art.v3-edge-wood-straight', 36, 14),
  prop('ranch-garden-edge-se', 252, 684, 'art.v3-edge-wood-post', 12, 16),
  prop('ranch-garden-edge-e1', 260, 628, 'art.v3-edge-stone-single', 14, 14),
  prop('ranch-garden-edge-e2', 260, 658, 'art.v3-edge-stone-single', 14, 14),
  // Garden water barrels & hand tools tucked beside greenhouse
  prop('ranch-garden-barrels', 96, 548, 'art.kit-fuel-barrels', 52, 34),
  prop('ranch-garden-tools', 274, 568, 'art.kit-toolbox-open', 30, 21),
  prop('ranch-garden-grass-1', 86, 644, 'art.kit-grass-tuft-a', 28, 23),

  // ── 6. WORKSHOP MAINTENANCE APRON (worn ground decal + tightly grouped repair equipment) ──
  prop('ranch-workshop-apron', 448, 804, 'art.v3-workshop-apron', 160, 96, { layer: 'ground-detail', originY: 0.5, opacity: 0.88 }),
  prop('ranch-maint-rack', 216, 822, 'art.kit-storage-rack', 40, 40),
  prop('ranch-maint-tanks', 254, 846, 'art.kit-gas-tanks', 32, 41),
  prop('ranch-maint-crates', 320, 852, 'art.kit-crates-stack', 52, 28),
  prop('ranch-maint-parts', 386, 848, 'art.kit-parts-crate', 38, 29),
  prop('ranch-maint-chest', 442, 774, 'art.kit-tool-chest', 48, 36),
  prop('ranch-maint-cart', 486, 796, 'art.kit-service-cart', 42, 37),
  prop('ranch-maint-spool', 444, 834, 'art.kit-cable-reel-spool', 54, 27),
  prop('ranch-maint-box', 490, 828, 'art.kit-toolbox-closed', 32, 19),

  // ── 7. WAYFARER FLIGHT OPERATIONS (clear pad perimeter, balanced guidance lights, designated loading zone) ──
  prop('ranch-pad-light-nw', 872, 536, 'art.kit-light-beacon', 26, 33),
  prop('ranch-pad-light-n', 1026, 518, 'art.kit-light-dome', 26, 13, { layer: 'ground-detail', originY: 0.6 }),
  prop('ranch-pad-light-ne', 1184, 536, 'art.kit-light-beacon', 26, 33),
  prop('ranch-pad-light-sw', 876, 646, 'art.kit-light-amber', 24, 18),
  prop('ranch-pad-light-ramp', 964, 658, 'art.kit-light-amber', 24, 18),
  prop('ranch-pad-light-se', 1176, 646, 'art.kit-light-amber', 24, 18),
  prop('ranch-windsock', 1182, 466, 'art.kit-windsock', 42, 59),
  prop('ranch-weather-post', 1134, 456, 'art.kit-weather-post', 30, 46),
  // Designated cargo loading area outside the southern pad perimeter
  prop('ranch-flight-conn', 1004, 710, 'art.v3-conn-elec-a', 24, 10, { layer: 'ground-detail', originY: 0.5 }),
  prop('ranch-flight-reel', 1026, 714, 'art.kit-cable-reel-b', 44, 34),
  prop('ranch-flight-cargo', 1076, 708, 'art.kit-crates-tarp', 54, 33),
  prop('ranch-flight-barrels', 1132, 710, 'art.kit-fuel-barrels', 52, 34),
  prop('ranch-flight-jerry', 1176, 702, 'art.kit-crates-tall', 40, 27),

  // ── 8. SOUTHERN ARRIVAL GATE & WEATHERED RANCH SIGN ──
  prop('ranch-entrance-gate', 622, 922, 'art.kit-ranch-gate', 196, 72, { originY: 0.92 }),
  prop('ranch-entrance-sign', 756, 892, 'art.kit-ranch-sign', 118, 53),
  prop('ranch-gate-rock-w', 512, 900, 'art.kit-rock-agave', 48, 27),
  prop('ranch-gate-grass-e', 706, 900, 'art.kit-grass-wide', 42, 27),

  // ── 9. NATURAL DESERT CLUSTERS (irregular pockets with open negative space between them) ──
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
  // SE Tall-Outcrop Pocket (modeled as signature desert cluster around ranch-rock-se)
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
  // Warm outer desert sand outside the ranch perimeter.
  camera: { overview: true, explorationZoom: 1.5, inspection: true, backdrop: '#C7A579' },
  ambientDescription:
    'A lived-in desert homestead connected by a natural hierarchy of boot-worn trails: a primary spine from the southern arrival gate to the cabin porch and Scout’s water bowl, a direct kitchen-garden path to the Sun-Dome greenhouse, a cable-lined service track to the consolidated radio yard, and a workshop-to-Wayfarer equipment route.',
  // Bounds and default spawn are owned by the domain (single source of truth).
  bounds: { width: GEO.widthPx, height: GEO.heightPx },
  spawns: [{ id: 'default', purpose: 'default', position: GEO.spawn }],
  terrain: {
    palette: { ground: '#D8B98E', groundAlt: '#CCA97C', path: '#B89068', cliff: '#8C442E', accent: '#929F87' },
    // Fallback rectangles kept compact; V3 organicPaths takes visual precedence on ranch.
    paths: [
      { x: 528, y: 484, width: 160, height: 112 },
    ],
    organicPaths: [
      // Primary Spine: Southern Ranch Gate -> Ranch Cabin Porch (gentle hand-worn S-curve)
      {
        kind: 'spline',
        width: 58,
        points: [
          { x: 622, y: 912 },
          { x: 636, y: 804 },
          { x: 604, y: 696 },
          { x: 586, y: 568 },
          { x: 620, y: 442 },
          { x: 608, y: 326 },
        ],
      },
      // Cabin Porch Apron & Domestic Yard Stoop
      { kind: 'courtyard', x: 608, y: 324, rx: 102, ry: 28, rotation: 0 },
      { kind: 'courtyard', x: 742, y: 332, rx: 44, ry: 20, rotation: 0.08 },
      // Secondary Equipment Route: Workshop Maintenance Apron -> Wayfarer Loading Zone & Boarding Ramp
      {
        kind: 'spline',
        width: 44,
        points: [
          { x: 466, y: 774 },
          { x: 562, y: 736 },
          { x: 680, y: 694 },
          { x: 810, y: 676 },
          { x: 926, y: 656 },
          { x: 1002, y: 628 },
        ],
      },
      // Modest worn turning patch where arrival spine meets workshop-to-pad route
      { kind: 'courtyard', x: 610, y: 716, rx: 38, ry: 22, rotation: -0.14 },
      // Garden Trail: Homestead West Porch directly -> Sun-Dome Greenhouse & Kitchen Garden
      {
        kind: 'spline',
        width: 34,
        points: [
          { x: 482, y: 336 },
          { x: 454, y: 416 },
          { x: 376, y: 468 },
          { x: 326, y: 548 },
          { x: 252, y: 594 },
        ],
      },
      // Radio Service Trail: Cabin West Porch following utility conduit -> Standing Wave Mast
      {
        kind: 'spline',
        width: 28,
        points: [
          { x: 482, y: 310 },
          { x: 410, y: 294 },
          { x: 342, y: 276 },
          { x: 292, y: 258 },
        ],
      },
      // Informal worn ground beneath the shaded Ironwood resting bench
      { kind: 'courtyard', x: 862, y: 462, rx: 46, ry: 18, rotation: 0.08 },
    ],
    groundTexture: { assetId: 'art.ground-sand', tileSize: 256, opacity: 0.6 },
    pathTexture: { assetId: 'art.path-dirt', tileSize: 256, opacity: 0.78 },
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
      // GUG-044: the boarding ramp, a few steps east of the navigation approach. Steps inside the Wayfarer.
      id: 'ranch-wayfarer-hatch',
      label: 'Boarding Ramp',
      position: { x: 1086, y: 628 },
      interaction: {
        interactionId: 'ranch-wayfarer-hatch',
        kind: 'wayfarer-hatch',
        name: 'Wayfarer Boarding Ramp',
        actionLabel: 'Board the Wayfarer',
        description: 'The boarding ramp up into the Wayfarer.',
        focus: { x: 0, y: -24 },
        anchors: [{ id: 'approach', position: { x: 0, y: 20 } }],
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
    ...RANCH_V3_DRESSING,
    ...ranchFence(),
  ],
  transitions: [
    { id: 'ranch-wayfarer-to-canyon', region: { x: 978, y: 604, width: 48, height: 48 }, destinationMapId: 'canyon', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'ranch-wayfarer' },
    { id: 'ranch-wayfarer-to-observatory', region: { x: 978, y: 604, width: 48, height: 48 }, destinationMapId: 'observatory', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'ranch-wayfarer' },
    { id: 'ranch-wayfarer-hatch-to-wayfarer', region: { x: 1062, y: 604, width: 48, height: 48 }, destinationMapId: 'wayfarer', destinationSpawnId: 'default', activationMode: 'interaction', interactionId: 'ranch-wayfarer-hatch' },
  ],
} satisfies WorldMapInput;
