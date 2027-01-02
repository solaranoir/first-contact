import { CANYON_ART_ASSETS } from './canyonArt.ts';
import { OBSERVATORY_ART_ASSETS } from './observatoryArt.ts';
import { CHARACTER_ART_ASSETS } from './characterArt.ts';
import { CHARACTER_ANIMATION_ASSETS } from './characterAnimation.ts';
import { RANCH_ART_ASSETS } from './ranchArt.ts';
import { SCOUT_ANIMATION_ASSETS } from './scoutAnimation.ts';

/**
 * World asset registry (GUG-010 §7, §19). Content refers to assets only by stable ID.
 *
 * Missing-artwork policy: every asset either *is* a procedural placeholder or names a
 * procedural `fallbackAssetId`. If an image fails to load or is absent, the renderer draws the
 * fallback and logs a development diagnostic. Collision, interaction and progression never
 * depend on artwork, so a missing asset can't break gameplay.
 */

/** Procedural painters implemented by src/game/rendering/placeholders.ts (type-checked there). */
export const PAINTER_IDS = [
  'wall',
  'mesa',
  'cabin',
  'greenhouse',
  'wayfarer-ship',
  'landing-pad',
  'console-desk',
  'structure',
  'joshua-tree',
  'cactus',
  'solar-array',
  'stone-block',
  'crate-block',
  'moon-window',
  'antenna-mast',
  'trailhead-gate',
  'blank',
  'debug-missing',
] as const;
export type PainterId = (typeof PAINTER_IDS)[number];

export interface AssetProvenance {
  creatorOrTool: string;
  date: string;
  licenseOrUsageRights: string;
  source: string;
}

export type AssetDefinition =
  | {
      id: string;
      kind: 'procedural';
      painter: PainterId;
      description: string;
    }
  | {
      id: string;
      kind: 'image';
      /** Procedural asset drawn when the image is unavailable. */
      fallbackAssetId: string;
      sourceSize: { width: number; height: number };
      provenance: AssetProvenance;
      status: 'draft' | 'technical-review' | 'art-review' | 'in-engine-review' | 'approved' | 'superseded';
      description: string;
    };

const procedural = (id: string, painter: PainterId, description: string): AssetDefinition => ({
  id,
  kind: 'procedural',
  painter,
  description,
});

/** v1.0 placeholder art, re-expressed as independent assets. */
export const PLACEHOLDER_ASSETS: readonly AssetDefinition[] = [
  procedural('placeholder.wall', 'wall', 'Perimeter cliff / bulkhead fill in the map cliff colour.'),
  procedural('placeholder.mesa', 'mesa', 'Layered sandstone mesa with sunlit bevel.'),
  procedural('placeholder.cabin', 'cabin', 'Ranch cabin roof, corrugated panel and porch deck.'),
  procedural('placeholder.greenhouse', 'greenhouse', 'Sun-dome greenhouse.'),
  procedural('placeholder.wayfarer-ship', 'wayfarer-ship', 'Wayfarer fuselage, drawn inset within its display box.'),
  procedural('placeholder.landing-pad', 'landing-pad', 'Landing-pad tarmac (ground detail).'),
  procedural('placeholder.console-desk', 'console-desk', 'Telemetry console desk; lit when power is restored.'),
  procedural('placeholder.structure', 'structure', 'Generic structural block (workshop, pillars, antenna pad).'),
  procedural('placeholder.joshua-tree', 'joshua-tree', 'Procedural Joshua tree sprite (44x52).'),
  procedural('placeholder.cactus', 'cactus', 'Procedural cactus sprite (24x30).'),
  procedural('placeholder.solar-array', 'solar-array', 'Procedural solar array sprite (64x40).'),
  procedural('placeholder.stone-block', 'stone-block', 'Milestone / boulder block.'),
  procedural('placeholder.crate-block', 'crate-block', 'Stacked supply crates.'),
  procedural('placeholder.moon-window', 'moon-window', 'Observatory desert-moon window.'),
  procedural('placeholder.antenna-mast', 'antenna-mast', 'Standing Wave mast; pennant colour and upgraded dish from state.'),
  procedural('placeholder.trailhead-gate', 'trailhead-gate', 'Observatory trailhead marker; sage when unlocked, rust when locked.'),
  procedural('placeholder.blank', 'blank', 'Draws nothing: fallback for overlay layers whose base fallback already paints them.'),
  procedural('placeholder.missing', 'debug-missing', 'Hatched box drawn when an asset ID cannot be resolved (development diagnostic).'),
];

export const ASSET_REGISTRY: ReadonlyMap<string, AssetDefinition> = new Map(
  [...PLACEHOLDER_ASSETS, ...RANCH_ART_ASSETS, ...CANYON_ART_ASSETS, ...OBSERVATORY_ART_ASSETS, ...CHARACTER_ART_ASSETS, ...CHARACTER_ANIMATION_ASSETS, ...SCOUT_ANIMATION_ASSETS].map((a) => [a.id, a]),
);

/** Builds the validator's asset view: an asset has a fallback if it is procedural or its fallback is. */
export function assetValidationView(
  registry: ReadonlyMap<string, AssetDefinition>,
): ReadonlyMap<string, { hasFallback: boolean }> {
  const view = new Map<string, { hasFallback: boolean }>();
  for (const asset of registry.values()) {
    const fallback = asset.kind === 'procedural' ? asset : registry.get(asset.fallbackAssetId);
    view.set(asset.id, { hasFallback: fallback?.kind === 'procedural' });
  }
  return view;
}
