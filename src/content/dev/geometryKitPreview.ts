import type { WorldMapInput, WorldObjectInput } from '../../world/index.ts';
import type { AssetDefinition } from '../assets/assetRegistry.ts';

/**
 * GUG-010 required demonstration: artwork replacement with independent geometry.
 *
 * A pure content transform applied to the ranch only in development (`?worldPreview=geometry-kit`).
 * It replaces the workshop's placeholder visual with the geometry-kit illustration, which has
 * different dimensions, a roof overhang and an origin offset, and adds an ironwood tree whose
 * canopy overlaps actors as a fading foreground occluder.
 *
 * Colliders, interaction anchors and IDs are untouched. Tests prove it.
 * Art is generated concept/fixture art from the GUG-010 geometry kit (not production-approved).
 */

const provenance = {
  creatorOrTool: 'GUG-010 geometry kit (generated concept / fixture art)',
  date: '2026-12-15',
  licenseOrUsageRights: 'Project-internal fixture; not approved for production (design bible §11)',
  source: 'Giddy-Up-Galaxy-Complete-Geometry-Kit.zip, downscaled with sips',
};

export const GEOMETRY_KIT_ASSETS: readonly AssetDefinition[] = [
  {
    id: 'kit.workshop-basic',
    kind: 'image',
    fallbackAssetId: 'placeholder.structure',
    sourceSize: { width: 480, height: 320 },
    provenance,
    status: 'draft',
    description: 'Workshop illustration (basic state). Roof and porch extend beyond the 192x128 footprint.',
  },
  ...(['ironwood-shadow', 'ironwood-trunk', 'ironwood-canopy'] as const).map(
    (id): AssetDefinition => ({
      id: `kit.${id}`,
      kind: 'image',
      fallbackAssetId: 'placeholder.joshua-tree',
      sourceSize: { width: 384, height: 348 },
      provenance,
      status: 'draft',
      description: `Ironwood ${id.split('-')[1]} layer; shared 640x580 source canvas, registration (320, 510).`,
    }),
  ),
];

/** Shared ironwood registration: (320, 510) on a 640x580 canvas. */
const IRONWOOD_ORIGIN = { x: 0.5, y: 510 / 580 };
const IRONWOOD_SIZE = { width: 192, height: 174 };

export const PREVIEW_IRONWOOD: WorldObjectInput = {
  id: 'preview-ironwood',
  position: { x: 880, y: 440 },
  visuals: [
    { assetId: 'kit.ironwood-shadow', displaySize: IRONWOOD_SIZE, origin: IRONWOOD_ORIGIN, layer: 'ground-detail' },
    { assetId: 'kit.ironwood-trunk', displaySize: IRONWOOD_SIZE, origin: IRONWOOD_ORIGIN },
  ],
  // Kit-proposed trunk footprint (metadata/ironwood-layers.json): the canopy never blocks movement.
  colliders: [{ id: 'trunk', kind: 'rectangle', offset: { x: -12, y: -10 }, width: 24, height: 10 }],
  occlusion: [
    {
      id: 'canopy',
      visual: { assetId: 'kit.ironwood-canopy', displaySize: IRONWOOD_SIZE, origin: IRONWOOD_ORIGIN },
      region: { id: 'canopy-region', kind: 'rectangle', offset: { x: -87, y: -143 }, width: 174, height: 88 },
      behavior: 'fade-when-actor-behind',
      minimumOpacity: 0.45,
    },
  ],
};

export function applyGeometryKitPreview(map: WorldMapInput): WorldMapInput {
  if (map.id !== 'ranch') return map;
  return {
    ...map,
    objects: [
      ...map.objects.map((obj) =>
        obj.id === 'ranch-workshop'
          ? {
              ...obj,
              // The illustration carries its own signage; the placeholder caption is not needed.
              label: undefined,
              // Visual only: 264x176 art (vs the 192x128 placeholder), ground contact at 94% of the image.
              visuals: [{ assetId: 'kit.workshop-basic', displaySize: { width: 264, height: 176 }, origin: { x: 0.5, y: 0.94 } }],
            }
          : obj,
      ),
      PREVIEW_IRONWOOD,
    ],
  };
}
