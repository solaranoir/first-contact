import Phaser from 'phaser';
import { ASSET_REGISTRY, type AssetDefinition } from '../../content/index.ts';
import { TILE_SIZE, type GameState } from '../../domain/index.ts';
import {
  LAYER_BASE,
  buildRenderPlan,
  evaluateCondition,
  occluderTargetOpacity,
  readWorldState,
  stateRefKey,
  type MapInteractable,
  type MarkerRenderItem,
  type OccluderRenderItem,
  type RenderItem,
  type StateRef,
  type WorldMapDefinition,
  type WorldRect,
} from '../../world/index.ts';
import { PAINTERS, paintTerrain, type PaintContext } from './placeholders.ts';

const MARKER_GLYPH: Partial<Record<MapInteractable['kind'], number>> = {
  'survey-post': 0xd6a050,
  'power-junction': 0xad5035,
  'relay-rack': 0x56777e,
  'buried-cable': 0xd6a050,
};

interface LiveItem {
  item: RenderItem;
  objects: Phaser.GameObjects.GameObject[];
  signature: string;
}

const warnedAssets = new Set<string>();

/**
 * Phaser adapter for a WorldMapDefinition (GUG-010 §3.4). It consumes the pure render plan and
 * never feeds back into geometry, interaction or progression.
 */
export class WorldRenderer {
  readonly plan: readonly RenderItem[];
  private readonly live: LiveItem[] = [];
  private readonly rings = new Map<string, Phaser.GameObjects.Arc>();
  private terrain: Phaser.GameObjects.Graphics | null = null;
  /** Ground and path textures painted into one canvas, and its texture key (GUG-037). */
  private terrainFill: { image: Phaser.GameObjects.Image; key: string } | null = null;
  private readonly extraRegistry: ReadonlyMap<string, AssetDefinition>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: WorldMapDefinition,
    interactables: readonly MapInteractable[],
    extraAssets: ReadonlyMap<string, AssetDefinition> = new Map(),
    /** Image loads are in flight (dev preview): draw fallbacks without warning; a rebuild follows. */
    private readonly imagesPending = false,
  ) {
    this.plan = buildRenderPlan(map, interactables);
    this.extraRegistry = extraAssets;
  }

  build(state: GameState): void {
    const { width, height } = this.map.bounds;
    const textured = this.terrainTexture('groundTexture') !== null;
    this.terrain = paintTerrain(this.scene, this.map.terrain, width, height, TILE_SIZE, textured).setDepth(LAYER_BASE.terrain);
    this.paintTerrainTextures();
    for (const item of this.plan) {
      const signature = this.signature(item, state);
      this.live.push({ item, signature, objects: this.instantiate(item, state) });
    }
  }

  /** Repaints only the items whose bound state changed. Never touches geometry. */
  sync(state: GameState): void {
    for (const entry of this.live) {
      if (!('bindings' in entry.item) || entry.item.bindings.length === 0) continue;
      const signature = this.signature(entry.item, state);
      if (signature === entry.signature) continue;
      for (const obj of entry.objects) obj.destroy();
      if (entry.item.kind === 'marker') this.rings.delete(entry.item.interactable.id);
      entry.objects = this.instantiate(entry.item, state);
      entry.signature = signature;
    }
  }

  /** Interaction beacon rings, for the pulse animation. */
  get markerRings(): ReadonlyMap<string, Phaser.GameObjects.Arc> {
    return this.rings;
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
    return this.live.reduce((n, e) => n + e.objects.length, 0) + (this.terrain ? 1 : 0) + (this.terrainFill ? 1 : 0);
  }

  destroy(): void {
    for (const entry of this.live) for (const obj of entry.objects) obj.destroy();
    this.live.length = 0;
    this.rings.clear();
    this.terrain?.destroy();
    this.terrain = null;
    if (this.terrainFill) {
      this.terrainFill.image.destroy();
      this.scene.textures.remove(this.terrainFill.key);
    }
    this.terrainFill = null;
  }

  /** A terrain texture is defined and loaded; otherwise its flat fallback colour stays. */
  private terrainTexture(field: 'groundTexture' | 'pathTexture') {
    const spec = this.map.terrain[field];
    return spec && this.scene.textures.exists(spec.assetId) ? spec : null;
  }

  /**
   * Paints the ground texture over the whole map and the path texture inside the path shapes,
   * over the flat colours (their fallbacks). Painted once into a canvas: the canvas renderer's
   * geometry masks keep only one shape, and a single clipped fill avoids darker seams where
   * path shapes overlap. The ground is cleared under the paths so it doesn't tint them.
   */
  private paintTerrainTextures(): void {
    const ground = this.terrainTexture('groundTexture');
    const path = this.terrainTexture('pathTexture');
    if (!ground && !path) return;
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
    canvas.refresh();
    const image = this.scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(LAYER_BASE.terrain + 0.5);
    this.terrainFill = { image, key };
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
    return [obj.setDepth(item.depth)];
  }

  /** Generic interaction marker: pedestal, kind glyph, beacon ring, state light and name label. */
  private instantiateMarker(item: MarkerRenderItem, ctx: PaintContext): Phaser.GameObjects.GameObject[] {
    const obj = item.interactable;
    const depth = item.depth;
    const g = this.scene.add.graphics().setDepth(depth);
    g.fillStyle(0x192a32, 0.9);
    g.fillRoundedRect(obj.x - 16, obj.y - 16, 32, 32, 7);
    g.lineStyle(2, 0xeadcc3, 0.85);
    g.strokeRoundedRect(obj.x - 16, obj.y - 16, 32, 32, 7);
    g.fillStyle(MARKER_GLYPH[obj.kind] ?? 0x929f87, 1);
    g.fillCircle(obj.x, obj.y, 7);

    // v1.0 styles: survey posts show sampled (sage) / pending (gold); other markers a plain gold beacon.
    const tracksSurvey = 'survey-post-sampled' in ctx.state;
    const sampled = ctx.state['survey-post-sampled'] === true;
    const ringColor = sampled ? 0x929f87 : 0xd6a050;
    const ring = this.scene.add
      .circle(obj.x, obj.y, 20, ringColor, tracksSurvey ? (sampled ? 0.22 : 0.18) : 0.16)
      .setStrokeStyle(2, ringColor, tracksSurvey ? 0.9 : 0.8)
      .setDepth(depth - 0.01);
    this.rings.set(obj.id, ring);

    const objects: Phaser.GameObjects.GameObject[] = [g, ring];
    if ('power-restored' in ctx.state) {
      objects.push(
        this.scene.add
          .circle(obj.x + 12, obj.y - 12, 5, ctx.state['power-restored'] === true ? 0x929f87 : 0xad5035)
          .setDepth(depth + 0.01),
      );
    }
    objects.push(
      this.scene.add
        .text(obj.x, obj.y + 24, obj.name, {
          fontFamily: 'IBM Plex Sans, system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#EADCC3',
          backgroundColor: 'rgba(25, 42, 50, 0.78)',
          padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5, 0)
        .setDepth(depth + 0.02),
    );
    return objects;
  }
}
