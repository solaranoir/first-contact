import type { ActorFootprint } from './geometry.ts';
import type { TransitionDefinition, WorldMapDefinition, WorldPoint, WorldRect } from './schemas.ts';

function footprintOverlaps(position: WorldPoint, footprint: ActorFootprint, r: WorldRect): boolean {
  const cx = position.x + (footprint.offset?.x ?? 0);
  const cy = position.y + (footprint.offset?.y ?? 0);
  const hw = footprint.width / 2;
  const hh = footprint.height / 2;
  return cx + hw > r.x && cx - hw < r.x + r.width && cy + hh > r.y && cy - hh < r.y + r.height;
}

/** IDs of automatic transitions whose region the actor currently overlaps. */
export function automaticTransitionsAt(
  map: WorldMapDefinition,
  position: WorldPoint,
  footprint: ActorFootprint,
): Set<string> {
  const inside = new Set<string>();
  for (const t of map.transitions) {
    if (t.activationMode === 'automatic' && footprintOverlaps(position, footprint, t.region)) inside.add(t.id);
  }
  return inside;
}

/**
 * Edge-triggered automatic transitions: a transition fires only when the actor *enters* its
 * region. Seed `previouslyInside` with the arrival position so arriving inside a region never
 * fires it, which prevents ping-pong loops. Quest prerequisites stay with the domain: callers
 * dispatch TRAVEL and the reducer decides.
 */
export function stepAutomaticTransitions(
  map: WorldMapDefinition,
  position: WorldPoint,
  footprint: ActorFootprint,
  previouslyInside: ReadonlySet<string>,
): { triggered: TransitionDefinition | null; inside: Set<string> } {
  const inside = automaticTransitionsAt(map, position, footprint);
  const triggered = map.transitions.find((t) => inside.has(t.id) && !previouslyInside.has(t.id)) ?? null;
  return { triggered, inside };
}
