import Phaser from 'phaser';
import {
  DEBUG_OVERLAY_DEPTH,
  PLAYER_FOOTPRINT,
  type MapInteractable,
  type RenderItem,
  type WorldGeometry,
  type WorldMapDefinition,
  type WorldRect,
} from '../../world/index.ts';

/**
 * Development-only world geometry inspector (GUG-010 §18).
 *
 * Enable with `?worldDebug=all` or a comma list of categories, and toggle with F8. It's only
 * created when import.meta.env.DEV is true, so production builds never include it. Graphics
 * are non-interactive (no hit areas), so the overlay can't intercept pointer input or affect
 * collision or progression. It only reads already-resolved data.
 *
 * Every category carries a text tag as well as a colour, so it doesn't rely on colour alone.
 */
export const OVERLAY_CATEGORIES = [
  'bounds',
  'visual',
  'collision',
  'depth',
  'anchor',
  'range',
  'occlusion',
  'spawn',
  'transition',
] as const;
export type OverlayCategory = (typeof OVERLAY_CATEGORIES)[number];

export function parseOverlayCategories(search: string): Set<OverlayCategory> {
  const raw = new URLSearchParams(search).get('worldDebug');
  if (raw === null) return new Set();
  if (raw === '' || raw === 'all' || raw === '1') return new Set(OVERLAY_CATEGORIES);
  return new Set(raw.split(',').filter((c): c is OverlayCategory => (OVERLAY_CATEGORIES as readonly string[]).includes(c)));
}

const STYLE = {
  bounds: 0xffffff,
  visual: 0x4aa3ff, // blue outline
  collision: 0xff4040, // red translucent fill
  depth: 0xb36bff, // purple crosshair
  anchor: 0xffb000, // amber marker
  range: 0xffb000, // amber outline
  occlusion: 0x3ddc84, // dashed green
  spawn: 0xffffff, // white directional marker
  transition: 0x22d3ee, // cyan outline
} as const;

export class WorldGeometryOverlay {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private visible: boolean;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly categories: ReadonlySet<OverlayCategory>,
  ) {
    this.g = scene.add.graphics().setDepth(DEBUG_OVERLAY_DEPTH);
    this.visible = categories.size > 0;
  }

  get enabledCategories(): ReadonlySet<OverlayCategory> {
    return this.categories;
  }

  toggle(): void {
    this.visible = !this.visible;
    this.g.setVisible(this.visible);
    for (const t of this.labels) t.setVisible(this.visible);
  }

  draw(
    map: WorldMapDefinition,
    geometry: WorldGeometry,
    plan: readonly RenderItem[],
    interactables: readonly MapInteractable[],
  ): void {
    this.clear();
    const on = (c: OverlayCategory) => this.categories.size === 0 || this.categories.has(c);
    const g = this.g;

    if (on('bounds')) {
      g.lineStyle(2, STYLE.bounds, 0.9).strokeRect(0, 0, geometry.bounds.width, geometry.bounds.height);
      this.tag(4, 4, `BOUNDS ${geometry.bounds.width}x${geometry.bounds.height} rev ${geometry.revision}`, STYLE.bounds);
    }
    if (on('visual')) {
      for (const item of plan) {
        if (item.kind !== 'visual') continue;
        g.lineStyle(1, STYLE.visual, 0.9).strokeRect(item.rect.x, item.rect.y, item.rect.width, item.rect.height);
      }
    }
    if (on('collision')) {
      for (const c of geometry.colliders) {
        g.fillStyle(STYLE.collision, 0.28).fillRect(c.x, c.y, c.width, c.height);
        g.lineStyle(1, STYLE.collision, 0.9).strokeRect(c.x, c.y, c.width, c.height);
        this.tag(c.x + 2, c.y + 2, `C ${c.shapeId}`, STYLE.collision);
      }
    }
    if (on('depth')) {
      for (const obj of map.objects) {
        const x = obj.position.x + obj.depth.sortAnchor.x;
        const y = obj.position.y + obj.depth.sortAnchor.y;
        g.lineStyle(2, STYLE.depth, 1).lineBetween(x - 6, y, x + 6, y).lineBetween(x, y - 6, x, y + 6);
      }
    }
    for (const it of interactables) {
      if (on('range')) {
        g.lineStyle(1, STYLE.range, 0.7).strokeCircle(it.x, it.y, it.activationRange);
        for (const a of it.anchors) g.strokeCircle(a.x, a.y, it.activationRange);
      }
      if (on('anchor')) {
        for (const a of it.anchors) {
          g.fillStyle(STYLE.anchor, 1).fillTriangle(a.x, a.y - 7, a.x - 6, a.y + 5, a.x + 6, a.y + 5);
          g.lineStyle(1, STYLE.anchor, 0.8).strokeRect(
            a.x - PLAYER_FOOTPRINT.width / 2,
            a.y - PLAYER_FOOTPRINT.height / 2,
            PLAYER_FOOTPRINT.width,
            PLAYER_FOOTPRINT.height,
          );
          this.tag(a.x + 8, a.y - 6, `A ${it.id}/${a.id}`, STYLE.anchor);
        }
      }
    }
    if (on('occlusion')) {
      for (const item of plan) {
        if (item.kind === 'occluder' && item.region) {
          this.dashedRect(item.region, STYLE.occlusion);
          this.tag(item.region.x + 2, item.region.y + item.region.height - 14, `O ${item.occlusionId} (${item.behavior})`, STYLE.occlusion);
        }
      }
    }
    if (on('spawn')) {
      for (const s of map.spawns) {
        const { x, y } = s.position;
        g.fillStyle(STYLE.spawn, 1).fillTriangle(x, y + 9, x - 7, y - 5, x + 7, y - 5);
        this.tag(x + 9, y - 6, `S ${s.id} (${s.purpose})`, STYLE.spawn);
      }
    }
    if (on('transition')) {
      for (const t of map.transitions) {
        g.lineStyle(2, STYLE.transition, 0.9).strokeRect(t.region.x, t.region.y, t.region.width, t.region.height);
        this.tag(t.region.x + 2, t.region.y - 14, `T → ${t.destinationMapId}:${t.destinationSpawnId} (${t.activationMode})`, STYLE.transition);
      }
    }
    if (!this.visible) this.toggleVisibility(false);
  }

  destroy(): void {
    this.clear();
    this.g.destroy();
  }

  private toggleVisibility(v: boolean): void {
    this.g.setVisible(v);
    for (const t of this.labels) t.setVisible(v);
  }

  private clear(): void {
    this.g.clear();
    for (const t of this.labels) t.destroy();
    this.labels.length = 0;
  }

  private tag(x: number, y: number, text: string, color: number): void {
    this.labels.push(
      this.scene.add
        .text(x, y, text, {
          fontFamily: 'IBM Plex Mono, ui-monospace, monospace',
          fontSize: '9px',
          color: `#${color.toString(16).padStart(6, '0')}`,
          backgroundColor: 'rgba(0,0,0,0.6)',
          padding: { x: 2, y: 1 },
        })
        .setDepth(DEBUG_OVERLAY_DEPTH + 1),
    );
  }

  private dashedRect(r: WorldRect, color: number): void {
    const g = this.g.lineStyle(2, color, 0.95);
    const dash = 6;
    const edges: [number, number, number, number][] = [
      [r.x, r.y, r.x + r.width, r.y],
      [r.x + r.width, r.y, r.x + r.width, r.y + r.height],
      [r.x + r.width, r.y + r.height, r.x, r.y + r.height],
      [r.x, r.y + r.height, r.x, r.y],
    ];
    for (const [x1, y1, x2, y2] of edges) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      for (let d = 0; d < len; d += dash * 2) {
        const t0 = d / len;
        const t1 = Math.min(1, (d + dash) / len);
        g.lineBetween(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0, x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1);
      }
    }
  }
}
