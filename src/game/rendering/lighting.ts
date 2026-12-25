import { LAYER_BASE } from '../../world/index.ts';
import type { TimeOfDay, TimeOfDaySetting } from '../../content/timeOfDay.ts';

export type { TimeOfDay, TimeOfDaySetting };

/**
 * GUG-053: time-of-day lighting, Phaser-free (WorldRenderer and the scene apply it).
 *
 * A colour wash is multiplied over the outdoor maps' ground, objects and characters. Lamps, dust,
 * interaction markers and route markers sit above the wash, so the interface reads the same at
 * every hour and lamps glow brighter after dark. The observatory is lamp-lit indoors under a
 * daylight moon window (OBSERVATORY-DESIGN-BRIEF §6), so it has no wash.
 */

export interface Wash {
  /** Multiplied over the world: white changes nothing. */
  color: number;
  /** How strongly (0 = no wash). */
  alpha: number;
  /** Lamp and status-light brightness multiplier. */
  glowBoost: number;
}

export const WASHES: Readonly<Record<TimeOfDay, Wash>> = {
  day: { color: 0xffffff, alpha: 0, glowBoost: 1 },
  // Cool, pale lavender early light: dimmer and bluer than day, the opposite of sunset's warmth.
  dawn: { color: 0xa9a6d2, alpha: 0.5, glowBoost: 1.3 },
  // Warm amber over the sand.
  sunset: { color: 0xf0a070, alpha: 0.48, glowBoost: 1.4 },
  // Midnight blue: dark enough to read as night, light enough that paths and objects stay legible.
  night: { color: 0x26325e, alpha: 0.74, glowBoost: 2 },
};

/**
 * How much of the lamp boost a light gets: small lamps and LEDs take all of it; large soft halos
 * take a little, so they stay soft pools of light rather than hard-edged discs after dark.
 */
export function boostFor(radius: number, glowBoost: number): number {
  return 1 + (glowBoost - 1) * (radius <= 6 ? 1 : 0.25);
}

/** Above every world layer (foreground occluders included), below atmosphere (lamps, dust). */
export const WASH_DEPTH = LAYER_BASE.atmosphere - 500;

/** A marker's depth while the wash is showing: above it, keeping the markers' own order. */
export function liftedDepth(baseDepth: number): number {
  return WASH_DEPTH + 1 + Math.max(0, baseDepth) / 1e6;
}

/** Order and length of each phase of a passing day, in seconds of play (24 minutes in all). */
export const DAY_PHASES: readonly { time: TimeOfDay; seconds: number }[] = [
  { time: 'dawn', seconds: 120 },
  { time: 'day', seconds: 600 },
  { time: 'sunset', seconds: 120 },
  { time: 'night', seconds: 600 },
];
export const DAY_LENGTH_S = DAY_PHASES.reduce((n, p) => n + p.seconds, 0);
/** Each phase eases in from the previous one over this long: a slow change, never a flash. */
export const TRANSITION_S = 45;
/** A passing day starts in full morning daylight: just after day has finished easing in from dawn. */
const PASSING_START_S = DAY_PHASES[0]!.seconds + TRANSITION_S;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function lerpColor(a: number, b: number, t: number): number {
  const ch = (c: number, s: number) => (c >> s) & 0xff;
  return (
    (Math.round(lerp(ch(a, 16), ch(b, 16), t)) << 16) |
    (Math.round(lerp(ch(a, 8), ch(b, 8), t)) << 8) |
    Math.round(lerp(ch(a, 0), ch(b, 0), t))
  );
}

export interface Lighting {
  time: TimeOfDay;
  wash: Wash;
}

/** Whether a map is lit by the sky (and so by the wash). */
export function skyLit(mapId: string): boolean {
  return mapId === 'ranch' || mapId === 'canyon';
}

/** The lighting now: the chosen time, or where a passing day has got to after `playSeconds`. */
export function lightingAt(setting: TimeOfDaySetting, playSeconds: number, mapId: string): Lighting {
  if (!skyLit(mapId)) return { time: 'day', wash: WASHES.day };
  if (setting !== 'passing') return { time: setting, wash: WASHES[setting] };
  let s = (((playSeconds + PASSING_START_S) % DAY_LENGTH_S) + DAY_LENGTH_S) % DAY_LENGTH_S;
  for (let i = 0; i < DAY_PHASES.length; i++) {
    const phase = DAY_PHASES[i]!;
    if (s < phase.seconds) {
      const to = WASHES[phase.time];
      if (s >= TRANSITION_S) return { time: phase.time, wash: to };
      const from = WASHES[DAY_PHASES[(i + DAY_PHASES.length - 1) % DAY_PHASES.length]!.time];
      const t = s / TRANSITION_S;
      // Day's white wash at alpha 0 blends by alpha alone, so colour comes from the other side.
      const fromColor = from.alpha === 0 ? to.color : from.color;
      const toColor = to.alpha === 0 ? from.color : to.color;
      return {
        time: phase.time,
        wash: { color: lerpColor(fromColor, toColor, t), alpha: lerp(from.alpha, to.alpha, t), glowBoost: lerp(from.glowBoost, to.glowBoost, t) },
      };
    }
    s -= phase.seconds;
  }
  return { time: 'day', wash: WASHES.day };
}
