/**
 * Restrained procedural motion for the cowgirl and Scout: walk bob, breathing, tail sway.
 * Phaser-free so it can be tested; the views apply the pose. Frame animation is GUG-042/043.
 * With reduced motion the clocks stop and the pose is neutral.
 */

/** Offset (world units), vertical scale factor (multiplies the base scale) and rotation (radians). */
export interface CharacterPose {
  readonly offsetY: number;
  readonly scaleY: number;
  readonly rotation: number;
}

export const NEUTRAL_POSE: CharacterPose = Object.freeze({ offsetY: 0, scaleY: 1, rotation: 0 });

export interface CowgirlClock {
  readonly walk: number;
  readonly idle: number;
}

/** Walking: bob and slight sway. Standing: gentle breathing. */
export function stepCowgirlMotion(
  clock: CowgirlClock,
  dt: number,
  moved: boolean,
  reducedMotion: boolean,
): { clock: CowgirlClock; pose: CharacterPose } {
  if (reducedMotion) return { clock, pose: NEUTRAL_POSE };
  const idle = clock.idle + dt;
  if (moved) {
    const walk = clock.walk + dt * 12;
    return {
      clock: { walk, idle },
      pose: { offsetY: Math.abs(Math.sin(walk)) * -2.2, scaleY: 1, rotation: Math.sin(walk) * 0.032 },
    };
  }
  return { clock: { walk: clock.walk, idle }, pose: { offsetY: 0, scaleY: 1 + Math.sin(idle * 2.1) * 0.018, rotation: 0 } };
}

/** Trotting: bounce and sway. Standing: breathing, a periodic tail sway and an occasional curious perk. */
export function stepScoutMotion(clock: number, dt: number, moved: boolean, reducedMotion: boolean): { clock: number; pose: CharacterPose } {
  if (reducedMotion) return { clock, pose: NEUTRAL_POSE };
  const t = clock + dt;
  if (moved) {
    return { clock: t, pose: { offsetY: Math.abs(Math.sin(t * 15)) * -2, scaleY: 1, rotation: Math.sin(t * 15) * 0.025 } };
  }
  let rotation = 0;
  let offsetY = 0;
  if (t % 4.5 < 1.1) rotation = Math.sin(t * 11) * 0.022;
  const perk = t % 6.0;
  if (perk < 0.26) offsetY = -Math.sin((perk / 0.26) * Math.PI) * 2.0;
  return { clock: t, pose: { offsetY, scaleY: 1 + Math.sin(t * 2.5) * 0.024, rotation } };
}
