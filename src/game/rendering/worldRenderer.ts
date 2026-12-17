import Phaser from 'phaser';
import { ASSET_REGISTRY, type AssetDefinition } from '../../content/index.ts';
import { TILE_SIZE, type GameState } from '../../domain/index.ts';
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
  kind: 'pennant' | 'vegetation';
  baseScaleX: number;
  phase: number;
}

interface AmbientGlowItem {
  glow: Phaser.GameObjects.Arc;
  baseAlpha: number;
  speed: number;
  phase: number;
}

interface DustMote {
  dot: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  baseAlpha: number;
  phase: number;
}

const warnedAssets = new Set<string>();

/** Assets that represent ground decals, fences, or overlays and should not cast a contact shadow. */
function shouldCastContactShadow(assetId: string, layer: string): boolean {
  if (layer !== 'world-object') return false;
  if (assetId.startsWith('art.fence-')) return false;
  if (assetId.startsWith('art.pennant-')) return false;
  if (assetId.startsWith('art.kit-cable-run')) return false;
  if (assetId.startsWith('art.kit-ground-patch')) return false;
  if (assetId.startsWith('art.kit-grass-')) return false;
  if (assetId === 'art.kit-light-dome') return false;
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

/**
 * Phaser adapter for a WorldMapDefinition (GUG-010 §3.4 + V2 Ranch Atmosphere).
 * Consumes the pure render plan and never feeds back into geometry, interaction, or progression.
 */
export class WorldRenderer {
  readonly plan: readonly RenderItem[];
  private readonly live: LiveItem[] = [];
  private readonly rings = new Map<string, Phaser.GameObjects.Arc>();
  private readonly markers = new Map<string, MarkerVisuals>();
  private readonly ambientSway: AmbientSwayItem[] = [];
  private readonly ambientGlows: AmbientGlowItem[] = [];
  private readonly dustMotes: DustMote[] = [];
  private terrain: Phaser.GameObjects.Graphics | null = null;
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

  /** Updates objective halo & chevron visibility when mission step or progress changes. */
  private syncObjectiveHighlights(state: GameState): void {
    const activeIds = objectiveInteractableIds(state);
    const key = `${state.step}|${state.location}|${[...activeIds].sort().join(',')}`;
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
        if (sway.kind === 'pennant') sway.obj.setScale(sway.baseScaleX, sway.obj.scaleY);
        else sway.obj.setRotation(0);
      }
      for (const g of this.ambientGlows) g.glow.setAlpha(g.baseAlpha);
      for (const m of this.markers.values()) {
        if (m.chevron.visible) m.chevron.setY(m.baseY - 22);
      }
      for (const mote of this.dustMotes) mote.dot.setVisible(false);
      return;
    }

    this.ambientTime += dtSeconds;
    const t = this.ambientTime;

    for (const sway of this.ambientSway) {
      if (!sway.obj.visible) continue;
      if (sway.kind === 'pennant') {
        const flutter = 1 + Math.sin(t * 2.8 + sway.phase) * 0.032;
        sway.obj.setScale(sway.baseScaleX * flutter, sway.obj.scaleY);
      } else {
        sway.obj.setRotation(Math.sin(t * 1.15 + sway.phase) * 0.014);
      }
    }

    for (const g of this.ambientGlows) {
      const pulse = 0.55 + 0.45 * Math.sin(t * g.speed + g.phase);
      g.glow.setAlpha(g.baseAlpha * pulse);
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
      (this.terrainFill ? 1 : 0) +
      (this.contactShadows ? 1 : 0) +
      this.ambientGlows.length +
      this.dustMotes.length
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
    for (const m of this.dustMotes) m.dot.destroy();
    this.dustMotes.length = 0;
    this.terrain?.destroy();
    this.terrain = null;
    this.contactShadows?.destroy();
    this.contactShadows = null;
    if (this.terrainFill) {
      this.terrainFill.image.destroy();
      this.scene.textures.remove(this.terrainFill.key);
    }
    this.terrainFill = null;
    this.lastObjectiveKey = '';
  }

  private terrainTexture(field: 'groundTexture' | 'pathTexture') {
    const spec = this.map.terrain[field];
    return spec && this.scene.textures.exists(spec.assetId) ? spec : null;
  }

  /**
   * Paints seamless ground sand and either V2 feathered organic footpaths/courtyard
   * or legacy rounded-rect paths (canyon/observatory).
   */
  private paintTerrainTextures(): void {
    const ground = this.terrainTexture('groundTexture');
    const path = this.terrainTexture('pathTexture');
    const organic = this.map.terrain.organicPaths;
    if (!ground && !path && (!organic || organic.length === 0)) return;

    const { width, height } = this.map.bounds;
    const key = `terrain-fill:${this.map.id}`;
    if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    const canvas = this.scene.textures.createCanvas(key, width, height);
    if (!canvas) return;
    const ctx = canvas.context;

    const pattern = (assetId: string, size: number) => {
      const tile = document.createElement('canvas');
      tile.width = size;
      tile.height = size;
      tile.getContext('2d')?.drawImage(this.scene.textures.get(assetId).getSourceImage() as CanvasImageSource, 0, 0, size, size);
      return ctx.createPattern(tile, 'repeat');
    };

    if (organic && organic.length > 0) {
      // 1. Base desert sand texture over full ranch
      if (ground) {
        const fill = pattern(ground.assetId, ground.tileSize);
        if (fill) {
          ctx.globalAlpha = ground.opacity;
          ctx.fillStyle = fill;
          ctx.fillRect(0, 0, width, height);
          ctx.globalAlpha = 1;
        }
      }

      // 2. Build feathered organic path alpha mask on an offscreen canvas
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = width;
      maskCanvas.height = height;
      const mctx = maskCanvas.getContext('2d');
      if (mctx) {
        // Pass A: wide soft sandy-dust shoulder feather
        mctx.save();
        mctx.filter = 'blur(8px)';
        mctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        mctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        paintOrganicElements(mctx, organic, 20);
        mctx.restore();

        // Pass B: intermediate compacted soil edge
        mctx.save();
        mctx.filter = 'blur(3.5px)';
        mctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
        mctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
        paintOrganicElements(mctx, organic, 6);
        mctx.restore();

        // Pass C: warm worn red-dirt footpath core
        mctx.save();
        mctx.filter = 'blur(1px)';
        mctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        mctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        paintOrganicElements(mctx, organic, -4);
        mctx.restore();

        // Fill mask with seamless path-dirt texture (or fallback flat path color)
        mctx.globalCompositeOperation = 'source-in';
        const dirtFill = path ? pattern(path.assetId, path.tileSize) : null;
        mctx.fillStyle = dirtFill ?? this.map.terrain.palette.path;
        mctx.fillRect(0, 0, width, height);

        // Stamp feathered organic paths onto the sand canvas
        ctx.globalAlpha = path?.opacity ?? 0.9;
        ctx.drawImage(maskCanvas, 0, 0);
        ctx.globalAlpha = 1;
      }
    } else {
      // Legacy rounded-rect path compositing (canyon & observatory)
      const pathShape = () => {
        ctx.beginPath();
        for (const p of this.map.terrain.paths) ctx.roundRect(p.x, p.y, p.width, p.height, 18);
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
    }

    canvas.refresh();
    const image = this.scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(LAYER_BASE.terrain + 0.5);
    this.terrainFill = { image, key };
  }

  /**
   * Restrained runtime contact shadows anchored beneath buildings, trees, rocks, and props,
   * shifted subtly down-right to match the upper-left key light (Critique §8).
   */
  private paintContactShadows(): void {
    if (this.map.id !== 'ranch') return;
    const g = this.scene.add.graphics().setDepth(LAYER_BASE['ground-detail'] + 0.2);
    for (const item of this.plan) {
      if (item.kind !== 'visual') continue;
      if (!shouldCastContactShadow(item.assetId, item.layer)) continue;

      const cx = item.rect.x + item.rect.width * 0.5 + 5;
      const baseY = item.rect.y + item.rect.height * 0.93 + 2;
      const w = item.rect.width * 0.84;
      const h = Math.max(8, Math.min(34, item.rect.height * 0.19));

      // Two-pass soft elliptical contact shadow (outer penumbra + tighter contact core)
      g.fillStyle(0x1c1712, 0.12);
      g.fillEllipse(cx + 2, baseY + 1, w * 1.06, h * 1.18);
      g.fillStyle(0x1c1712, 0.18);
      g.fillEllipse(cx, baseY, w * 0.86, h * 0.78);
    }
    this.contactShadows = g;
  }

  /** Subtle ranch ambient life: mast beacon, landing lights, greenhouse/lantern glow, dust motes. */
  private buildAmbientAtmosphere(): void {
    if (this.map.id !== 'ranch') return;

    const addGlow = (x: number, y: number, radius: number, color: number, baseAlpha: number, speed: number, phase: number) => {
      const glow = this.scene.add
        .circle(x, y, radius, color, baseAlpha)
        .setDepth(LAYER_BASE.atmosphere + 2);
      this.ambientGlows.push({ glow, baseAlpha, speed, phase });
    };

    // Standing Wave antenna finial pulse
    addGlow(231, 96, 8, 0xe6b86e, 0.48, 2.2, 0);
    addGlow(231, 96, 3.5, 0xfff0c8, 0.85, 2.2, 0);

    // Wayfarer flight operations landing beacons
    addGlow(880, 506, 10, 0xd6a050, 0.36, 1.8, 0.4);
    addGlow(1178, 506, 10, 0xd6a050, 0.36, 1.8, 1.9);
    addGlow(954, 634, 9, 0xd6a050, 0.34, 2.0, 1.1);

    // Warm courtyard & porch lantern halos + subtle greenhouse glass warmth
    addGlow(676, 476, 18, 0xe6b86e, 0.22, 1.1, 0.8);
    addGlow(448, 276, 16, 0xe6b86e, 0.2, 1.2, 2.1);
    addGlow(204, 494, 28, 0x929f87, 0.12, 0.8, 1.4);

    // Gentle drifting desert dust motes (deterministic placement)
    const { width, height } = this.map.bounds;
    for (let i = 0; i < 14; i++) {
      const x = ((i * 197 + 83) % width);
      const y = ((i * 131 + 110) % (height - 120)) + 60;
      const radius = i % 3 === 0 ? 2 : 1.35;
      const baseAlpha = i % 2 === 0 ? 0.24 : 0.16;
      const dot = this.scene.add
        .circle(x, y, radius, 0xf4ead6, baseAlpha)
        .setDepth(LAYER_BASE.atmosphere + 1);
      this.dustMotes.push({
        dot,
        vx: 8 + (i % 5) * 3.5,
        vy: -1.5 + (i % 3) * 1.5,
        baseAlpha,
        phase: i * 0.73,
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
        if (item.visibleWhen && !evaluateCondition(state, item.visibleWhen)) obj.setVisible(false);
        if (item.flipX && 'setFlipX' in obj) obj.setFlipX(true);

        // Register subtle ambient breeze sway on pennants, windsock, and desert flora
        if (obj instanceof Phaser.GameObjects.Image) {
          if (item.assetId.startsWith('art.pennant-') || item.assetId === 'art.kit-windsock') {
            this.ambientSway.push({
              obj,
              kind: 'pennant',
              baseScaleX: obj.scaleX,
              phase: item.rect.x * 0.01,
            });
          } else if (
            item.assetId.startsWith('art.yucca-') ||
            item.assetId.startsWith('art.kit-grass-') ||
            item.assetId.startsWith('art.kit-desert-shrub')
          ) {
            // Pivot gently around bottom-center so roots stay planted
            obj.setOrigin(0.5, 1).setPosition(item.rect.x + item.rect.width * 0.5, item.rect.y + item.rect.height);
            this.ambientSway.push({
              obj,
              kind: 'vegetation',
              baseScaleX: obj.scaleX,
              phase: (item.rect.x + item.rect.y) * 0.013,
            });
          }
        }
        return [obj];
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
      this.ambientSway.push({ obj, kind: 'vegetation', baseScaleX: obj.scaleX, phase: 0.7 });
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
    pip.fillStyle(0x192a32, 0.92);
    pip.fillPoints(
      [
        { x: obj.x, y: obj.y - 8 },
        { x: obj.x + 8, y: obj.y },
        { x: obj.x, y: obj.y + 8 },
        { x: obj.x - 8, y: obj.y },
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
      .circle(obj.x, obj.y, 12, pipColor, tracksSurvey ? (sampled ? 0.14 : 0.16) : 0.1)
      .setStrokeStyle(1.5, pipColor, 0.65)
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
