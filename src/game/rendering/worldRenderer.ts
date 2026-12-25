import Phaser from 'phaser';
import { ASSET_REGISTRY, type AssetDefinition } from '../../content/index.ts';
import { TILE_SIZE, missionStep, type GameState } from '../../domain/index.ts';
import {
  LAYER_BASE,
  buildRenderPlan,
  evaluateCondition,
  interactionAction,
  objectiveInteractableIds,
  occluderTargetOpacity,
  readWorldState,
  stateRefKey,
  type MapInteractable,
  type MarkerRenderItem,
  type OccluderRenderItem,
  type OrganicPathElement,
  type RenderItem,
  type StateCondition,
  type StateRef,
  type WorldMapDefinition,
  type WorldRect,
} from '../../world/index.ts';
import { WASH_DEPTH, boostFor, liftedDepth, skyLit, type Wash } from './lighting.ts';
import { ATMOSPHERE_PROFILES, MACHINERY_GLOWS, STILL_ALPHA, glowLevel, type AtmosphereProfile, type GlowMode } from './atmosphere.ts';
import { ACTION_BADGE_DISPLAY, ensureActionBadge, MARKER_COLORS } from './actionBadges.ts';
import { contactShadowShapes } from './contactShadows.ts';
import { PAINTERS, paintTerrain, type PaintContext } from './placeholders.ts';

interface LiveItem {
  item: RenderItem;
  objects: Phaser.GameObjects.GameObject[];
  signature: string;
}

interface MarkerVisuals {
  ring: Phaser.GameObjects.Arc;
  objectiveRing: Phaser.GameObjects.Arc;
  chevron: Phaser.GameObjects.Triangle;
  label: Phaser.GameObjects.Text;
  baseY: number;
}

interface AmbientSwayItem {
  obj: Phaser.GameObjects.Image;
  kind: 'pennant' | 'vegetation' | 'canopy';
  baseScaleX: number;
  baseScaleY: number;
  phase: number;
}

interface AmbientGlowItem {
  glow: Phaser.GameObjects.Arc;
  baseAlpha: number;
  speed: number;
  phase: number;
  mode?: GlowMode;
  /** GUG-052: shown only while every condition holds (machinery that follows the story). */
  conditions?: readonly StateCondition[];
  /** GUG-052: the machinery art this light belongs to (diagnostics). */
  source?: string;
}

interface AmbientSpinItem {
  obj: Phaser.GameObjects.Container;
  speed: number;
}

interface DustMote {
  dot: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  baseAlpha: number;
  phase: number;
}

interface WindWisp {
  wisp: Phaser.GameObjects.Ellipse;
  vx: number;
  vy: number;
  baseAlpha: number;
  phase: number;
}

const warnedAssets = new Set<string>();
/** GUG-053: how far the time-of-day wash reaches beyond the map edge. */
const WASH_MARGIN = 2400;

function drawSplineStroke(ctx: CanvasRenderingContext2D, points: readonly { x: number; y: number }[]): void {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0]!.x, points[0]!.y);
  if (points.length === 2) {
    ctx.lineTo(points[1]!.x, points[1]!.y);
  } else {
    for (let i = 1; i < points.length - 1; i++) {
      const midX = (points[i]!.x + points[i + 1]!.x) / 2;
      const midY = (points[i]!.y + points[i + 1]!.y) / 2;
      ctx.quadraticCurveTo(points[i]!.x, points[i]!.y, midX, midY);
    }
    const last = points[points.length - 1]!;
    ctx.lineTo(last.x, last.y);
  }
  ctx.stroke();
}

function paintOrganicElements(
  ctx: CanvasRenderingContext2D,
  elements: readonly OrganicPathElement[],
  widthExpand: number,
): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const el of elements) {
    if (el.kind === 'courtyard') {
      ctx.beginPath();
      ctx.ellipse(el.x, el.y, el.rx + widthExpand * 0.5, el.ry + widthExpand * 0.5, el.rotation, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineWidth = el.width + widthExpand;
      drawSplineStroke(ctx, el.points);
    }
  }
}

/** Deterministic irregular rocky breakup along canyon trail margins so trails don't look uniformly airbrushed. */
function paintCanyonTrailBreakup(ctx: CanvasRenderingContext2D, elements: readonly OrganicPathElement[]): void {
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (const el of elements) {
    if (el.kind !== 'spline') continue;
    for (let i = 0; i < el.points.length - 1; i++) {
      const a = el.points[i]!;
      const b = el.points[i + 1]!;
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(2, Math.floor(dist / 22));
      const nx = -(b.y - a.y) / Math.max(1, dist);
      const ny = (b.x - a.x) / Math.max(1, dist);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = a.x + (b.x - a.x) * t;
        const py = a.y + (b.y - a.y) * t;
        for (const side of [-1, 1]) {
          const jitter = (rand() - 0.5) * 14;
          const offset = side * (el.width * 0.44 + jitter);
          const rx = 6 + rand() * 11;
          const ry = 4 + rand() * 7;
          const rot = rand() * Math.PI;
          if (rand() > 0.46) {
            // Subtle worn scuff protruding outward
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = `rgba(255, 255, 255, ${(0.22 + rand() * 0.24).toFixed(2)})`;
          } else {
            // Subtle irregular dust encroachment carving into the edge
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillStyle = `rgba(0, 0, 0, ${(0.28 + rand() * 0.34).toFixed(2)})`;
          }
          ctx.beginPath();
          ctx.ellipse(px + nx * offset, py + ny * offset, rx, ry, rot, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}

/**
 * Phaser adapter for a WorldMapDefinition (GUG-010 §3.4 + V2/V3 Ranch & Badlands Atmosphere).
 * Consumes the pure render plan and never feeds back into geometry, interaction, or progression.
 */
export class WorldRenderer {
  readonly plan: readonly RenderItem[];
  private readonly live: LiveItem[] = [];
  private readonly rings = new Map<string, Phaser.GameObjects.Arc>();
  private readonly markers = new Map<string, MarkerVisuals>();
  /** GUG-067: every marker object, so photo mode can hide the world's interface for a clean shot. */
  private readonly markerObjects = new Set<Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Alpha>();
  private markersHidden = false;
  /** GUG-053: time-of-day wash, lamp boost, and whether markers are lifted above the wash. */
  private wash: Phaser.GameObjects.Rectangle | null = null;
  private washState = { color: 0xffffff, alpha: 0 };
  private glowBoost = 1;
  private markersLifted = false;
  private readonly ambientSway: AmbientSwayItem[] = [];
  private readonly ambientGlows: AmbientGlowItem[] = [];
  private readonly ambientSpins: AmbientSpinItem[] = [];
  private readonly dustMotes: DustMote[] = [];
  private readonly windWisps: WindWisp[] = [];
  /** GUG-052: the last state seen, for machinery lights that follow it; and the last motion mode. */
  private lastState: GameState | null = null;
  private stillAtmosphere = false;
  private terrain: Phaser.GameObjects.Graphics | null = null;
  private outerTerrain: Phaser.GameObjects.TileSprite | null = null;
  private contactShadows: Phaser.GameObjects.Graphics | null = null;
  /** Ground and path textures painted into one canvas, and its texture key (GUG-037). */
  private terrainFill: { image: Phaser.GameObjects.Image; key: string } | null = null;
  private readonly extraRegistry: ReadonlyMap<string, AssetDefinition>;
  private persistentLabels = false;
  private lastObjectiveKey = '';
  private ambientTime = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: WorldMapDefinition,
    interactables: readonly MapInteractable[],
    extraAssets: ReadonlyMap<string, AssetDefinition> = new Map(),
    private readonly imagesPending = false,
    persistentLabels = false,
  ) {
    this.plan = buildRenderPlan(map, interactables);
    this.extraRegistry = extraAssets;
    this.persistentLabels = persistentLabels;
  }

  build(state: GameState): void {
    // GUG-051: every interaction badge exists before the first marker, whichever map loads first.
    ensureActionBadge(this.scene, 'inspect', MARKER_COLORS[0]!);
    const { width, height } = this.map.bounds;
    const textured = this.terrainTexture('groundTexture') !== null;
    this.terrain = paintTerrain(this.scene, this.map.terrain, width, height, TILE_SIZE, textured).setDepth(LAYER_BASE.terrain);
    this.paintTerrainTextures();
    this.paintContactShadows();
    for (const item of this.plan) {
      const signature = this.signature(item, state);
      this.live.push({ item, signature, objects: this.instantiate(item, state) });
    }
    this.lastState = state;
    this.buildAmbientAtmosphere();
    this.syncGlowConditions();
    this.syncObjectiveHighlights(state);
  }

  /** GUG-052: machinery lights show only while their visual's state (and their own) holds. */
  private syncGlowConditions(): void {
    for (const g of this.ambientGlows) {
      if (g.conditions) g.glow.setVisible(g.conditions.every((c) => evaluateCondition(this.lastState, c)));
    }
  }

  /** GUG-052: counts and one sample, so tests can see atmosphere move, or hold still. */
  get atmosphereDiagnostics() {
    const mote = this.dustMotes[0]?.dot;
    return {
      glows: this.ambientGlows.length,
      glowsShown: this.ambientGlows.filter((g) => g.glow.visible).length,
      machinery: [...new Set(this.ambientGlows.flatMap((g) => (g.source && g.glow.visible ? [g.source] : [])))].sort(),
      spins: this.ambientSpins.length,
      sway: this.ambientSway.length,
      motes: this.dustMotes.filter((m) => m.dot.visible).length,
      wisps: this.windWisps.filter((w) => w.wisp.visible).length,
      still: this.stillAtmosphere,
      moteSample: mote ? { x: mote.x, y: mote.y } : null,
    };
  }

  /** Repaints only items whose bound state changed, and updates objective marker highlights. */
  sync(state: GameState): void {
    for (const entry of this.live) {
      if (!('bindings' in entry.item) || entry.item.bindings.length === 0) continue;
      const signature = this.signature(entry.item, state);
      if (signature === entry.signature) continue;
      for (const obj of entry.objects) {
        const idx = this.ambientSway.findIndex((s) => s.obj === obj);
        if (idx !== -1) this.ambientSway.splice(idx, 1);
        obj.destroy();
      }
      if (entry.item.kind === 'marker') {
        this.rings.delete(entry.item.interactable.id);
        this.markers.delete(entry.item.interactable.id);
      }
      entry.objects = this.instantiate(entry.item, state);
      entry.signature = signature;
    }
    this.lastState = state;
    this.syncGlowConditions();
    this.syncObjectiveHighlights(state);
  }

  /**
   * GUG-067: hides every interaction marker (badge, ring, objective highlight, label) by alpha, so
   * the visibility rules for labels and objective highlights are untouched and return as they were.
   */
  setMarkersHidden(hidden: boolean): void {
    this.markersHidden = hidden;
    for (const o of this.markerObjects) {
      if (!o.active) this.markerObjects.delete(o);
      else o.setAlpha(hidden ? 0 : 1);
    }
  }

  get markersAreHidden(): boolean {
    return this.markersHidden;
  }

  /**
   * GUG-053: time-of-day lighting. Sky-lit maps get a multiplied colour wash above every world
   * layer; interaction markers lift above it while it shows, and lamps glow brighter.
   */
  setLighting(wash: Wash): void {
    const showing = wash.alpha > 0.005;
    this.glowBoost = wash.glowBoost;
    if (!this.wash && showing && skyLit(this.map.id)) {
      const { width, height } = this.map.bounds;
      // Larger than the map, so Overview and the backdrop beyond the edge share the light.
      this.wash = this.scene.add
        .rectangle(-WASH_MARGIN, -WASH_MARGIN, width + WASH_MARGIN * 2, height + WASH_MARGIN * 2, wash.color, 1)
        .setOrigin(0, 0)
        .setDepth(WASH_DEPTH)
        .setBlendMode(Phaser.BlendModes.MULTIPLY);
    }
    if (this.wash) {
      this.wash.setFillStyle(wash.color, 1).setAlpha(wash.alpha).setVisible(showing);
    }
    if (showing !== this.markersLifted) {
      this.markersLifted = showing;
      for (const o of this.markerObjects) {
        if (!o.active) this.markerObjects.delete(o);
        else this.applyMarkerDepth(o);
      }
    }
    this.washState = { color: wash.color, alpha: showing ? wash.alpha : 0 };
  }

  private applyMarkerDepth(o: Phaser.GameObjects.GameObject): void {
    const base = o.getData('baseDepth') as number | undefined;
    if (base === undefined || !('setDepth' in o)) return;
    (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(this.markersLifted ? liftedDepth(base) : base);
  }

  /** GUG-053: the wash now, and whether markers sit above it. */
  get lightingDiagnostics() {
    return { washColor: this.washState.color, washAlpha: this.washState.alpha, markersLifted: this.markersLifted, glowBoost: this.glowBoost };
  }

  /** Toggle persistent landmark labels (accessibility / navigation-assistance mode). */
  setPersistentLabels(enabled: boolean): void {
    this.persistentLabels = enabled;
    for (const m of this.markers.values()) {
      m.label.setVisible(enabled);
    }
  }

  /**
   * Shows the extended outer desert tile backdrop only when Overview camera reveals beyond map
   * bounds (Redshift Badlands). GUG-015: in Canvas mode a TileSprite owns a canvas as large as
   * itself (2560 × 1536, 15 MB here), so it exists only while shown, not hidden all the time.
   */
  setOverviewBackdropVisible(visible: boolean): void {
    if (!visible) {
      this.outerTerrain?.destroy();
      this.outerTerrain = null;
      return;
    }
    if (this.outerTerrain || this.map.id !== 'canyon') return;
    const ground = this.terrainTexture('groundTexture');
    if (!ground) return;
    const { width, height } = this.map.bounds;
    // Extends the seamless muted terracotta tile beyond the map, aligned on 256 px tile multiples.
    this.outerTerrain = this.scene.add
      .tileSprite(-512, -256, width + 1024, height + 512, ground.assetId)
      .setOrigin(0, 0)
      .setTileScale(ground.tileSize / 512, ground.tileSize / 512)
      .setAlpha(ground.opacity)
      .setDepth(LAYER_BASE.terrain + 0.25);
  }

  /** Updates objective halo & chevron visibility when mission step or progress changes. */
  private syncObjectiveHighlights(state: GameState): void {
    const activeIds = objectiveInteractableIds(state);
    const key = `${missionStep(state)}|${state.location}|${[...activeIds].sort().join(',')}`;
    if (key === this.lastObjectiveKey) return;
    this.lastObjectiveKey = key;

    for (const [id, m] of this.markers.entries()) {
      const isObj = activeIds.has(id);
      m.objectiveRing.setVisible(isObj);
      m.chevron.setVisible(isObj);
    }
  }

  /** Interaction beacon rings, for the pulse animation. */
  get markerRings(): ReadonlyMap<string, Phaser.GameObjects.Arc> {
    return this.rings;
  }

  /**
   * Advances the ambient animation. GUG-052: under reduced motion everything holds still instead:
   * plants and pennants rest, lights glow steadily, fans stop, and dust and wind wisps stay where
   * they are as faint still specks and streaks (a still alternative, not an absence).
   */
  updateAmbient(dtSeconds: number, reducedMotion: boolean): void {
    this.stillAtmosphere = reducedMotion;
    if (reducedMotion) {
      for (const sway of this.ambientSway) {
        sway.obj.setScale(sway.baseScaleX, sway.baseScaleY);
        sway.obj.setRotation(0);
      }
      for (const g of this.ambientGlows) {
        g.glow.setAlpha(Math.min(1, g.baseAlpha * glowLevel(g.mode ?? 'smooth', 0, g.speed, g.phase, true) * boostFor(g.glow.radius, this.glowBoost)));
      }
      for (const m of this.markers.values()) {
        if (m.chevron.visible) m.chevron.setY(m.baseY - 22);
      }
      for (const mote of this.dustMotes) mote.dot.setVisible(true).setAlpha(mote.baseAlpha * STILL_ALPHA);
      for (const w of this.windWisps) w.wisp.setVisible(true).setAlpha(w.baseAlpha * STILL_ALPHA);
      return;
    }

    this.ambientTime += dtSeconds;
    const t = this.ambientTime;

    for (const sway of this.ambientSway) {
      if (!sway.obj.visible) continue;
      if (sway.kind === 'pennant') {
        const flutter = 1 + Math.sin(t * 2.8 + sway.phase) * 0.032;
        sway.obj.setScale(sway.baseScaleX * flutter, sway.baseScaleY);
      } else if (sway.kind === 'canopy') {
        // Very restrained outer-leaf rustle for the Ironwood canopy
        sway.obj.setRotation(Math.sin(t * 0.85 + sway.phase) * 0.0055);
        const leafBreath = 1 + Math.sin(t * 1.1 + sway.phase) * 0.006;
        sway.obj.setScale(sway.baseScaleX * leafBreath, sway.baseScaleY);
      } else {
        sway.obj.setRotation(Math.sin(t * 1.15 + sway.phase) * 0.012);
      }
    }

    for (const spin of this.ambientSpins) {
      spin.obj.rotation += spin.speed * dtSeconds;
    }

    for (const g of this.ambientGlows) {
      if (!g.glow.visible) continue;
      g.glow.setAlpha(Math.min(1, g.baseAlpha * glowLevel(g.mode ?? 'smooth', t, g.speed, g.phase, false) * boostFor(g.glow.radius, this.glowBoost)));
    }

    for (const m of this.markers.values()) {
      if (!m.chevron.visible) continue;
      m.chevron.setY(m.baseY - 22 + Math.sin(t * 3.1) * 3);
      m.objectiveRing.setScale(1 + Math.sin(t * 2.4) * 0.12);
    }

    const { width, height } = this.map.bounds;
    for (const mote of this.dustMotes) {
      mote.dot.setVisible(true);
      let nx = mote.dot.x + mote.vx * dtSeconds;
      let ny = mote.dot.y + (mote.vy + Math.sin(t * 0.9 + mote.phase) * 4) * dtSeconds;
      if (nx > width + 16) nx = -16;
      if (ny > height + 16) ny = -16;
      if (ny < -16) ny = height + 16;
      mote.dot.setPosition(nx, ny);
      mote.dot.setAlpha(mote.baseAlpha * (0.65 + 0.35 * Math.sin(t * 1.3 + mote.phase)));
    }

    for (const w of this.windWisps) {
      w.wisp.setVisible(true);
      let nx = w.wisp.x + w.vx * dtSeconds;
      let ny = w.wisp.y + (w.vy + Math.sin(t * 0.55 + w.phase) * 2.4) * dtSeconds;
      if (nx > width + 110) nx = -110;
      if (ny > height + 40) ny = -40;
      if (ny < -40) ny = height + 40;
      w.wisp.setPosition(nx, ny);
      const gust = 0.45 + 0.55 * Math.sin(t * 0.65 + w.phase);
      w.wisp.setAlpha(w.baseAlpha * gust);
    }
  }

  /** Fades occluders the actor is behind. Instant under reduced motion, eased otherwise. */
  updateOcclusion(actorBox: WorldRect, reducedMotion: boolean, dtSeconds: number): void {
    for (const entry of this.live) {
      if (entry.item.kind !== 'occluder' || entry.item.behavior !== 'fade-when-actor-behind') continue;
      const target = occluderTargetOpacity(entry.item, actorBox);
      for (const obj of entry.objects) {
        const alphaObj = obj as unknown as Phaser.GameObjects.Components.Alpha;
        alphaObj.setAlpha(reducedMotion ? target : Phaser.Math.Linear(alphaObj.alpha, target, Math.min(1, dtSeconds * 10)));
      }
    }
  }

  /** Number of live display objects (for cleanup diagnostics). */
  get displayObjectCount(): number {
    return (
      this.live.reduce((n, e) => n + e.objects.length, 0) +
      (this.terrain ? 1 : 0) +
      (this.outerTerrain ? 1 : 0) +
      (this.terrainFill ? 1 : 0) +
      (this.contactShadows ? 1 : 0) +
      this.ambientGlows.length +
      this.ambientSpins.length +
      this.dustMotes.length +
      this.windWisps.length
    );
  }

  destroy(): void {
    this.wash?.destroy();
    this.wash = null;
    for (const entry of this.live) for (const obj of entry.objects) obj.destroy();
    this.live.length = 0;
    this.rings.clear();
    this.markers.clear();
    this.ambientSway.length = 0;
    for (const g of this.ambientGlows) g.glow.destroy();
    this.ambientGlows.length = 0;
    for (const s of this.ambientSpins) s.obj.destroy();
    this.ambientSpins.length = 0;
    for (const m of this.dustMotes) m.dot.destroy();
    this.dustMotes.length = 0;
    for (const w of this.windWisps) w.wisp.destroy();
    this.windWisps.length = 0;
    this.terrain?.destroy();
    this.terrain = null;
    this.outerTerrain?.destroy();
    this.outerTerrain = null;
    this.contactShadows?.destroy();
    this.contactShadows = null;
    if (this.terrainFill) {
      this.terrainFill.image.destroy();
    }
    this.terrainFill = null;
    this.lastObjectiveKey = '';
  }

  private terrainTexture(field: 'groundTexture' | 'pathTexture') {
    const spec = this.map.terrain[field];
    return spec && this.scene.textures.exists(spec.assetId) ? spec : null;
  }

  /**
   * Paints seamless ground sand and either V3 feathered, muted compacted-earth footpaths
   * or legacy rounded-rect paths (canyon/observatory). Static per map so cached across transitions.
   */
  private paintTerrainTextures(): void {
    const ground = this.terrainTexture('groundTexture');
    const path = this.terrainTexture('pathTexture');
    const organic = this.map.terrain.organicPaths;
    if (!ground && !path && (!organic || organic.length === 0)) return;

    const { width, height } = this.map.bounds;


    const key = `terrain-fill:${this.map.id}:${ground?.assetId ?? 'none'}:${path?.assetId ?? 'none'}`;
    if (this.scene.textures.exists(key)) {
      const image = this.scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(LAYER_BASE.terrain + 0.5);
      this.terrainFill = { image, key };
      return;
    }
    const canvas = this.scene.textures.createCanvas(key, width, height);
    if (!canvas) return;
    const ctx = canvas.context;

    const pattern = (assetId: string, size: number, desaturateDirt = false) => {
      // tileSize is the repeat's width; its height follows the image (GUG-046 walkway is 48 × 256).
      const source = this.scene.textures.get(assetId).getSourceImage() as HTMLImageElement;
      const tile = document.createElement('canvas');
      tile.width = size;
      tile.height = Math.round((size * source.height) / source.width);
      const tctx = tile.getContext('2d');
      if (tctx) {
        if (desaturateDirt) {
          // Mute saturation so paths read as boot-worn compacted desert earth rather than orange paint
          tctx.filter = 'saturate(0.58) brightness(0.96) contrast(0.94)';
        }
        tctx.drawImage(source, 0, 0, tile.width, tile.height);
        if (desaturateDirt) {
          tctx.filter = 'none';
          tctx.fillStyle = 'rgba(206, 179, 142, 0.28)';
          tctx.fillRect(0, 0, tile.width, tile.height);
        }
      }
      return ctx.createPattern(tile, 'repeat');
    };

    if (organic && organic.length > 0) {
      // 1. Base desert sand / muted dusty terracotta texture over full map
      if (ground) {
        const fill = pattern(ground.assetId, ground.tileSize);
        if (fill) {
          ctx.globalAlpha = ground.opacity;
          ctx.fillStyle = fill;
          ctx.fillRect(0, 0, width, height);
          ctx.globalAlpha = 1;
        }
      }

      // 1b. Redshift Badlands V3 calm tonal variation: broad, quiet sediment washes + darker
      // geological grounding collars immediately beneath the 5 major mesas (Review §1 & §5).
      if (this.map.id === 'canyon') {
        const qw = Math.max(1, Math.round(width / 4));
        const qh = Math.max(1, Math.round(height / 4));

        const toneCanvas = document.createElement('canvas');
        toneCanvas.width = qw;
        toneCanvas.height = qh;
        const tctx = toneCanvas.getContext('2d');
        if (tctx) {
          tctx.save();
          tctx.scale(0.25, 0.25);
          tctx.filter = 'blur(8px)';
          // Broad warm sun-bleached basin drifts (gentle tonal variation, zero noisy pebble clutter)
          tctx.fillStyle = 'rgba(218, 166, 128, 0.14)';
          const warmDrifts: ReadonlyArray<[number, number, number, number, number]> = [
            [420, 440, 210, 120, -0.18],
            [860, 460, 220, 130, 0.14],
            [640, 720, 190, 110, -0.12],
            [1150, 290, 200, 105, -0.1],
            [210, 680, 180, 110, 0.2],
          ];
          for (const [px, py, rx, ry, rot] of warmDrifts) {
            tctx.beginPath();
            tctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
            tctx.fill();
          }

          // Darker eroded sediment collars immediately beneath the 5 major B1 geological formations
          tctx.filter = 'blur(5.5px)';
          tctx.fillStyle = 'rgba(92, 46, 26, 0.24)';
          const mesaCollars: ReadonlyArray<[number, number, number, number, number]> = [
            [214, 338, 174, 86, -0.06], // West Mesa extending westward
            [712, 344, 152, 84, 0.04], // Red Butte central grounding
            [338, 848, 204, 92, -0.04], // South Rim escarpment grounding
            [1078, 834, 292, 102, 0.03], // Iron Wall massive SE grounding
            [1238, 542, 158, 92, 0.06], // East Spire vertical pinnacle grounding
          ];
          for (const [cx, cy, rx, ry, rot] of mesaCollars) {
            tctx.beginPath();
            tctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
            tctx.fill();
          }
          tctx.restore();
          ctx.drawImage(toneCanvas, 0, 0, width, height);
        }
      }

      // 2. Build feathered organic path alpha mask at 1/2 resolution (4x faster software blur)
      const hw = Math.max(1, Math.round(width / 2));
      const hh = Math.max(1, Math.round(height / 2));
      const halfMask = document.createElement('canvas');
      halfMask.width = hw;
      halfMask.height = hh;
      const hmctx = halfMask.getContext('2d');
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = width;
      maskCanvas.height = height;
      const mctx = maskCanvas.getContext('2d');
      if (hmctx && mctx) {
        hmctx.scale(0.5, 0.5);
        // Pass A: wide soft sandy-dust shoulder feather
        hmctx.save();
        hmctx.filter = this.map.id === 'canyon' ? 'blur(4px)' : 'blur(4.5px)';
        hmctx.fillStyle = this.map.id === 'canyon' ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.24)';
        hmctx.strokeStyle = this.map.id === 'canyon' ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.24)';
        paintOrganicElements(hmctx, organic, this.map.id === 'canyon' ? 16 : 18);
        hmctx.restore();

        // Pass B: intermediate compacted earth edge
        hmctx.save();
        hmctx.filter = this.map.id === 'canyon' ? 'blur(2px)' : 'blur(2px)';
        hmctx.fillStyle = this.map.id === 'canyon' ? 'rgba(255, 255, 255, 0.68)' : 'rgba(255, 255, 255, 0.56)';
        hmctx.strokeStyle = this.map.id === 'canyon' ? 'rgba(255, 255, 255, 0.68)' : 'rgba(255, 255, 255, 0.56)';
        paintOrganicElements(hmctx, organic, 5);
        hmctx.restore();

        // Pass C: smooth compacted sandstone trail core (clearly readable navigation hierarchy, Review §3)
        hmctx.save();
        hmctx.filter = 'blur(0.75px)';
        hmctx.fillStyle = this.map.id === 'canyon' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(255, 255, 255, 0.86)';
        hmctx.strokeStyle = this.map.id === 'canyon' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(255, 255, 255, 0.86)';
        paintOrganicElements(hmctx, organic, this.map.id === 'canyon' ? -2 : -4);
        hmctx.restore();

        // Pass D (Redshift Badlands): subtle irregular edge breakup without erasing trail continuity
        if (this.map.id === 'canyon') {
          hmctx.save();
          hmctx.filter = 'blur(1.5px)';
          paintCanyonTrailBreakup(hmctx, organic);
          hmctx.restore();
        }

        // Upscale mask & fill with full-resolution compacted-earth / weathered sandstone trail texture
        mctx.imageSmoothingEnabled = true;
        mctx.imageSmoothingQuality = 'high';
        mctx.drawImage(halfMask, 0, 0, width, height);
        mctx.globalCompositeOperation = 'source-in';
        const desaturateDirt = path?.assetId === 'art.path-dirt';
        const dirtFill = path ? pattern(path.assetId, path.tileSize, desaturateDirt) : null;
        mctx.fillStyle = dirtFill ?? (this.map.id === 'canyon' ? '#E2BF96' : '#BA966F');
        mctx.fillRect(0, 0, width, height);

        // Stamp feathered organic paths onto the canyon/ranch ground canvas
        ctx.globalAlpha = path?.opacity ?? 0.84;
        ctx.drawImage(maskCanvas, 0, 0);
        ctx.globalAlpha = 1;
      }
    } else {
      // Legacy rounded-rect path compositing (observatory & fallback)
      const radius = this.map.terrain.pathCornerRadius ?? 18;
      const pathShape = (inset = 0, target: CanvasRenderingContext2D = ctx) => {
        target.beginPath();
        for (const p of this.map.terrain.paths) {
          target.roundRect(p.x + inset, p.y + inset, p.width - inset * 2, p.height - inset * 2, Math.max(0, radius - inset));
        }
      };
      if (ground) {
        const fill = pattern(ground.assetId, ground.tileSize);
        if (fill) {
          ctx.globalAlpha = ground.opacity;
          ctx.fillStyle = fill;
          ctx.fillRect(0, 0, width, height);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'destination-out';
          pathShape();
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        }
      }
      if (path) {
        const fill = pattern(path.assetId, path.tileSize);
        if (fill) {
          ctx.globalAlpha = path.opacity;
          ctx.fillStyle = fill;
          pathShape();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      const edge = this.map.terrain.pathEdge;
      if (edge) {
        // Band between two insets of the path union, so it follows the outline but not the
        // overlaps where paths cross.
        const band = document.createElement('canvas');
        band.width = width;
        band.height = height;
        const bctx = band.getContext('2d');
        if (bctx) {
          bctx.fillStyle = edge.color;
          pathShape(edge.inset, bctx);
          bctx.fill();
          bctx.globalCompositeOperation = 'destination-out';
          pathShape(edge.inset + edge.width, bctx);
          bctx.fill();
          ctx.globalAlpha = edge.opacity;
          ctx.drawImage(band, 0, 0);
          ctx.globalAlpha = 1;
        }
      }
    }

    canvas.refresh();
    const image = this.scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(LAYER_BASE.terrain + 0.5);
    this.terrainFill = { image, key };
  }

  /**
   * Object-type-specific contact shadows (GUG-047), shaped by `contactShadowShapes`. They are
   * drawn on one Graphics above ground detail and below actors; they never touch collision.
   */
  private paintContactShadows(): void {
    const shapes = contactShadowShapes(this.map.id, this.plan);
    if (shapes.length === 0) return;
    const g = this.scene.add.graphics().setDepth(LAYER_BASE['ground-detail'] + 0.2);
    for (const sh of shapes) {
      g.fillStyle(sh.color, sh.alpha);
      if (sh.kind === 'ellipse') g.fillEllipse(sh.cx, sh.cy, sh.width, sh.height);
      else g.fillRoundedRect(sh.x, sh.y, sh.width, sh.height, sh.radius);
    }
    this.contactShadows = g;
  }

  /** Ambient life: outdoor lights, fans, dust and wind; GUG-052 adds observatory machinery and indoor dust. */
  private buildAmbientAtmosphere(): void {
    const addGlow = (
      x: number,
      y: number,
      radius: number,
      color: number,
      baseAlpha: number,
      speed: number,
      phase: number,
      mode: GlowMode = 'smooth',
      conditions?: readonly StateCondition[],
      source?: string,
    ) => {
      const glow = this.scene.add
        .circle(x, y, radius, color, baseAlpha)
        .setDepth(LAYER_BASE.atmosphere + 2);
      this.ambientGlows.push({ glow, baseAlpha, speed, phase, mode, ...(conditions ? { conditions } : {}), ...(source ? { source } : {}) });
    };

    // GUG-052: machinery lights from the table, following their visual's state and their own.
    for (const item of this.plan) {
      if (item.kind !== 'visual') continue;
      const specs = MACHINERY_GLOWS[item.assetId];
      if (!specs) continue;
      const { x, y, width, height } = item.rect;
      for (const s of specs) {
        const fx = item.flipX ? 1 - s.fx : s.fx;
        const conditions = [item.visibleWhen, s.when].filter((c): c is StateCondition => c !== undefined);
        addGlow(x + width * fx, y + height * s.fy, s.radius, s.color, s.alpha, s.speed, s.phase + x * 0.004, s.mode, conditions, item.assetId);
      }
    }

    const profile = (ATMOSPHERE_PROFILES as Readonly<Record<string, AtmosphereProfile | undefined>>)[this.map.id];
    if (!profile) return;
    if (this.map.id !== 'ranch' && this.map.id !== 'canyon') {
      this.buildDustAndWind(profile);
      return;
    }

    if (this.map.id === 'ranch') {
      // Standing Wave antenna finial pulse & cabin porch radio console indicator
      addGlow(231, 96, 8, 0xe6b86e, 0.44, 2.0, 0);
      addGlow(231, 96, 3.2, 0xfff0c8, 0.82, 2.0, 0);
      addGlow(536, 268, 4.5, 0xe6b86e, 0.55, 1.0, 0.6, 'blink');
    }

    // Data-driven ambient lights & equipment LEDs aligned directly to placed objects
    let padLightIdx = 0;
    for (const item of this.plan) {
      if (item.kind !== 'visual') continue;
      const { x, y, width, height } = item.rect;

      if (item.assetId === 'art.greenhouse') {
        const fanX = x + width * 0.305;
        const fanY = y + height * 0.855;
        const blades = this.scene.add.graphics();
        blades.fillStyle(0x4c3728, 0.72);
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5;
          const x1 = Math.cos(a - 0.24) * 6.4;
          const y1 = Math.sin(a - 0.24) * 6.4;
          const x2 = Math.cos(a + 0.24) * 6.4;
          const y2 = Math.sin(a + 0.24) * 6.4;
          blades.fillTriangle(0, 0, x1, y1, x2, y2);
        }
        blades.fillStyle(0xb98a5a, 0.9);
        blades.fillCircle(0, 0, 2.1);
        const fanContainer = this.scene.add
          .container(fanX, fanY, [blades])
          .setDepth(item.depth + 0.05);
        this.ambientSpins.push({ obj: fanContainer, speed: 1.05 });
        addGlow(x + width * 0.58, y + height * 0.42, 26, 0xe6b86e, 0.1, 0.75, 1.2);
      } else if (
        item.assetId === 'art.kit-light-beacon' ||
        item.assetId === 'art.kit-light-amber' ||
        item.assetId === 'art.kit-light-dome'
      ) {
        const phase = (padLightIdx % 2) * Math.PI + Math.floor(padLightIdx / 2) * 0.45;
        const ly = item.assetId === 'art.kit-light-beacon' ? y + 6 : y + height * 0.35;
        addGlow(x + width * 0.5, ly, 8.5, 0xd6a050, 0.32, 1.65, phase);
        addGlow(x + width * 0.5, ly, 3.0, 0xfff0c8, 0.65, 1.65, phase);
        padLightIdx += 1;
      } else if (item.assetId === 'art.kit-radio-bench') {
        addGlow(x + width * 0.36, y + height * 0.38, 4.5, 0xe6b86e, 0.5, 0.9, 1.8, 'blink');
      } else if (item.assetId === 'art.kit-elec-box') {
        addGlow(x + width * 0.52, y + height * 0.28, 3.2, 0xe6b86e, 0.48, 0.85, 2.9, 'blink');
      } else if (item.assetId === 'art.lamp-post') {
        addGlow(x + width * 0.35, y + 12, 15, 0xe6b86e, 0.18, 1.05, x * 0.01);
      } else if (item.assetId === 'art.kit-courtyard-lantern') {
        addGlow(x + width * 0.5, y + 10, 15, 0xe6b86e, 0.2, 1.1, 0.8);
      } else if (item.assetId === 'art.canyon-station-north' || item.assetId === 'art.canyon-v3-station-north') {
        addGlow(x + width * 0.64, y + height * 0.74, 5, 0xe6b86e, 0.54, 1.0, 0.4, 'blink');
      } else if (item.assetId === 'art.canyon-station-ridge' || item.assetId === 'art.canyon-v3-station-ridge') {
        addGlow(x + width * 0.47, y + height * 0.58, 8.5, 0x929f87, 0.4, 1.4, 1.1);
      } else if (item.assetId === 'art.canyon-station-basin' || item.assetId === 'art.canyon-v3-station-basin') {
        addGlow(x + width * 0.51, y + height * 0.66, 5, 0xe6b86e, 0.56, 0.95, 2.1, 'blink');
      } else if (item.assetId === 'art.canyon-v4-rig-yagi') {
        // Weathered Yagi oscilloscope trace glow
        addGlow(x + width * 0.43, y + height * 0.39, 7.5, 0xe6b86e, 0.42, 1.35, 0.4);
      } else if (item.assetId === 'art.canyon-v4-rig-loop') {
        // Cross-loop bearing gauge pulse
        addGlow(x + width * 0.51, y + height * 0.31, 5.5, 0xe6b86e, 0.48, 1.0, 1.3, 'blink');
      } else if (item.assetId === 'art.canyon-v4-rig-solar') {
        // Rugged solar rig amber status lamp
        addGlow(x + width * 0.52, y + height * 0.52, 6, 0xe6b86e, 0.54, 0.95, 2.1, 'blink');
      } else if (item.assetId === 'art.canyon-beacon-tower') {
        addGlow(x + width * 0.46, y + height * 0.15, 9, 0xe6b86e, 0.44, 1.8, x * 0.01);
        addGlow(x + width * 0.46, y + height * 0.15, 3.2, 0xfff0c8, 0.82, 1.8, x * 0.01);
      } else if (item.assetId === 'art.canyon-trail-beacon') {
        addGlow(x + width * 0.5, y + height * 0.32, 9, 0xd6a050, 0.36, 1.5, x * 0.013);
        addGlow(x + width * 0.5, y + height * 0.32, 3.2, 0xfff0c8, 0.72, 1.5, x * 0.013);
      } else if (item.assetId === 'art.canyon-solar-sensor') {
        addGlow(x + width * 0.56, y + height * 0.22, 3.8, 0xe6b86e, 0.48, 0.9, y * 0.01, 'blink');
      } else if (item.assetId === 'art.canyon-radio-camp') {
        addGlow(x + width * 0.72, y + height * 0.44, 13, 0xe6b86e, 0.24, 1.1, 0.9);
      } else if (item.assetId === 'art.canyon-stargaze-camp') {
        addGlow(x + width * 0.76, y + height * 0.62, 12, 0xe6b86e, 0.24, 1.15, 2.0);
      }
    }

    this.buildDustAndWind(profile);
  }

  /** Drifting dust motes and wind wisps from the map's atmosphere profile (GUG-052). */
  private buildDustAndWind(profile: AtmosphereProfile): void {
    const { width, height } = this.map.bounds;
    const { dust, wisps } = profile;
    for (let i = 0; i < dust.count; i++) {
      const x = (i * 211 + 83) % width;
      const y = ((i * 137 + 110) % (height - 120)) + 60;
      const radius = i % 3 === 0 ? 1.9 : 1.3;
      const baseAlpha = i % 2 === 0 ? 0.21 : 0.14;
      const dot = this.scene.add.circle(x, y, radius, dust.color, baseAlpha).setDepth(LAYER_BASE.atmosphere + 1);
      this.dustMotes.push({
        dot,
        vx: dust.driftX + (i % 4) * 3.2,
        vy: dust.driftY + (i % 3) * dust.riseStep,
        baseAlpha,
        phase: i * 0.79,
      });
    }

    // Subtle horizontal wind-gust wisps drifting across open ground.
    if (!wisps) return;
    for (let i = 0; i < wisps.count; i++) {
      const x = (i * 233 + 120) % width;
      const y = 140 + ((i * 127) % (height - 260));
      const rw = 88 + (i % 3) * 38;
      const rh = 7 + (i % 2) * 3;
      const baseAlpha = wisps.alpha + (i % 2) * 0.025;
      const wisp = this.scene.add
        .ellipse(x, y, rw, rh, wisps.color, baseAlpha)
        .setRotation(-0.04 + (i % 3) * 0.03)
        .setDepth(LAYER_BASE.atmosphere + 1);
      this.windWisps.push({
        wisp,
        vx: wisps.speed + (i % 3) * 8,
        vy: -1.5 + (i % 3) * 1.4,
        baseAlpha,
        phase: i * 1.13,
      });
    }
  }

  private stateFor(bindings: readonly StateRef[], state: GameState): Record<string, boolean | string> {
    const out: Record<string, boolean | string> = {};
    for (const b of bindings) out[b.key] = readWorldState(state, b);
    return out;
  }

  private signature(item: RenderItem, state: GameState): string {
    if (!('bindings' in item)) return '';
    return item.bindings.map((b) => `${stateRefKey(b)}=${String(readWorldState(state, b))}`).join('|');
  }

  private resolveAsset(assetId: string): AssetDefinition | undefined {
    return ASSET_REGISTRY.get(assetId) ?? this.extraRegistry.get(assetId);
  }

  private paintAsset(assetId: string, rect: WorldRect, ctx: PaintContext): Phaser.GameObjects.GameObject {
    const asset = this.resolveAsset(assetId);
    if (asset?.kind === 'image') {
      if (this.scene.textures.exists(asset.id)) {
        return this.scene.add.image(rect.x, rect.y, asset.id).setOrigin(0, 0).setDisplaySize(rect.width, rect.height);
      }
      this.warnOnce(assetId, `image not loaded; drawing fallback "${asset.fallbackAssetId}"`);
      return this.paintAsset(asset.fallbackAssetId, rect, ctx);
    }
    if (asset?.kind === 'procedural') return PAINTERS[asset.painter](this.scene, rect, ctx);
    this.warnOnce(assetId, 'unknown asset id; drawing missing-asset placeholder');
    return PAINTERS['debug-missing'](this.scene, rect, ctx);
  }

  private warnOnce(assetId: string, message: string): void {
    if (!import.meta.env.DEV || this.imagesPending || warnedAssets.has(assetId)) return;
    warnedAssets.add(assetId);
    console.warn(`[world] map "${this.map.id}" asset "${assetId}": ${message}`);
  }

  private instantiate(item: RenderItem, state: GameState): Phaser.GameObjects.GameObject[] {
    const ctx: PaintContext = {
      palette: this.map.terrain.palette,
      state: 'bindings' in item ? this.stateFor(item.bindings, state) : {},
    };
    switch (item.kind) {
      case 'visual': {
        const obj = this.paintAsset(item.assetId, item.rect, ctx) as Phaser.GameObjects.Image;
        obj.setDepth(item.depth).setAlpha(item.opacity);
        const visible = !item.visibleWhen || evaluateCondition(state, item.visibleWhen);
        if (!visible) obj.setVisible(false);
        if (item.flipX && 'setFlipX' in obj) obj.setFlipX(true);

        const created: Phaser.GameObjects.GameObject[] = [obj];

        // State-bound Observatory Pass active lantern halo (automatically appears when cable-found unlocks the pass)
        if (item.assetId === 'art.canyon-pass-active' && visible) {
          const lx = item.rect.x + item.rect.width * 0.39;
          const ly = item.rect.y + item.rect.height * 0.38;
          created.push(
            this.scene.add.circle(lx, ly, 16, 0xe6b86e, 0.26).setDepth(item.depth + 0.04),
            this.scene.add.circle(lx, ly, 5.5, 0xfff0c8, 0.72).setDepth(item.depth + 0.05),
          );
        }

        // Register subtle ambient breeze sway on pennants, survey flags, windsock, and desert flora
        if (obj instanceof Phaser.GameObjects.Image) {
          if (
            item.assetId.startsWith('art.pennant-') ||
            item.assetId === 'art.kit-windsock' ||
            item.assetId.startsWith('art.canyon-flag-')
          ) {
            this.ambientSway.push({
              obj,
              kind: 'pennant',
              baseScaleX: obj.scaleX,
              baseScaleY: obj.scaleY,
              phase: item.rect.x * 0.01,
            });
          } else if (
            item.assetId.startsWith('art.yucca-') ||
            item.assetId.startsWith('art.kit-grass-') ||
            item.assetId.startsWith('art.kit-desert-shrub') ||
            item.assetId === 'art.canyon-joshua' ||
            item.assetId === 'art.canyon-ocotillo' ||
            item.assetId.startsWith('art.canyon-grass-') ||
            item.assetId.startsWith('art.canyon-v2-flora-')
          ) {
            obj.setOrigin(0.5, 1).setPosition(item.rect.x + item.rect.width * 0.5, item.rect.y + item.rect.height);
            this.ambientSway.push({
              obj,
              kind: 'vegetation',
              baseScaleX: obj.scaleX,
              baseScaleY: obj.scaleY,
              phase: (item.rect.x + item.rect.y) * 0.013,
            });
          }
        }
        return created;
      }
      case 'occluder':
        return this.instantiateOccluder(item, ctx);
      case 'label':
        return [
          this.scene.add
            .text(item.at.x, item.at.y, item.text.toUpperCase(), {
              fontFamily: 'Arvo, Georgia, serif',
              fontSize: '12px',
              fontStyle: 'bold',
              color: '#EADCC3',
              stroke: '#192A32',
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(item.depth),
        ];
      case 'marker':
        return this.instantiateMarker(item, ctx);
    }
  }

  private instantiateOccluder(item: OccluderRenderItem, ctx: PaintContext): Phaser.GameObjects.GameObject[] {
    if (!item.assetId || !item.rect) return [];
    const obj = this.paintAsset(item.assetId, item.rect, ctx) as Phaser.GameObjects.Image;
    obj.setDepth(item.depth);
    if (item.assetId === 'art.ironwood-canopy') {
      obj.setOrigin(0.5, 0.895).setPosition(item.rect.x + item.rect.width * 0.5, item.rect.y + item.rect.height * 0.895);
      this.ambientSway.push({
        obj,
        kind: 'canopy',
        baseScaleX: obj.scaleX,
        baseScaleY: obj.scaleY,
        phase: 0.7,
      });
    }
    return [obj];
  }

  /**
   * Diegetic interaction indicator (Critique §6):
   * Small brass action badge (GUG-051) + subtle ring that never obscures artwork, paired with an
   * active-objective solar-gold highlight and optional persistent label (accessibility mode).
   */
  private instantiateMarker(item: MarkerRenderItem, ctx: PaintContext): Phaser.GameObjects.GameObject[] {
    const obj = item.interactable;
    const depth = item.depth;

    const tracksSurvey = 'survey-post-sampled' in ctx.state;
    const sampled = ctx.state['survey-post-sampled'] === true;
    const pipColor = sampled ? 0x929f87 : 0xd6a050;

    // Survey posts keep their high-contrast anchor disc so they read at Overview scale (Review §8 & §11).
    const pip = this.scene.add.graphics().setDepth(depth - 0.005);
    if (tracksSurvey) {
      pip.fillStyle(0x192a32, 0.72);
      pip.fillCircle(obj.x, obj.y, 13.5);
      pip.lineStyle(2, sampled ? 0x929f87 : 0x56777e, 0.95);
      pip.strokeCircle(obj.x, obj.y, 13.5);
    }
    // GUG-051: a badge showing what interacting does (inspect, repair, talk, travel, collect).
    const action = interactionAction(obj.kind);
    const badge = this.scene.add
      .image(obj.x, obj.y, ensureActionBadge(this.scene, action, pipColor))
      .setDisplaySize(ACTION_BADGE_DISPLAY, ACTION_BADGE_DISPLAY)
      .setDepth(depth)
      .setData('action', action);

    // Subtle diegetic ring
    const ring = this.scene.add
      .circle(obj.x, obj.y, tracksSurvey ? 16 : 12, pipColor, tracksSurvey ? (sampled ? 0.16 : 0.18) : 0.1)
      .setStrokeStyle(tracksSurvey ? 2 : 1.5, pipColor, tracksSurvey ? 0.85 : 0.65)
      .setDepth(depth - 0.01);
    this.rings.set(obj.id, ring);

    // Active objective highlight: warm solar-gold halo + subtle pointing chevron
    const objectiveRing = this.scene.add
      .circle(obj.x, obj.y, 17, 0xd6a050, 0.14)
      .setStrokeStyle(2, 0xe6b86e, 0.92)
      .setDepth(depth - 0.02)
      .setVisible(false);
    const chevron = this.scene.add
      .triangle(obj.x, obj.y - 22, 0, 0, 10, 0, 5, 7, 0xe6b86e, 0.95)
      .setStrokeStyle(1.2, 0x192a32, 0.9)
      .setDepth(depth + 0.03)
      .setVisible(false);

    const objects: Phaser.GameObjects.GameObject[] = [pip, badge, ring, objectiveRing, chevron];

    if ('power-restored' in ctx.state) {
      objects.push(
        this.scene.add
          .circle(obj.x + 10, obj.y - 10, 4.5, ctx.state['power-restored'] === true ? 0x929f87 : 0xad5035)
          .setStrokeStyle(1, 0x192a32, 0.9)
          .setDepth(depth + 0.01),
      );
    }

    // Optional persistent text label (visible only in Accessibility / Persistent Labels mode)
    const label = this.scene.add
      .text(obj.x, obj.y + 15, obj.name, {
        fontFamily: 'IBM Plex Sans, system-ui, sans-serif',
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: '#EADCC3',
        backgroundColor: 'rgba(25, 42, 50, 0.84)',
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5, 0)
      .setDepth(depth + 0.02)
      .setVisible(this.persistentLabels);

    objects.push(label);
    this.markers.set(obj.id, { ring, objectiveRing, chevron, label, baseY: obj.y });
    for (const o of objects) {
      const alpha = o as Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Alpha;
      this.markerObjects.add(alpha);
      if (this.markersHidden) alpha.setAlpha(0);
      o.setData('baseDepth', (o as unknown as Phaser.GameObjects.Components.Depth).depth);
      if (this.markersLifted) this.applyMarkerDepth(o);
    }
    return objects;
  }
}
