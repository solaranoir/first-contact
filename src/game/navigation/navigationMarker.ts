import Phaser from 'phaser';
import { liftedDepth } from '../rendering/lighting.ts';
import { LAYER_BASE, type NavigationPoint } from '../../world/index.ts';

/**
 * In-world navigation feedback (GUG-001 §6). Cosmic Frontier Modernism treatment:
 * - accepted destination: small four-point compass star in Solar Gold with a Midnight outline;
 * - guided travel: thin dashed expedition trail in signal amber;
 * - rejected destination: a Redshift Rust "×" that clears itself.
 * Status never relies on colour alone: accepted and rejected use different shapes, and every
 * failure is also announced in text by the HUD. Reduced motion turns every animation static.
 */
const SOLAR_GOLD = 0xd6a050;
const SIGNAL_AMBER = 0xf2bd78;
const REDSHIFT_RUST = 0xad5035;
const MIDNIGHT = 0x192a32;

/** Accepted destinations are always clear ground, so they sit on the ground with props in front. */
const MARKER_DEPTH = LAYER_BASE['ground-detail'] + 400;
/** Rejected points are usually inside a building or prop, so the "×" must draw above world art. */
const REJECTED_DEPTH = LAYER_BASE.atmosphere + 1000;
const REJECT_VISIBLE_MS = 900;

export class NavigationMarker {
  private readonly trail: Phaser.GameObjects.Graphics;
  private readonly destination: Phaser.GameObjects.Graphics;
  private readonly rejected: Phaser.GameObjects.Graphics;
  private pulseTime = 0;
  private lifted = false;
  private rejectedMs = 0;

  constructor(scene: Phaser.Scene) {
    this.trail = scene.add.graphics().setDepth(MARKER_DEPTH - 1).setVisible(false);
    this.destination = scene.add.graphics().setDepth(MARKER_DEPTH).setVisible(false);
    this.rejected = scene.add.graphics().setDepth(REJECTED_DEPTH).setVisible(false);
    drawCompassStar(this.destination);
    drawCross(this.rejected);
  }

  showDestination(point: NavigationPoint): void {
    this.rejected.setVisible(false);
    this.destination.setPosition(point.x, point.y).setScale(1).setAlpha(1).setVisible(true);
  }

  showRejected(point: NavigationPoint): void {
    this.clearRoute();
    this.rejectedMs = REJECT_VISIBLE_MS;
    this.rejected.setPosition(point.x, point.y).setAlpha(1).setVisible(true);
  }

  /** Dashed trail from the player through the remaining waypoints (guided travel only). */
  /** GUG-053: route markers rise above the time-of-day wash while it shows. */
  setLifted(lifted: boolean): void {
    if (lifted === this.lifted) return;
    this.lifted = lifted;
    this.trail.setDepth(lifted ? liftedDepth(MARKER_DEPTH - 1) : MARKER_DEPTH - 1);
    this.destination.setDepth(lifted ? liftedDepth(MARKER_DEPTH) : MARKER_DEPTH);
  }

  drawTrail(from: NavigationPoint, waypoints: readonly NavigationPoint[]): void {
    const g = this.trail;
    g.clear();
    g.lineStyle(2, SIGNAL_AMBER, 0.75);
    let prev = from;
    for (const p of waypoints) {
      dashedLine(g, prev, p, 6, 7);
      prev = p;
    }
    g.setVisible(true);
  }

  clearRoute(): void {
    this.trail.clear().setVisible(false);
    this.destination.setVisible(false);
  }

  update(dtMs: number, reducedMotion: boolean): void {
    if (this.destination.visible) {
      if (reducedMotion) {
        this.destination.setScale(1);
      } else {
        this.pulseTime += dtMs / 1000;
        this.destination.setScale(1 + Math.sin(this.pulseTime * 3.2) * 0.07);
      }
    }
    if (this.rejected.visible) {
      this.rejectedMs -= dtMs;
      if (this.rejectedMs <= 0) this.rejected.setVisible(false);
      else this.rejected.setAlpha(reducedMotion ? 1 : Math.min(1, this.rejectedMs / 300));
    }
  }

  get visibleState(): { destination: boolean; trail: boolean; rejected: boolean } {
    return { destination: this.destination.visible, trail: this.trail.visible, rejected: this.rejected.visible };
  }

  destroy(): void {
    this.trail.destroy();
    this.destination.destroy();
    this.rejected.destroy();
  }
}

function drawCompassStar(g: Phaser.GameObjects.Graphics): void {
  const star = (outer: number, inner: number) => {
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = -Math.PI / 2 + (i * Math.PI) / 4;
      pts.push(new Phaser.Math.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
    return pts;
  };
  g.lineStyle(1.5, SOLAR_GOLD, 0.55);
  g.strokeEllipse(0, 0, 26, 13);
  g.fillStyle(MIDNIGHT, 0.9);
  g.fillPoints(star(10, 3.6), true);
  g.fillStyle(SOLAR_GOLD, 1);
  g.fillPoints(star(8, 2.4), true);
}

function drawCross(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(5, MIDNIGHT, 0.9);
  g.lineBetween(-6, -6, 6, 6);
  g.lineBetween(-6, 6, 6, -6);
  g.lineStyle(2.5, REDSHIFT_RUST, 1);
  g.lineBetween(-6, -6, 6, 6);
  g.lineBetween(-6, 6, 6, -6);
}

function dashedLine(g: Phaser.GameObjects.Graphics, a: NavigationPoint, b: NavigationPoint, dash: number, gap: number): void {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len === 0) return;
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  for (let t = 0; t < len; t += dash + gap) {
    const e = Math.min(len, t + dash);
    g.lineBetween(a.x + ux * t, a.y + uy * t, a.x + ux * e, a.y + uy * e);
  }
}
