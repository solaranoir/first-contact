import { groundVariationBlobs } from './groundVariation.ts';
import Phaser from 'phaser';
import type { PainterId } from '../../content/index.ts';
import type { PennantColor } from '../../domain/index.ts';
import type { TerrainDefinition, WorldRect } from '../../world/index.ts';
import { drawAntennaTexture } from '../sprites.ts';

/**
 * Procedural placeholder painters: the v1.0 drawing code, moved out of FrontierScene and
 * parameterized by the visual's display rect instead of a collider (GUG-010).
 * Each painter draws one visual and returns one game object.
 */
export interface PaintContext {
  palette: TerrainDefinition['palette'];
  /** Bound world-state values for this object, keyed by state key (e.g. 'power-restored'). */
  state: Readonly<Record<string, boolean | string>>;
}

type Painter = (scene: Phaser.Scene, r: WorldRect, ctx: PaintContext) => Phaser.GameObjects.GameObject;

const hex = (c: string) => Phaser.Display.Color.HexStringToColor(c).color;

function graphics(scene: Phaser.Scene, draw: (g: Phaser.GameObjects.Graphics) => void): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  draw(g);
  return g;
}

function texture(scene: Phaser.Scene, key: string, r: WorldRect): Phaser.GameObjects.Image {
  // Centre-anchored, as v1.0 placed these textures: identical sub-pixel sampling.
  // Snap away float error (795.3 - 27.3 = 767.999...) that pixel rounding would turn into a 1px shift.
  const snap = (v: number) => Math.round(v * 1e6) / 1e6;
  return scene.add.image(snap(r.x + r.width / 2), snap(r.y + r.height / 2), key).setDisplaySize(r.width, r.height);
}

export const PAINTERS: Record<PainterId, Painter> = {
  wall: (scene, r, { palette }) =>
    graphics(scene, (g) => {
      g.fillStyle(hex(palette.cliff), 1);
      g.fillRect(r.x, r.y, r.width, r.height);
      g.lineStyle(2, 0x192a32, 0.55);
      g.strokeRect(r.x, r.y, r.width, r.height);
    }),
  mesa: (scene, r, { palette }) =>
    graphics(scene, (g) => {
      g.fillStyle(hex(palette.cliff), 1);
      g.fillRoundedRect(r.x, r.y, r.width, r.height, 14);
      g.fillStyle(0x9a4630, 0.8);
      g.fillRoundedRect(r.x + 8, r.y + 8, r.width - 16, r.height - 22, 10);
      g.lineStyle(2, 0x192a32, 0.65);
      g.strokeRoundedRect(r.x, r.y, r.width, r.height, 14);
    }),
  cabin: (scene, r) =>
    graphics(scene, (g) => {
      g.fillStyle(0x523428, 1);
      g.fillRoundedRect(r.x, r.y, r.width, r.height, 10);
      g.fillStyle(0xad5035, 0.9);
      g.fillRoundedRect(r.x + 10, r.y + 10, r.width - 20, r.height - 34, 8);
      g.fillStyle(0xc59a6c, 1);
      g.fillRect(r.x + 20, r.y + r.height - 24, r.width - 40, 24);
      g.lineStyle(2, 0x192a32, 0.85);
      g.strokeRoundedRect(r.x, r.y, r.width, r.height, 10);
    }),
  greenhouse: (scene, r) =>
    graphics(scene, (g) => {
      g.fillStyle(0x56777e, 0.85);
      g.fillRoundedRect(r.x, r.y, r.width, r.height, 26);
      g.fillStyle(0x929f87, 0.78);
      g.fillCircle(r.x + r.width / 2, r.y + r.height / 2, 46);
      g.lineStyle(2.5, 0xeadcc3, 0.8);
      g.strokeRoundedRect(r.x, r.y, r.width, r.height, 26);
    }),
  'landing-pad': (scene, r) =>
    graphics(scene, (g) => {
      g.fillStyle(0x3a474c, 0.85);
      g.fillRoundedRect(r.x, r.y, r.width, r.height, 16);
      g.lineStyle(2, 0xd6a050, 0.7);
      g.strokeRoundedRect(r.x + 6, r.y + 6, r.width - 12, r.height - 12, 12);
    }),
  'wayfarer-ship': (scene, r) =>
    graphics(scene, (g) => {
      g.fillStyle(0xeadcc3, 1);
      g.fillRoundedRect(r.x + 12, r.y + 10, r.width - 24, r.height - 20, 22);
      g.fillStyle(0xad5035, 1);
      g.fillRect(r.x + 18, r.y + r.height * 0.44, r.width - 36, 22);
      g.fillStyle(0x192a32, 1);
      g.fillCircle(r.x + r.width / 2, r.y + 38, 16);
      g.fillStyle(0x56777e, 1);
      g.fillCircle(r.x + r.width / 2, r.y + 38, 10);
      g.lineStyle(2, 0x192a32, 0.9);
      g.strokeRoundedRect(r.x + 12, r.y + 10, r.width - 24, r.height - 20, 22);
    }),
  'console-desk': (scene, r, { state }) =>
    graphics(scene, (g) => {
      const powered = state['power-restored'] === true;
      g.fillStyle(0x192a32, 1);
      g.fillRoundedRect(r.x, r.y, r.width, r.height, 10);
      g.fillStyle(powered ? 0xd6a050 : 0x455860, 0.9);
      g.fillRoundedRect(r.x + 14, r.y + 14, r.width - 28, 22, 4);
      g.lineStyle(2, 0xeadcc3, 0.65);
      g.strokeRoundedRect(r.x, r.y, r.width, r.height, 10);
    }),
  structure: (scene, r) =>
    graphics(scene, (g) => {
      g.fillStyle(0x3a4e57, 1);
      g.fillRoundedRect(r.x, r.y, r.width, r.height, 8);
      g.lineStyle(2, 0x192a32, 0.85);
      g.strokeRoundedRect(r.x, r.y, r.width, r.height, 8);
    }),
  'joshua-tree': (scene, r) => texture(scene, 'prop-joshua', r),
  cactus: (scene, r) => texture(scene, 'prop-cactus', r),
  'solar-array': (scene, r) => texture(scene, 'prop-solar', r),
  'stone-block': (scene, r) =>
    graphics(scene, (g) => {
      g.fillStyle(0x7b4331, 1);
      g.fillRoundedRect(r.x, r.y, r.width, r.height, 5);
      g.lineStyle(1.5, 0x192a32, 0.85);
      g.strokeRoundedRect(r.x, r.y, r.width, r.height, 5);
    }),
  'crate-block': (scene, r) =>
    graphics(scene, (g) => {
      g.fillStyle(0x56777e, 1);
      g.fillRoundedRect(r.x, r.y, r.width, r.height, 5);
      g.lineStyle(1.5, 0x192a32, 0.85);
      g.strokeRoundedRect(r.x, r.y, r.width, r.height, 5);
    }),
  'moon-window': (scene, r) =>
    graphics(scene, (g) => {
      g.fillStyle(0x132028, 1);
      g.fillRoundedRect(r.x, r.y, r.width, r.height, 12);
      g.fillStyle(0xeadcc3, 0.92);
      g.fillCircle(r.x + r.width / 2, r.y + r.height / 2 + 1, 32);
      g.fillStyle(0xd9c8aa, 0.65);
      g.fillCircle(r.x + r.width / 2 - 12, r.y + r.height / 2 - 7, 8);
      g.fillCircle(r.x + r.width / 2 + 14, r.y + r.height / 2 + 7, 6);
      g.lineStyle(3, 0xd6a050, 0.85);
      g.strokeRoundedRect(r.x, r.y, r.width, r.height, 12);
    }),
  'antenna-mast': (scene, r, { state }) =>
    texture(
      scene,
      drawAntennaTexture(scene, (state['pennant'] as PennantColor | undefined) ?? 'rust', state['upgrade-installed'] === true),
      r,
    ),
  'trailhead-gate': (scene, r, { state }) =>
    graphics(scene, (g) => {
      g.fillStyle(state['cable-found'] === true ? 0x929f87 : 0xad5035, 0.85);
      g.fillRoundedRect(r.x, r.y, r.width, r.height, 8);
      g.lineStyle(2, 0xeadcc3, 0.85);
      g.strokeRoundedRect(r.x, r.y, r.width, r.height, 8);
    }),
  // Overlay layers (e.g. a pennant) whose base layer's fallback already paints them.
  blank: (scene, r) => scene.add.zone(r.x, r.y, r.width, r.height).setOrigin(0, 0),
  'debug-missing': (scene, r) =>
    graphics(scene, (g) => {
      g.lineStyle(2, 0xeadcc3, 0.9);
      g.strokeRect(r.x, r.y, r.width, r.height);
      for (let d = 0; d < r.width + r.height; d += 12) {
        g.lineBetween(r.x + Math.max(0, d - r.height), r.y + Math.min(d, r.height), r.x + Math.min(d, r.width), r.y + Math.max(0, d - r.width));
      }
    }),
};

function paintGroundVariation(g: Phaser.GameObjects.Graphics, color: string, width: number, height: number, tileSize: number): void {
  g.fillStyle(hex(color), 1);
  for (const b of groundVariationBlobs(width, height, tileSize)) {
    g.fillStyle(hex(color), b.alpha);
    // Two offset ellipses per blob, so the edge reads as soft rather than as one hard shape.
    for (const k of [1, 0.66]) {
      g.save();
      g.translateCanvas(b.x, b.y);
      g.rotateCanvas(b.rotation);
      g.fillEllipse(0, 0, b.rx * 2 * k, b.ry * 2 * k);
      g.restore();
    }
  }
}

/** Ground fill, ground variation and walkable paths (v1.0 drawEnvironment base). */
export function paintTerrain(
  scene: Phaser.Scene,
  terrain: TerrainDefinition,
  width: number,
  height: number,
  tileSize: number,
  /** A ground texture will be drawn over the fill (GUG-037): skip the tile grain. */
  textured = false,
): Phaser.GameObjects.Graphics {
  return graphics(scene, (g) => {
    g.fillStyle(hex(terrain.palette.ground), 1);
    g.fillRect(0, 0, width, height);
    if (!textured) paintGroundVariation(g, terrain.palette.groundAlt, width, height, tileSize);
    if (!terrain.organicPaths || terrain.organicPaths.length === 0) {
      g.fillStyle(hex(terrain.palette.path), 0.94);
      for (const p of terrain.paths) g.fillRoundedRect(p.x, p.y, p.width, p.height, 18);
    }
  });
}
