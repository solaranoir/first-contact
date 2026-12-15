import type { Location } from '../domain/index.ts';
import type { InteractableKind, WorldMapDefinition, WorldPoint } from './schemas.ts';

/** v1.0 interaction selection radius; default activation range for migrated content. */
export const DEFAULT_ACTIVATION_RANGE = 48;

export interface ResolvedAnchor {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

/**
 * Resolved interaction in world coordinates. Field names keep v1.0 `MapInteractable`
 * compatibility (x/y = focus marker, approachX/Y = primary anchor) for UI and bridge consumers.
 * Derived from WorldMapDefinition, never authored directly.
 */
export interface MapInteractable {
  readonly id: string;
  readonly objectId: string;
  readonly kind: InteractableKind;
  readonly name: string;
  readonly actionLabel: string;
  readonly description: string;
  readonly x: number;
  readonly y: number;
  readonly approachX: number;
  readonly approachY: number;
  readonly anchors: readonly ResolvedAnchor[];
  readonly activationRange: number;
  /** Derived from the single interaction-activated transition bound to this interaction, if any. */
  readonly targetLocation?: Location;
  readonly sourceId?: string;
  readonly postId?: string;
}

export function resolveInteractables(map: WorldMapDefinition): readonly MapInteractable[] {
  const out: MapInteractable[] = [];
  for (const obj of map.objects) {
    const it = obj.interaction;
    if (!it) continue;
    const anchors = it.anchors.map((a) =>
      Object.freeze({ id: a.id, x: obj.position.x + a.position.x, y: obj.position.y + a.position.y }),
    );
    const [primary] = anchors;
    if (!primary) continue; // schema guarantees >= 1 anchor
    const targets = map.transitions.filter(
      (t) => t.activationMode === 'interaction' && t.interactionId === it.interactionId,
    );
    const targetLocation = targets.length === 1 ? targets[0]?.destinationMapId : undefined;
    out.push(
      Object.freeze({
        id: it.interactionId,
        objectId: obj.id,
        kind: it.kind,
        name: it.name,
        actionLabel: it.actionLabel,
        description: it.description,
        x: obj.position.x + it.focus.x,
        y: obj.position.y + it.focus.y,
        approachX: primary.x,
        approachY: primary.y,
        anchors: Object.freeze(anchors),
        activationRange: it.activationRange,
        // Always present (possibly undefined) so every interactable shares one object shape:
        // keeps the per-frame nearest-interactable lookup monomorphic.
        targetLocation,
        sourceId: it.sourceId,
        postId: it.postId,
      }),
    );
  }
  return Object.freeze(out);
}

type Selectable = Pick<MapInteractable, 'id' | 'x' | 'y' | 'approachX' | 'approachY'> & {
  readonly anchors?: readonly ResolvedAnchor[];
  readonly activationRange?: number;
};

function distanceSq(p: WorldPoint, obj: Selectable): number {
  let best = (p.x - obj.x) ** 2 + (p.y - obj.y) ** 2;
  const anchors = obj.anchors;
  if (anchors === undefined) {
    return Math.min(best, (p.x - obj.approachX) ** 2 + (p.y - obj.approachY) ** 2);
  }
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i]!;
    const d = (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
    if (d < best) best = d;
  }
  return best;
}

export function findNearestInteractable<T extends Selectable>(
  position: WorldPoint,
  interactables: readonly T[],
  defaultRange: number = DEFAULT_ACTIVATION_RANGE,
): T | null {
  let best: T | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < interactables.length; i++) {
    const obj = interactables[i]!;
    const range = obj.activationRange ?? defaultRange;
    const d = distanceSq(position, obj);
    if (d > range * range) continue;
    if (best === null || d < bestDist || (d === bestDist && obj.id < best.id)) {
      best = obj;
      bestDist = d;
    }
  }
  return best;
}

/** The approach anchor closest to `from` (first anchor wins ties). Used by click-to-interact and landmarks. */
export function selectApproachAnchor(interactable: MapInteractable, from: WorldPoint): ResolvedAnchor {
  let best = interactable.anchors[0] ?? { id: 'approach', x: interactable.approachX, y: interactable.approachY };
  let bestDist = Infinity;
  for (const a of interactable.anchors) {
    const d = (from.x - a.x) ** 2 + (from.y - a.y) ** 2;
    if (d < bestDist) {
      best = a;
      bestDist = d;
    }
  }
  return best;
}
