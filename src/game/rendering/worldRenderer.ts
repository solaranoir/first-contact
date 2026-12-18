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
 * Phaser adapter for a WorldMapDefinition (GUG-010 §3.4 + V2/V3 Ranch Atmosphere).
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
        sway.obj.setScale(sway.baseScaleX, sway.baseScaleY);
        sway.obj.setRotation(0);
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
      this.ambientSpins.length +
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
    for (const s of this.ambientSpins) s.obj.destroy();
    this.ambientSpins.length = 0;
    for (const m of this.dustMotes) m.dot.destroy();
    this.dustMotes.length = 0;
    this.terrain?.destroy();
    this.terrain = null;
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
      const tile = document.createElement('canvas');
      tile.width = size;
      tile.height = size;
      const tctx = tile.getContext('2d');
      if (tctx) {
        if (desaturateDirt) {
          // Mute saturation so paths read as boot-worn compacted desert earth rather than orange paint
          tctx.filter = 'saturate(0.58) brightness(0.96) contrast(0.94)';
        }
        tctx.drawImage(this.scene.textures.get(assetId).getSourceImage() as CanvasImageSource, 0, 0, size, size);
        if (desaturateDirt) {
          tctx.filter = 'none';
          tctx.fillStyle = 'rgba(206, 179, 142, 0.28)';
          tctx.fillRect(0, 0, size, size);
        }
      }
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
        mctx.filter = 'blur(9px)';
        mctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        mctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
        paintOrganicElements(mctx, organic, 18);
        mctx.restore();

        // Pass B: intermediate compacted earth edge
        mctx.save();
        mctx.filter = 'blur(4px)';
        mctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
        mctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
        paintOrganicElements(mctx, organic, 5);
        mctx.restore();

        // Pass C: worn trail core
        mctx.save();
        mctx.filter = 'blur(1.5px)';
        mctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
        mctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
        paintOrganicElements(mctx, organic, -4);
        mctx.restore();

        // Fill mask with compacted-earth dirt texture (desaturate Ranch path-dirt; preserve Badlands ochre contrast)
        mctx.globalCompositeOperation = 'source-in';
        const desaturateDirt = path?.assetId === 'art.path-dirt';
        const dirtFill = path ? pattern(path.assetId, path.tileSize, desaturateDirt) : null;
        mctx.fillStyle = dirtFill ?? (this.map.id === 'canyon' ? '#D2956A' : '#BA966F');
        mctx.fillRect(0, 0, width, height);

        // Stamp feathered organic paths onto the canyon/ranch ground canvas
        ctx.globalAlpha = path?.opacity ?? 0.76;
        ctx.drawImage(maskCanvas, 0, 0);
        ctx.globalAlpha = 1;
      }

      // 3. Textured perimeter sandstone cliff rims for Redshift Badlands (replaces flat brown wall blocks)
      if (this.map.id === 'canyon' && this.scene.textures.exists('art.canyon-cliff-rim')) {
        const rimFill = pattern('art.canyon-cliff-rim', 256);
        const wall = 64;
        if (rimFill) {
          ctx.save();
          ctx.fillStyle = rimFill;
          // North, South, West, East canyon walls
          ctx.fillRect(0, 0, width, wall);
          ctx.fillRect(0, height - wall, width, wall);
          ctx.fillRect(0, wall, wall, height - wall * 2);
          ctx.fillRect(width - wall, wall, wall, height - wall * 2);

          // Soft cliff drop shadow along inner perimeter (upper-left key light -> deeper shadow on N & W walls)
          const shadowN = ctx.createLinearGradient(0, wall, 0, wall + 22);
          shadowN.addColorStop(0, 'rgba(28, 16, 12, 0.42)');
          shadowN.addColorStop(1, 'rgba(28, 16, 12, 0)');
          ctx.fillStyle = shadowN;
          ctx.fillRect(wall, wall, width - wall * 2, 22);

          const shadowW = ctx.createLinearGradient(wall, 0, wall + 20, 0);
          shadowW.addColorStop(0, 'rgba(28, 16, 12, 0.36)');
          shadowW.addColorStop(1, 'rgba(28, 16, 12, 0)');
          ctx.fillStyle = shadowW;
          ctx.fillRect(wall, wall, 20, height - wall * 2);

          // Subtle warm sandstone rim bevel along inner cliff edge
          ctx.strokeStyle = 'rgba(218, 146, 94, 0.45)';
          ctx.lineWidth = 3;
          ctx.strokeRect(wall - 1, wall - 1, width - wall * 2 + 2, height - wall * 2 + 2);
          ctx.strokeStyle = 'rgba(25, 20, 18, 0.55)';
          ctx.lineWidth = 2;
          ctx.strokeRect(wall + 1, wall + 1, width - wall * 2 - 2, height - wall * 2 - 2);
          ctx.restore();
        }
      }
    } else {
      // Legacy rounded-rect path compositing (observatory & fallback)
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
      } else if (item.assetId.startsWith('art.canyon-mesa-')) {
        // Broad irregular sandstone cliff base shadow shifted down-right under each Badlands mesa
        const padX = width * 0.06;
        const footH = Math.max(26, Math.min(46, height * 0.18));
        const footY = bottomY - footH + 6;
        g.fillStyle(0x1c1210, 0.12);
        g.fillRoundedRect(x + padX + 10, footY + 3, width - padX * 2 + 8, footH + 6, 18);
        g.fillStyle(0x1c1210, 0.18);
        g.fillRoundedRect(x + padX + 6, footY, width - padX * 2 - 2, footH - 2, 14);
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
      } else if (item.assetId.startsWith('art.mast-') || item.assetId === 'art.canyon-beacon-tower') {
        g.fillStyle(0x1c1712, 0.14);
        g.fillEllipse(cx + 4, bottomY - 3, 48, 15);
        g.fillStyle(0x1c1712, 0.22);
        g.fillEllipse(cx + 2, bottomY - 4, 34, 10);
      } else if (item.assetId === 'art.wayfarer-ship') {
        g.fillStyle(0x1c1712, 0.13);
        g.fillEllipse(cx + 8, bottomY - 14, width * 0.72, 34);
        g.fillStyle(0x1c1712, 0.17);
        g.fillEllipse(cx + 4, bottomY - 15, width * 0.58, 22);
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
        item.assetId === 'art.canyon-plant-cluster'
      ) {
        g.fillStyle(0x1c1712, 0.085);
        g.fillEllipse(cx + 4, bottomY - 3, width * 0.62, Math.max(7, height * 0.14));
        g.fillEllipse(cx - 4, bottomY - 1, width * 0.44, Math.max(6, height * 0.11));
      } else if (
        item.assetId.startsWith('art.outcrop-') ||
        item.assetId.startsWith('art.kit-rock-scatter') ||
        item.assetId === 'art.canyon-boulders' ||
        item.assetId === 'art.canyon-gravel-mound' ||
        item.assetId === 'art.canyon-rock-cluster'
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
      } else if (item.assetId === 'art.canyon-station-north') {
        // Survey dish telemetry indicator pulse
        addGlow(x + width * 0.64, y + height * 0.74, 4.5, 0xe6b86e, 0.5, 1.0, 0.4, 'blink');
      } else if (item.assetId === 'art.canyon-station-ridge') {
        // Ironwood Ridge live green-sage oscilloscope screen pulse
        addGlow(x + width * 0.47, y + height * 0.58, 7.5, 0x929f87, 0.36, 1.4, 1.1);
      } else if (item.assetId === 'art.canyon-station-basin') {
        // Dry Wash Basin solar recorder status pulse
        addGlow(x + width * 0.51, y + height * 0.66, 4.5, 0xe6b86e, 0.52, 0.95, 2.1, 'blink');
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
            item.assetId.startsWith('art.canyon-grass-')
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
