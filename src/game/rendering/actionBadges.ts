import type Phaser from 'phaser';
import { INTERACTION_ACTIONS, INTERACTION_ICON_PATHS, type InteractionAction } from '../../world/index.ts';

/**
 * GUG-051: the world's interaction marker. A small round midnight badge with a brass ring and the
 * action's icon, in place of the one-style diamond pip (#115). Drawn once per action and colour
 * onto a canvas texture at exactly 2× its display size (S-1).
 */
export const ACTION_BADGE_DISPLAY = 20;
const TEXTURE_PX = ACTION_BADGE_DISPLAY * 2;
/** The icon's share of the badge. */
const ICON_SHARE = 0.56;

const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

export function actionBadgeKey(action: InteractionAction, color: number): string {
  return `ui.action-badge.${action}.${css(color).slice(1)}`;
}

/** Marker colours: brass, and sage once a survey post is sampled. */
export const MARKER_COLORS: readonly number[] = [0xd6a050, 0x929f87];

/**
 * Returns the texture key. The first call draws every action in every marker colour (ten small
 * textures, 64 KB), so texture memory doesn't change as the player moves between maps (GUG-015).
 */
export function ensureActionBadge(scene: Phaser.Scene, action: InteractionAction, color: number): string {
  const key = actionBadgeKey(action, color);
  if (scene.textures.exists(key)) return key;
  for (const a of INTERACTION_ACTIONS) for (const c of new Set([...MARKER_COLORS, color])) drawBadge(scene, a, c);
  return key;
}

function drawBadge(scene: Phaser.Scene, action: InteractionAction, color: number): void {
  const key = actionBadgeKey(action, color);
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, TEXTURE_PX, TEXTURE_PX);
  if (!texture) return;
  const ctx = texture.getContext();
  const c = TEXTURE_PX / 2;

  ctx.beginPath();
  ctx.arc(c, c, c - 1.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(25, 42, 50, 0.94)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = css(color);
  ctx.stroke();

  const s = (TEXTURE_PX * ICON_SHARE) / 24;
  ctx.save();
  ctx.translate(c - 12 * s, c - 12 * s);
  ctx.scale(s, s);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = css(color);
  for (const d of INTERACTION_ICON_PATHS[action]) ctx.stroke(new Path2D(d));
  ctx.restore();

  texture.refresh();
}
