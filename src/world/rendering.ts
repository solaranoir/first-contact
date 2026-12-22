import type { MapInteractable } from './interactions.ts';
import type {
  RenderLayer,
  StateCondition,
  StateRef,
  VisualDefinition,
  WorldMapDefinition,
  WorldObjectDefinition,
  WorldPoint,
  WorldRect,
} from './schemas.ts';

/**
 * Depth model (GUG-010 §10). Each layer occupies a disjoint depth band. Inside `world-object`,
 * depth is the ground-contact Y (sort anchor), so actors and objects interleave correctly.
 * Inside other layers, `sortOffset` orders items. Equal depths are broken by render-plan key
 * order, which is deterministic.
 */
export const LAYER_BASE: Readonly<Record<RenderLayer, number>> = Object.freeze({
  background: 0,
  terrain: 100,
  'ground-detail': 500,
  'world-object': 1000,
  foreground: 20000,
  atmosphere: 30000,
});

/** Above all world layers: in-world prompts. Debug overlays sit above that. */
export const PROMPT_DEPTH = 40000;
export const DEBUG_OVERLAY_DEPTH = 50000;

export function depthFor(layer: RenderLayer, sortY: number, sortOffset = 0): number {
  return LAYER_BASE[layer] + (layer === 'world-object' ? sortY : 0) + sortOffset;
}

/** Actors (player, companion) sort by their ground-contact Y like any world object. */
export function actorDepth(groundY: number): number {
  return depthFor('world-object', groundY);
}

export function visualRect(position: WorldPoint, visual: VisualDefinition): WorldRect {
  const ox = position.x + visual.offset.x;
  const oy = position.y + visual.offset.y;
  return {
    x: ox - visual.origin.x * visual.displaySize.width,
    y: oy - visual.origin.y * visual.displaySize.height,
    width: visual.displaySize.width,
    height: visual.displaySize.height,
  };
}

interface RenderItemBase {
  /** Stable key: `${objectId}#${part}`. */
  readonly key: string;
  readonly objectId: string;
  readonly layer: RenderLayer;
  readonly depth: number;
}

export interface VisualRenderItem extends RenderItemBase {
  readonly kind: 'visual';
  readonly assetId: string;
  readonly rect: WorldRect;
  readonly flipX: boolean;
  readonly opacity: number;
  readonly variantId?: string;
  /** Drawn only while this holds (GUG-037). Its key is also in `bindings`, so changes repaint. */
  readonly visibleWhen?: StateCondition;
  /** State values this visual's appearance depends on. */
  readonly bindings: readonly StateRef[];
}

export interface OccluderRenderItem extends RenderItemBase {
  readonly kind: 'occluder';
  readonly occlusionId: string;
  readonly behavior: 'foreground' | 'fade-when-actor-behind';
  readonly assetId?: string;
  readonly rect?: WorldRect;
  /** World-space fade region (defaults to the occluder's visual rect). */
  readonly region?: WorldRect;
  readonly minimumOpacity: number;
  readonly bindings: readonly StateRef[];
}

export interface LabelRenderItem extends RenderItemBase {
  readonly kind: 'label';
  readonly text: string;
  readonly at: WorldPoint;
}

export interface MarkerRenderItem extends RenderItemBase {
  readonly kind: 'marker';
  readonly interactable: MapInteractable;
  readonly bindings: readonly StateRef[];
}

export type RenderItem = VisualRenderItem | OccluderRenderItem | LabelRenderItem | MarkerRenderItem;

/** Adds the condition's state reference to a binding list, once. */
function withRef(bindings: readonly StateRef[], cond: StateCondition): StateRef[] {
  const ref: StateRef = cond.arg ? { key: cond.key, arg: cond.arg } : { key: cond.key };
  const same = (b: StateRef) => b.key === ref.key && b.arg === ref.arg;
  return bindings.some(same) ? [...bindings] : [...bindings, ref];
}

function objectSortY(obj: WorldObjectDefinition): number {
  return obj.position.y + obj.depth.sortAnchor.y;
}

/**
 * Builds the complete, deterministic render plan for a map. The Phaser renderer only
 * instantiates it, which keeps depth and occlusion behaviour unit-testable without a browser.
 */
export function buildRenderPlan(
  map: WorldMapDefinition,
  interactables: readonly MapInteractable[],
): readonly RenderItem[] {
  const items: RenderItem[] = [];
  const interactableByObject = new Map(interactables.map((i) => [i.objectId, i]));

  for (const obj of map.objects) {
    const sortY = objectSortY(obj);
    const visualBindings = obj.stateBindings.filter((b) => b.target === 'visual').map(({ key, arg }) => ({ key, ...(arg ? { arg } : {}) }));
    const firstVisual = obj.visuals[0];
    const firstRect = firstVisual ? visualRect(obj.position, firstVisual) : null;
    const ownerDepth = firstVisual
      ? depthFor(firstVisual.layer ?? obj.depth.layer, sortY, obj.depth.sortOffset + firstVisual.sortOffset)
      : depthFor(obj.depth.layer, sortY, obj.depth.sortOffset);

    obj.visuals.forEach((visual, index) => {
      const layer = visual.layer ?? obj.depth.layer;
      items.push({
        kind: 'visual',
        key: `${obj.id}#visual-${index}`,
        objectId: obj.id,
        layer,
        depth: depthFor(layer, sortY, obj.depth.sortOffset + visual.sortOffset),
        assetId: visual.assetId,
        rect: visualRect(obj.position, visual),
        flipX: visual.flipX,
        opacity: visual.opacity,
        ...(visual.variantId ? { variantId: visual.variantId } : {}),
        ...(visual.visibleWhen ? { visibleWhen: visual.visibleWhen } : {}),
        bindings: visual.visibleWhen ? withRef(visualBindings, visual.visibleWhen) : visualBindings,
      });
    });

    obj.occlusion.forEach((occ) => {
      const rect = occ.visual ? visualRect(obj.position, occ.visual) : undefined;
      const region = occ.region
        ? {
            x: obj.position.x + occ.region.offset.x,
            y: obj.position.y + occ.region.offset.y,
            width: occ.region.width,
            height: occ.region.height,
          }
        : rect;
      items.push({
        kind: 'occluder',
        key: `${obj.id}#occlusion-${occ.id}`,
        objectId: obj.id,
        occlusionId: occ.id,
        layer: 'foreground',
        depth: depthFor('foreground', sortY, sortY / 10000),
        behavior: occ.behavior,
        ...(occ.visual ? { assetId: occ.visual.assetId } : {}),
        ...(rect ? { rect } : {}),
        ...(region ? { region } : {}),
        minimumOpacity: occ.minimumOpacity,
        bindings: visualBindings,
      });
    });

    if (obj.label) {
      const centre = firstRect
        ? { x: firstRect.x + firstRect.width / 2, y: firstRect.y + firstRect.height / 2 }
        : { ...obj.position };
      const at = { x: centre.x + (obj.labelOffset?.x ?? 0), y: centre.y + (obj.labelOffset?.y ?? 0) };
      const layer = firstVisual?.layer ?? obj.depth.layer;
      items.push({ kind: 'label', key: `${obj.id}#label`, objectId: obj.id, layer, depth: ownerDepth + 0.25, text: obj.label, at });
    }

    const interactable = interactableByObject.get(obj.id);
    if (interactable) {
      // Markers sort with their focus point, but never beneath their own structure's artwork.
      const markerDepth = Math.max(depthFor('world-object', interactable.y), firstVisual ? ownerDepth : -Infinity) + 0.5;
      items.push({
        kind: 'marker',
        key: `${obj.id}#marker`,
        objectId: obj.id,
        layer: 'world-object',
        depth: markerDepth,
        interactable,
        bindings: obj.stateBindings.filter((b) => b.target === 'marker').map(({ key, arg }) => ({ key, ...(arg ? { arg } : {}) })),
      });
    }
  }

  // Equal depths keep authoring order (Array.prototype.sort is stable): deterministic, author-controllable
  // and identical to v1.0's draw order where overlapping walls meet.
  return Object.freeze(items.sort((a, b) => a.depth - b.depth));
}

/**
 * Target opacity for an occluder given the actor's on-screen box (world units).
 * `fade-when-actor-behind` fades when the actor overlaps the region; `foreground` never fades.
 */
export function occluderTargetOpacity(item: OccluderRenderItem, actorBox: WorldRect): number {
  if (item.behavior !== 'fade-when-actor-behind' || !item.region) return 1;
  const r = item.region;
  const overlaps =
    actorBox.x < r.x + r.width && actorBox.x + actorBox.width > r.x && actorBox.y < r.y + r.height && actorBox.y + actorBox.height > r.y;
  return overlaps ? item.minimumOpacity : 1;
}
