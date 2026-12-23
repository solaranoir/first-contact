import Phaser from 'phaser';
import { ASSET_REGISTRY, type AssetDefinition } from '../../content/index.ts';
import { TILE_SIZE, missionStep, type GameState } from '../../domain/index.ts';
import {
  LAYER_BASE,
  buildRenderPlan,
  evaluateCondition,
  objectiveInteractableIds,
  occluderTargetOpacity,
  readWorldState,
  stateRefKey,
  type MapInteractable,
  type MarkerRenderItem,
  type OccluderRenderItem,
  type OrganicPathElement,
  type RenderItem,
  type StateRef,
  type WorldMapDefinition,
  type WorldRect,
} from '../../world/index.ts';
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
  mode?: 'smooth' | 'blink';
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

/** Assets that represent ground decals, fences, or overlays and should never cast a separate shadow. */
function shouldCastContactShadow(assetId: string, layer: string): boolean {
  if (layer !== 'world-object') return false;
  if (assetId === 'art.landing-pad') return false;
  if (assetId.startsWith('art.fence-')) return false;
  if (assetId.startsWith('art.pennant-')) return false;
  if (assetId.startsWith('art.kit-cable-run')) return false;
  if (assetId.startsWith('art.kit-ground-patch')) return false;
  if (assetId.startsWith('art.kit-grass-')) return false;
  if (assetId === 'art.kit-light-dome') return false;
  if (assetId.startsWith('art.v3-gravel-')) return false;
  if (assetId.startsWith('art.v3-sand-')) return false;
  if (assetId === 'art.v3-workshop-apron') return false;
  if (assetId.startsWith('art.v3-footprints-')) return false;
  if (assetId.startsWith('art.v3-conn-')) return false;
  if (assetId.startsWith('art.canyon-wash-')) return false;
  if (assetId.startsWith('art.canyon-patch-')) return false;
  if (assetId.startsWith('art.canyon-conduit-')) return false;
  if (assetId.startsWith('art.canyon-pass-')) return false;
  if (assetId.startsWith('art.canyon-grass-')) return false;
  if (assetId.startsWith('art.canyon-v2-sediment-')) return false;
  if (assetId.startsWith('art.canyon-v2-talus-')) return false;
  if (assetId.startsWith('art.canyon-v2-wash-')) return false;
  if (assetId === 'art.canyon-v2-landing-clearing') return false;
  if (assetId === 'art.canyon-v2-leg-marks') return false;
  if (assetId.startsWith('art.canyon-v3-sediment-')) return false;
  if (assetId === 'art.canyon-v3-clearing') return false;
  if (assetId === 'art.canyon-v3-trans-slope') return false;
  if (assetId === 'art.canyon-v3-trans-channel') return false;
  if (assetId === 'art.canyon-v3-trans-sweep') return false;
  if (assetId.startsWith('art.canyon-v3-wash-')) return false;
  if (assetId.startsWith('art.canyon-v3-escarpment-')) return false;
  if (assetId === 'art.canyon-v3-cliff-junction') return false;
  if (assetId.startsWith('art.canyon-v4-pass-')) return false;
  if (assetId === 'art.canyon-v4-cliff-junction-b') return false;
  return true;
}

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
  private readonly ambientSway: AmbientSwayItem[] = [];
  private readonly ambientGlows: AmbientGlowItem[] = [];
  private readonly ambientSpins: AmbientSpinItem[] = [];
  private readonly dustMotes: DustMote[] = [];
  private readonly windWisps: WindWisp[] = [];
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
    const { width, height } = this.map.bounds;
    const textured = this.terrainTexture('groundTexture') !== null;
    this.terrain = paintTerrain(this.scene, this.map.terrain, width, height, TILE_SIZE, textured).setDepth(LAYER_BASE.terrain);
    this.paintTerrainTextures();
    this.paintContactShadows();
    for (const item of this.plan) {
      const signature = this.signature(item, state);
      this.live.push({ item, signature, objects: this.instantiate(item, state) });
    }
    this.buildAmbientAtmosphere();
    this.syncObjectiveHighlights(state);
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
    this.syncObjectiveHighlights(state);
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

  /** Advances subtle ambient ranch animations (strictly frozen under reduced motion). */
  updateAmbient(dtSeconds: number, reducedMotion: boolean): void {
    if (reducedMotion) {
      for (const sway of this.ambientSway) {
        sway.obj.setScale(sway.baseScaleX, sway.baseScaleY);
        sway.obj.setRotation(0);
      }
      for (const g of this.ambientGlows) g.glow.setAlpha(g.baseAlpha);
      for (const m of this.markers.values()) {
        if (m.chevron.visible) m.chevron.setY(m.baseY - 22);
      }
      for (const mote of this.dustMotes) mote.dot.setVisible(false);
      for (const w of this.windWisps) w.wisp.setVisible(false);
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
      if (g.mode === 'blink') {
        // Occasional soft amber status pulse on radio equipment
        const cycle = (t * g.speed + g.phase) % 4.2;
        const pulse = cycle < 0.75 ? 0.35 + 0.65 * Math.sin((cycle / 0.75) * Math.PI) : 0.25;
        g.glow.setAlpha(g.baseAlpha * pulse);
      } else {
        const pulse = 0.5 + 0.5 * Math.sin(t * g.speed + g.phase);
        g.glow.setAlpha(g.baseAlpha * (0.35 + 0.65 * pulse));
      }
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
   * Object-type-specific contact shadows sharing a consistent upper-left light direction
   * (down-right cast) without uniform elliptical ovals across both Ranch and Redshift Badlands.
   */
  private paintContactShadows(): void {
    if (this.map.id !== 'ranch' && this.map.id !== 'canyon') return;
    const g = this.scene.add.graphics().setDepth(LAYER_BASE['ground-detail'] + 0.2);

    for (const item of this.plan) {
      if (item.kind !== 'visual') continue;
      if (!shouldCastContactShadow(item.assetId, item.layer)) continue;

      const { x, y, width, height } = item.rect;
      const cx = x + width * 0.5;
      const bottomY = y + height;

      if (item.assetId === 'art.ranch-cabin' || item.assetId === 'art.workshop') {
        const padX = width * 0.05;
        const footH = item.assetId === 'art.ranch-cabin' ? 42 : 34;
        const footY = bottomY - footH + 4;
        g.fillStyle(0x1c1712, 0.1);
        g.fillRoundedRect(x + padX + 8, footY + 4, width - padX * 2 + 4, footH + 4, 14);
        g.fillStyle(0x1c1712, 0.16);
        g.fillRoundedRect(x + padX + 4, footY + 1, width - padX * 2 - 2, footH - 2, 10);
      } else if (
        item.assetId.startsWith('art.canyon-mesa-') ||
        item.assetId.startsWith('art.canyon-v2-cliff-') ||
        item.assetId.startsWith('art.canyon-v2-pass-')
      ) {
        // Soft tucked organic footing shadow beneath Badlands mesas (no protruding rectangular bars)
        const footH = Math.max(16, Math.min(28, height * 0.13));
        const footY = bottomY - footH * 0.45;
        g.fillStyle(0x1c1210, 0.09);
        g.fillEllipse(cx + 8, footY + 3, width * 0.78, footH * 1.15);
        g.fillStyle(0x1c1210, 0.14);
        g.fillEllipse(cx + 4, footY, width * 0.64, footH * 0.78);
      } else if (item.assetId === 'art.canyon-arch') {
        // Twin sandstone pillar footing shadows (leaving sunlit canyon ground beneath the arch opening)
        g.fillStyle(0x1c1210, 0.16);
        g.fillEllipse(x + width * 0.2, bottomY - 6, width * 0.3, 16);
        g.fillEllipse(x + width * 0.8, bottomY - 6, width * 0.3, 16);
      } else if (item.assetId === 'art.greenhouse') {
        g.fillStyle(0x1c1712, 0.1);
        g.fillRoundedRect(x + 14, bottomY - 26, width - 16, 30, 14);
        g.fillStyle(0x1c1712, 0.16);
        g.fillRoundedRect(x + 18, bottomY - 22, width - 26, 22, 10);
      } else if (item.assetId === 'art.ironwood-trunk') {
        const baseX = cx + 10;
        const baseY = bottomY - 12;
        const lobes = [
          { dx: -44, dy: -6, rx: 56, ry: 24, a: 0.065 },
          { dx: 36, dy: -2, rx: 62, ry: 26, a: 0.07 },
          { dx: -12, dy: 12, rx: 68, ry: 22, a: 0.065 },
          { dx: 18, dy: -16, rx: 52, ry: 22, a: 0.055 },
          { dx: -26, dy: 4, rx: 40, ry: 18, a: 0.06 },
        ];
        for (const l of lobes) {
          g.fillStyle(0x1c1712, l.a);
          g.fillEllipse(baseX + l.dx, baseY + l.dy, l.rx * 2, l.ry * 2);
        }
        g.fillStyle(0x1c1712, 0.17);
        g.fillEllipse(cx + 3, bottomY - 16, 34, 12);
      } else if (
        item.assetId.startsWith('art.mast-') ||
        item.assetId === 'art.canyon-beacon-tower' ||
        item.assetId.startsWith('art.canyon-v4-rig-')
      ) {
        g.fillStyle(0x1c1712, 0.14);
        g.fillEllipse(cx + 4, bottomY - 5, item.assetId.startsWith('art.canyon-v4-rig-') ? width * 0.64 : 48, 15);
        g.fillStyle(0x1c1712, 0.22);
        g.fillEllipse(cx + 2, bottomY - 6, item.assetId.startsWith('art.canyon-v4-rig-') ? width * 0.46 : 34, 10);
      } else if (item.assetId === 'art.wayfarer-ship' || item.assetId === 'art.canyon-wayfarer-ship') {
        g.fillStyle(0x1c1712, 0.13);
        g.fillEllipse(cx + 8, bottomY - 14, width * 0.72, 30);
        g.fillStyle(0x1c1712, 0.17);
        g.fillEllipse(cx + 4, bottomY - 15, width * 0.58, 20);
      } else if (
        item.assetId.startsWith('art.yucca-') ||
        item.assetId.startsWith('art.barrel-cactus-') ||
        item.assetId.startsWith('art.sage-shrub-') ||
        item.assetId.startsWith('art.kit-desert-shrub') ||
        item.assetId === 'art.kit-rock-agave' ||
        item.assetId === 'art.canyon-joshua' ||
        item.assetId === 'art.canyon-yucca-bloom' ||
        item.assetId === 'art.canyon-ocotillo' ||
        item.assetId === 'art.canyon-prickly-pear' ||
        item.assetId === 'art.canyon-plant-cluster' ||
        item.assetId.startsWith('art.canyon-v2-flora-')
      ) {
        g.fillStyle(0x1c1712, 0.085);
        g.fillEllipse(cx + 4, bottomY - 3, width * 0.62, Math.max(7, height * 0.14));
        g.fillEllipse(cx - 4, bottomY - 1, width * 0.44, Math.max(6, height * 0.11));
      } else if (
        item.assetId.startsWith('art.outcrop-') ||
        item.assetId.startsWith('art.kit-rock-scatter') ||
        item.assetId === 'art.canyon-boulders' ||
        item.assetId === 'art.canyon-gravel-mound' ||
        item.assetId === 'art.canyon-rock-cluster' ||
        item.assetId.startsWith('art.canyon-v2-shelf-') ||
        item.assetId === 'art.canyon-v3-trans-ledge'
      ) {
        g.fillStyle(0x1c1712, 0.11);
        g.fillRoundedRect(x + 8, bottomY - 12, width - 8, 14, 7);
        g.fillStyle(0x1c1712, 0.16);
        g.fillRoundedRect(x + 12, bottomY - 9, width - 18, 9, 5);
      } else if (item.assetId === 'art.kit-ranch-gate') {
        g.fillStyle(0x1c1712, 0.16);
        g.fillEllipse(x + 26, bottomY - 5, 34, 12);
        g.fillEllipse(x + width - 22, bottomY - 5, 34, 12);
      } else {
        const pad = Math.min(6, width * 0.08);
        const sh = Math.max(6, Math.min(14, height * 0.2));
        g.fillStyle(0x1c1712, 0.11);
        g.fillRoundedRect(x + pad + 3, bottomY - sh + 2, width - pad * 2 + 2, sh + 1, sh * 0.45);
        g.fillStyle(0x1c1712, 0.18);
        g.fillRoundedRect(x + pad + 1, bottomY - sh * 0.72 + 1, width - pad * 2 - 2, sh * 0.7, sh * 0.35);
      }
    }
    this.contactShadows = g;
  }

  /** Subtle outdoor ambient life for Standing Wave Ranch and Redshift Badlands. */
  private buildAmbientAtmosphere(): void {
    if (this.map.id !== 'ranch' && this.map.id !== 'canyon') return;

    const addGlow = (
      x: number,
      y: number,
      radius: number,
      color: number,
      baseAlpha: number,
      speed: number,
      phase: number,
      mode: 'smooth' | 'blink' = 'smooth',
    ) => {
      const glow = this.scene.add
        .circle(x, y, radius, color, baseAlpha)
        .setDepth(LAYER_BASE.atmosphere + 2);
      this.ambientGlows.push({ glow, baseAlpha, speed, phase, mode });
    };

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

    // Occasional restrained drifting desert dust particles (warm cream on Ranch, dry ochre on Badlands)
    const { width, height } = this.map.bounds;
    const isCanyon = this.map.id === 'canyon';
    const moteCount = isCanyon ? 15 : 12;
    const moteColor = isCanyon ? 0xf2d4a8 : 0xf4ead6;
    for (let i = 0; i < moteCount; i++) {
      const x = (i * 211 + 83) % width;
      const y = ((i * 137 + 110) % (height - 120)) + 60;
      const radius = i % 3 === 0 ? 1.9 : 1.3;
      const baseAlpha = i % 2 === 0 ? 0.21 : 0.14;
      const dot = this.scene.add
        .circle(x, y, radius, moteColor, baseAlpha)
        .setDepth(LAYER_BASE.atmosphere + 1);
      this.dustMotes.push({
        dot,
        vx: (isCanyon ? 10 : 7) + (i % 4) * 3.2,
        vy: -1.2 + (i % 3) * 1.2,
        baseAlpha,
        phase: i * 0.79,
      });
    }

    // Subtle horizontal desert wind-gust dust wisps drifting across open Badlands corridors
    if (isCanyon) {
      const wispCount = 7;
      for (let i = 0; i < wispCount; i++) {
        const x = (i * 233 + 120) % width;
        const y = 140 + ((i * 127) % (height - 260));
        const rw = 88 + (i % 3) * 38;
        const rh = 7 + (i % 2) * 3;
        const baseAlpha = 0.065 + (i % 2) * 0.025;
        const wisp = this.scene.add
          .ellipse(x, y, rw, rh, 0xf1d4ae, baseAlpha)
          .setRotation(-0.04 + (i % 3) * 0.03)
          .setDepth(LAYER_BASE.atmosphere + 1);
        this.windWisps.push({
          wisp,
          vx: 22 + (i % 3) * 8,
          vy: -1.5 + (i % 3) * 1.4,
          baseAlpha,
          phase: i * 1.13,
        });
      }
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
   * Small brass/amber diamond pip + subtle ring that never obscures artwork, paired with an
   * active-objective solar-gold highlight and optional persistent label (accessibility mode).
   */
  private instantiateMarker(item: MarkerRenderItem, ctx: PaintContext): Phaser.GameObjects.GameObject[] {
    const obj = item.interactable;
    const depth = item.depth;

    const tracksSurvey = 'survey-post-sampled' in ctx.state;
    const sampled = ctx.state['survey-post-sampled'] === true;
    const pipColor = sampled ? 0x929f87 : 0xd6a050;

    // Small refined brass/amber diamond indicator pin with warm center glint
    const pip = this.scene.add.graphics().setDepth(depth);
    if (tracksSurvey) {
      // High-contrast orbital-blue & midnight anchor ring so survey posts read cleanly at Overview scale (Review §8 & §11)
      pip.fillStyle(0x192a32, 0.72);
      pip.fillCircle(obj.x, obj.y, 13.5);
      pip.lineStyle(2, sampled ? 0x929f87 : 0x56777e, 0.95);
      pip.strokeCircle(obj.x, obj.y, 13.5);
    }
    pip.fillStyle(0x192a32, 0.94);
    pip.fillPoints(
      [
        { x: obj.x, y: obj.y - 8.5 },
        { x: obj.x + 8.5, y: obj.y },
        { x: obj.x, y: obj.y + 8.5 },
        { x: obj.x - 8.5, y: obj.y },
      ],
      true,
    );
    pip.fillStyle(pipColor, 1);
    pip.fillPoints(
      [
        { x: obj.x, y: obj.y - 5.5 },
        { x: obj.x + 5.5, y: obj.y },
        { x: obj.x, y: obj.y + 5.5 },
        { x: obj.x - 5.5, y: obj.y },
      ],
      true,
    );
    pip.fillStyle(0xf6eedf, 0.95);
    pip.fillCircle(obj.x, obj.y, 2.2);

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

    const objects: Phaser.GameObjects.GameObject[] = [pip, ring, objectiveRing, chevron];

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
    return objects;
  }
}
