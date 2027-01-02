import type { Location } from '../../domain/index.ts';
import type { StateCondition } from '../../world/index.ts';

/**
 * GUG-052: atmospheric animation rules, Phaser-free (WorldRenderer draws them).
 *
 * Dust, wind, vegetation and machinery move gently while the game runs. Under reduced motion every
 * one has a still alternative rather than simply vanishing: dust and wind wisps stay where they
 * are as faint still specks and streaks, lights hold a steady glow, plants and pennants rest, and
 * fans stop. Nothing flashes faster than about 3 times a second either way (WCAG 2.3.1).
 */

export type GlowMode = 'smooth' | 'blink' | 'flicker';

export interface MachineryGlow {
  /** Position as a share of the visual's drawn width and height. */
  fx: number;
  fy: number;
  radius: number;
  color: number;
  alpha: number;
  speed: number;
  phase: number;
  mode: GlowMode;
  /** Only while this holds (in addition to the visual itself being shown). */
  when?: StateCondition;
}

const AMBER = 0xe6b86e;
const CREAM = 0xfff0c8;
const FAULT = 0xd0583a;
const ONLINE = 0x8fd3b8;
const POWER_OFF: StateCondition = { key: 'power-restored', equals: false };

/**
 * Observatory machinery, keyed by art id. A visual shown only in one state (the dark or powered
 * console, the faulty or online relay rack) carries its own lights, so they follow the story.
 */
export const MACHINERY_GLOWS: Readonly<Record<string, readonly MachineryGlow[]>> = {
  // Emergency lamps turn slowly while the power is out, then rest.
  'art.obs-emergency-light': [
    { fx: 0.5, fy: 0.38, radius: 15, color: FAULT, alpha: 0.32, speed: 1.6, phase: 0, mode: 'smooth', when: POWER_OFF },
    { fx: 0.5, fy: 0.38, radius: 4, color: 0xffb49a, alpha: 0.7, speed: 1.6, phase: 0, mode: 'smooth', when: POWER_OFF },
  ],
  // A damaged junction spits a soft, irregular spark glow.
  'art.obs-junction-damaged': [{ fx: 0.52, fy: 0.42, radius: 9, color: 0xf0a050, alpha: 0.42, speed: 1, phase: 0.3, mode: 'flicker' }],
  'art.obs-junction-repaired': [{ fx: 0.52, fy: 0.3, radius: 4, color: ONLINE, alpha: 0.6, speed: 0.9, phase: 1.1, mode: 'smooth' }],
  // Faulty relay rack: one red status lamp; online: a gentle status pulse.
  'art.obs-relay-rack': [{ fx: 0.5, fy: 0.22, radius: 4.5, color: FAULT, alpha: 0.62, speed: 1.1, phase: 0.5, mode: 'blink' }],
  'art.obs-relay-rack-online': [
    { fx: 0.5, fy: 0.22, radius: 4.5, color: ONLINE, alpha: 0.6, speed: 1.3, phase: 0.2, mode: 'smooth' },
    { fx: 0.5, fy: 0.5, radius: 18, color: ONLINE, alpha: 0.12, speed: 0.7, phase: 1.4, mode: 'smooth' },
  ],
  // Powered telemetry console: its three amber screens breathe and flicker faintly.
  'art.obs-console-powered': [
    { fx: 0.22, fy: 0.3, radius: 13, color: AMBER, alpha: 0.18, speed: 1, phase: 0, mode: 'flicker' },
    { fx: 0.5, fy: 0.28, radius: 15, color: AMBER, alpha: 0.18, speed: 1, phase: 2.1, mode: 'flicker' },
    { fx: 0.78, fy: 0.3, radius: 13, color: AMBER, alpha: 0.18, speed: 1, phase: 4.3, mode: 'flicker' },
  ],
  'art.obs-battery-lit': [{ fx: 0.5, fy: 0.3, radius: 10, color: AMBER, alpha: 0.24, speed: 0.8, phase: 0.6, mode: 'smooth' }],
  'art.obs-workbench': [{ fx: 0.36, fy: 0.3, radius: 3.5, color: AMBER, alpha: 0.5, speed: 0.9, phase: 2.6, mode: 'blink' }],
  'art.obs-diagnostic-instrument': [{ fx: 0.5, fy: 0.36, radius: 3, color: CREAM, alpha: 0.55, speed: 1.2, phase: 0.9, mode: 'blink' }],
};

export interface DustProfile {
  count: number;
  color: number;
  /** Base drift to the east, px/s, plus up to 3 × 3.2 px/s more per mote. */
  driftX: number;
  /** Base vertical drift, px/s (negative rises), plus up to 2 × riseStep. */
  driftY: number;
  riseStep: number;
}

export interface WispProfile {
  count: number;
  color: number;
  speed: number;
  /** Peak opacity: a hint of blowing sand, never a curtain. */
  alpha: number;
}

export interface AtmosphereProfile {
  dust: DustProfile;
  wisps: WispProfile | null;
}

/** Each map's dust and wind. The ranch and Badlands values match their earlier motion exactly. */
export const ATMOSPHERE_PROFILES: Readonly<Record<Location, AtmosphereProfile>> = {
  ranch: {
    dust: { count: 12, color: 0xf4ead6, driftX: 7, driftY: -1.2, riseStep: 1.2 },
    // A lighter breeze than the Badlands' gusts.
    wisps: { count: 4, color: 0xf4ead6, speed: 16, alpha: 0.055 },
  },
  canyon: {
    dust: { count: 15, color: 0xf2d4a8, driftX: 10, driftY: -1.2, riseStep: 1.2 },
    wisps: { count: 7, color: 0xf1d4ae, speed: 22, alpha: 0.065 },
  },
  // Indoors: a few slow motes rising in the lamplight, and no wind.
  observatory: {
    dust: { count: 9, color: 0xf3e2c0, driftX: 1.5, driftY: -3.2, riseStep: 0.9 },
    wisps: null,
  },
  // GUG-044: the Wayfarer's cabin, indoors too: fewer motes in a smaller room.
  wayfarer: {
    dust: { count: 5, color: 0xf3e2c0, driftX: 1.2, driftY: -3, riseStep: 0.9 },
    wisps: null,
  },
};

/** Still dust and wisps under reduced motion are shown at this share of their usual opacity. */
export const STILL_ALPHA = 0.75;

/**
 * A light's brightness (0–1 share of its base opacity) at time t. Under reduced motion every mode
 * holds steady; 'flicker' holds a little lower so a still spark glow doesn't read as a lamp.
 */
export function glowLevel(mode: GlowMode, t: number, speed: number, phase: number, reducedMotion: boolean): number {
  if (reducedMotion) return mode === 'flicker' ? 0.8 : 1;
  if (mode === 'blink') {
    // A soft status pulse: on for 0.75 s of every 4.2 s cycle.
    const cycle = (((t * speed + phase) % 4.2) + 4.2) % 4.2;
    return cycle < 0.75 ? 0.35 + 0.65 * Math.sin((cycle / 0.75) * Math.PI) : 0.25;
  }
  if (mode === 'flicker') {
    // Two incommensurate slow waves, never faster than ~2.3 Hz: irregular without strobing.
    const a = Math.sin(t * 7.3 * speed + phase);
    const b = Math.sin(t * 13.1 * speed + phase * 1.7);
    return 0.55 + 0.45 * (0.5 + 0.25 * a + 0.25 * b);
  }
  const pulse = 0.5 + 0.5 * Math.sin(t * speed + phase);
  return 0.35 + 0.65 * pulse;
}
