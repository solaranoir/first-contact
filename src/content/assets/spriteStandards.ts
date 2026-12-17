import type { WorldMapDefinition, VisualDefinition } from '../../world/index.ts';
import type { AssetDefinition } from './assetRegistry.ts';

/**
 * GUG-036 perspective and sprite standards: the measurable rules, enforced on production assets.
 * The full standard (projection, scale, lighting, export) is docs/design-bible/PERSPECTIVE-AND-SPRITE-STANDARDS.md.
 */
export const SPRITE_STANDARDS = Object.freeze({
  /** World units per tile. One world unit is one CSS pixel at gameplay zoom 1. */
  tileSize: 32,
  /** Gameplay camera zoom. */
  cameraZoom: 1,
  /** Runtime texels per world unit ("@2x"): sourceSize = displaySize × texelDensity, exactly. */
  texelDensity: 2,
  /** Largest runtime texture edge, in texels. */
  maxTextureSize: 2048,
  /** World units per metre, for scale references. */
  unitsPerMetre: 24,
  /** Standing cowgirl silhouette height range (world units, hat included). */
  characterHeight: { min: 44, max: 48 },
  /** Key contour width at gameplay scale (world units). */
  contourWidth: { min: 1, max: 2 },
  /** Key light direction in screen space (unit vector, pointing from the light). */
  lightDirection: Object.freeze({ x: 0.7071, y: 0.7071 }),
});

/** Statuses at which an asset is held to the runtime standard. Earlier statuses are concept work. */
export const STANDARD_ENFORCED_STATUSES = ['in-engine-review', 'approved'] as const;

export interface SpriteStandardIssue {
  readonly assetId: string;
  readonly where?: string;
  readonly reason: string;
}

function visualsOf(map: WorldMapDefinition): { where: string; visual: VisualDefinition }[] {
  const out: { where: string; visual: VisualDefinition }[] = [];
  for (const obj of map.objects) {
    obj.visuals.forEach((visual, i) => out.push({ where: `${map.id}/${obj.id}/visuals[${i}]`, visual }));
    for (const occ of obj.occlusion ?? []) {
      if (occ.visual) out.push({ where: `${map.id}/${obj.id}/occlusion/${occ.id}`, visual: occ.visual });
    }
  }
  return out;
}

/**
 * Checks image assets at an enforced status: integer, even and bounded texture size, and every
 * use drawn at exactly `texelDensity` texels per world unit. Procedural placeholders and assets
 * still in draft, technical or art review are not checked.
 */
export function checkSpriteStandards(
  registry: ReadonlyMap<string, AssetDefinition>,
  maps: readonly WorldMapDefinition[],
  standards = SPRITE_STANDARDS,
): SpriteStandardIssue[] {
  const issues: SpriteStandardIssue[] = [];
  const enforced = (a: AssetDefinition): a is Extract<AssetDefinition, { kind: 'image' }> =>
    a.kind === 'image' && (STANDARD_ENFORCED_STATUSES as readonly string[]).includes(a.status);

  for (const asset of registry.values()) {
    if (!enforced(asset)) continue;
    const { width, height } = asset.sourceSize;
    for (const [axis, v] of [['width', width], ['height', height]] as const) {
      if (!Number.isInteger(v) || v % 2 !== 0) issues.push({ assetId: asset.id, reason: `source ${axis} ${v} must be an even whole number of texels` });
      if (v > standards.maxTextureSize) issues.push({ assetId: asset.id, reason: `source ${axis} ${v} exceeds the ${standards.maxTextureSize} texel limit` });
    }
  }

  for (const map of maps) {
    for (const { where, visual } of visualsOf(map)) {
      const asset = registry.get(visual.assetId);
      if (!asset || !enforced(asset)) continue;
      const expected = {
        width: visual.displaySize.width * standards.texelDensity,
        height: visual.displaySize.height * standards.texelDensity,
      };
      if (asset.sourceSize.width !== expected.width || asset.sourceSize.height !== expected.height) {
        issues.push({
          assetId: asset.id,
          where,
          reason: `drawn at ${visual.displaySize.width}×${visual.displaySize.height} world units, so the source must be ${expected.width}×${expected.height} texels (${standards.texelDensity}×), not ${asset.sourceSize.width}×${asset.sourceSize.height}`,
        });
      }
    }
  }
  return issues;
}
