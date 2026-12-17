import type { ZodIssue } from 'zod';
import { checkStateCondition, checkStateRef } from './conditions.ts';
import { PLAYER_FOOTPRINT, collidersAt, isWithinBounds, resolveWorldGeometry, type ActorFootprint } from './geometry.ts';
import { WorldMapDefinitionSchema, type WorldMapDefinition, type WorldRect } from './schemas.ts';

/** Actionable diagnostic (GUG-010 §16): map, object, component, reference and reason. */
export interface WorldDiagnostic {
  mapId: string;
  objectId?: string;
  component: string;
  ref?: string;
  reason: string;
}

export function formatDiagnostic(d: WorldDiagnostic): string {
  const where = [`map "${d.mapId}"`, d.objectId ? `object "${d.objectId}"` : null, d.component].filter(Boolean).join(' › ');
  return `${where}${d.ref ? ` (${d.ref})` : ''}: ${d.reason}`;
}

export interface WorldValidationContext {
  /** Asset IDs known to the asset registry, and whether each has a procedural fallback. */
  assets: ReadonlyMap<string, { hasFallback: boolean }>;
  /** All map definitions, for transition destination checks. */
  maps: Readonly<Record<string, Pick<WorldMapDefinition, 'spawns'>>>;
  footprint?: ActorFootprint;
}

function zodDiagnostics(mapId: string, raw: unknown, issues: readonly ZodIssue[]): WorldDiagnostic[] {
  const objects = (raw as { objects?: { id?: unknown; colliders?: { kind?: unknown }[] }[] } | null)?.objects;
  return issues.map((issue) => {
    const [head, index, ...rest] = issue.path;
    if (head === 'objects' && typeof index === 'number') {
      const obj = objects?.[index];
      const objectId = typeof obj?.id === 'string' ? obj.id : `objects[${index}]`;
      const component = rest.join('.') || 'object';
      // Give unsupported shapes an explicit message rather than a bare discriminator error.
      if (rest[0] === 'colliders' && rest[2] === 'kind') {
        const kind = obj?.colliders?.[rest[1] as number]?.kind;
        return { mapId, objectId, component, reason: `unsupported collision shape "${String(kind)}"; only "rectangle" is supported` };
      }
      return { mapId, objectId, component, reason: issue.message };
    }
    return { mapId, component: issue.path.join('.') || 'map', reason: issue.message };
  });
}

const fmt = (r: WorldRect) => `x=${r.x}, y=${r.y}, w=${r.width}, h=${r.height}`;

/** Structural (Zod) then semantic validation. Returns the parsed map only when structurally valid. */
export function validateWorldMap(
  raw: unknown,
  ctx: WorldValidationContext,
): { map: WorldMapDefinition | null; diagnostics: WorldDiagnostic[] } {
  const rawId = String((raw as { id?: unknown } | null)?.id ?? 'unknown');
  const parsed = WorldMapDefinitionSchema.safeParse(raw);
  if (!parsed.success) return { map: null, diagnostics: zodDiagnostics(rawId, raw, parsed.error.issues) };

  const map = parsed.data;
  const footprint = ctx.footprint ?? PLAYER_FOOTPRINT;
  const out: WorldDiagnostic[] = [];
  const push = (d: Omit<WorldDiagnostic, 'mapId'>) => out.push({ mapId: map.id, ...d });
  const geometry = resolveWorldGeometry(map, null); // conditional colliders treated as solid
  const { width: W, height: H } = map.bounds;

  for (const field of ['groundTexture', 'pathTexture'] as const) {
    const texture = map.terrain[field];
    if (texture && !ctx.assets.get(texture.assetId)) {
      push({ component: `terrain.${field}`, ref: texture.assetId, reason: 'unknown asset id (not in asset registry)' });
    }
  }

  // Unique object IDs within the map, unique shape / anchor / occlusion IDs within an object.
  const seen = new Set<string>();
  for (const obj of map.objects) {
    if (seen.has(obj.id)) push({ objectId: obj.id, component: 'id', reason: 'duplicate object id' });
    seen.add(obj.id);

    const dupe = (ids: string[], component: string) => {
      const s = new Set<string>();
      for (const id of ids) {
        if (s.has(id)) push({ objectId: obj.id, component, ref: id, reason: 'duplicate id within object' });
        s.add(id);
      }
    };
    dupe(obj.colliders.map((c) => c.id), 'colliders');
    dupe(obj.occlusion.map((o) => o.id), 'occlusion');
    if (obj.interaction) dupe(obj.interaction.anchors.map((a) => a.id), 'interaction.anchors');

    // Colliders inside map bounds.
    obj.colliders.forEach((c, i) => {
      const r = { x: obj.position.x + c.offset.x, y: obj.position.y + c.offset.y, width: c.width, height: c.height };
      if (r.x < 0 || r.y < 0 || r.x + r.width > W || r.y + r.height > H) {
        push({ objectId: obj.id, component: `colliders[${i}]`, ref: `${c.id}: ${fmt(r)}`, reason: `collider extends outside map bounds ${W}x${H}` });
      }
      if (c.activeWhen) {
        const problem = checkStateCondition(c.activeWhen);
        if (problem) push({ objectId: obj.id, component: `colliders[${i}].activeWhen`, ref: c.id, reason: problem });
      }
    });

    obj.visuals.forEach((v, i) => {
      if (!v.visibleWhen) return;
      const problem = checkStateCondition(v.visibleWhen);
      if (problem) push({ objectId: obj.id, component: `visuals[${i}].visibleWhen`, ref: v.assetId, reason: problem });
    });

    // Asset references and fallback policy.
    const visuals = [
      ...obj.visuals.map((v, i) => [`visuals[${i}]`, v.assetId] as const),
      ...obj.occlusion.flatMap((o) => (o.visual ? [[`occlusion.${o.id}`, o.visual.assetId] as const] : [])),
    ];
    for (const [component, assetId] of visuals) {
      const asset = ctx.assets.get(assetId);
      if (!asset) push({ objectId: obj.id, component, ref: assetId, reason: 'unknown asset id (not in asset registry)' });
      else if (!asset.hasFallback) push({ objectId: obj.id, component, ref: assetId, reason: 'asset has no procedural fallback' });
    }

    obj.occlusion.forEach((o) => {
      if (o.behavior === 'fade-when-actor-behind' && !o.region && !o.visual) {
        push({ objectId: obj.id, component: `occlusion.${o.id}`, reason: 'fading occluder needs a region or a visual' });
      }
    });

    for (const binding of obj.stateBindings) {
      const problem = checkStateRef(binding);
      if (problem) push({ objectId: obj.id, component: 'stateBindings', ref: binding.key, reason: problem });
    }

    // Interaction anchors: in bounds and physically usable by the actor footprint.
    if (obj.interaction) {
      const it = obj.interaction;
      const focus = { x: obj.position.x + it.focus.x, y: obj.position.y + it.focus.y };
      if (focus.x < 0 || focus.y < 0 || focus.x > W || focus.y > H) {
        push({ objectId: obj.id, component: 'interaction.focus', ref: `${focus.x},${focus.y}`, reason: 'focus point outside map bounds' });
      }
      let usable = 0;
      for (const a of it.anchors) {
        const p = { x: obj.position.x + a.position.x, y: obj.position.y + a.position.y };
        const ref = `${a.id} at ${p.x},${p.y}`;
        if (!isWithinBounds(geometry, p, footprint)) {
          push({ objectId: obj.id, component: 'interaction.anchors', ref, reason: `anchor outside map bounds for ${footprint.width}x${footprint.height} actor footprint` });
          continue;
        }
        const hits = collidersAt(geometry, p, footprint);
        if (hits.length) {
          push({
            objectId: obj.id,
            component: 'interaction.anchors',
            ref,
            reason: `anchor blocked for ${footprint.width}x${footprint.height} actor footprint by ${hits.map((h) => `${h.objectId}/${h.shapeId}`).join(', ')}`,
          });
          continue;
        }
        usable += 1;
        const d = Math.hypot(p.x - focus.x, p.y - focus.y);
        if (d > it.activationRange) {
          push({ objectId: obj.id, component: 'interaction.anchors', ref, reason: `anchor is ${d.toFixed(1)} from focus, beyond activation range ${it.activationRange}` });
        }
      }
      if (usable === 0) push({ objectId: obj.id, component: 'interaction', ref: it.interactionId, reason: 'no usable approach anchor' });
    }
  }

  // Spawns: unique, exactly one default, clear of geometry.
  const spawnIds = new Set<string>();
  for (const s of map.spawns) {
    if (spawnIds.has(s.id)) push({ component: 'spawns', ref: s.id, reason: 'duplicate spawn id' });
    spawnIds.add(s.id);
    const ref = `${s.id} at ${s.position.x},${s.position.y}`;
    if (!isWithinBounds(geometry, s.position, footprint)) push({ component: 'spawns', ref, reason: 'spawn outside map bounds' });
    const hits = collidersAt(geometry, s.position, footprint);
    if (hits.length) push({ component: 'spawns', ref, reason: `spawn blocked by ${hits.map((h) => `${h.objectId}/${h.shapeId}`).join(', ')}` });
  }
  if (map.spawns.filter((s) => s.purpose === 'default').length !== 1) {
    push({ component: 'spawns', reason: 'map needs exactly one spawn with purpose "default"' });
  }

  // Transitions: valid destination map and spawn, interaction binding, not artwork-derived.
  const interactionIds = new Set(map.objects.flatMap((o) => (o.interaction ? [o.interaction.interactionId] : [])));
  const transitionIds = new Set<string>();
  for (const t of map.transitions) {
    if (transitionIds.has(t.id)) push({ component: 'transitions', ref: t.id, reason: 'duplicate transition id' });
    transitionIds.add(t.id);
    const dest = ctx.maps[t.destinationMapId];
    if (!dest) push({ component: 'transitions', ref: t.id, reason: `unknown destination map "${t.destinationMapId}"` });
    else if (!dest.spawns.some((s) => s.id === t.destinationSpawnId)) {
      push({ component: 'transitions', ref: t.id, reason: `destination spawn "${t.destinationSpawnId}" not found in map "${t.destinationMapId}"` });
    }
    if (t.destinationMapId === map.id) push({ component: 'transitions', ref: t.id, reason: 'transition targets its own map' });
    if (t.activationMode === 'interaction') {
      if (!t.interactionId) push({ component: 'transitions', ref: t.id, reason: 'interaction-activated transition needs interactionId' });
      else if (!interactionIds.has(t.interactionId)) push({ component: 'transitions', ref: t.id, reason: `unknown interactionId "${t.interactionId}"` });
    }
    const r = t.region;
    if (r.x < 0 || r.y < 0 || r.x + r.width > W || r.y + r.height > H) {
      push({ component: 'transitions', ref: `${t.id}: ${fmt(r)}`, reason: 'transition region outside map bounds' });
    }
  }

  return { map, diagnostics: out };
}

/**
 * Cross-map checks: globally unique interaction IDs, and arrival spawns that are not inside an
 * automatic transition of the destination map (which would re-trigger on arrival).
 */
export function validateWorldSet(maps: readonly WorldMapDefinition[]): WorldDiagnostic[] {
  const out: WorldDiagnostic[] = [];
  const owners = new Map<string, string>();
  for (const map of maps) {
    for (const obj of map.objects) {
      const id = obj.interaction?.interactionId;
      if (!id) continue;
      const prev = owners.get(id);
      if (prev) out.push({ mapId: map.id, objectId: obj.id, component: 'interaction', ref: id, reason: `duplicate interaction id (also in ${prev})` });
      owners.set(id, `${map.id}/${obj.id}`);
    }
  }
  const byId = new Map(maps.map((m) => [m.id, m]));
  for (const map of maps) {
    for (const t of map.transitions) {
      const dest = byId.get(t.destinationMapId);
      const spawn = dest?.spawns.find((s) => s.id === t.destinationSpawnId);
      if (!dest || !spawn) continue;
      for (const back of dest.transitions) {
        if (back.activationMode !== 'automatic') continue;
        const r = back.region;
        const p = spawn.position;
        if (p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height) {
          out.push({ mapId: dest.id, component: 'transitions', ref: back.id, reason: `arrival spawn "${spawn.id}" lies inside automatic transition (would re-trigger)` });
        }
      }
    }
  }
  return out;
}
