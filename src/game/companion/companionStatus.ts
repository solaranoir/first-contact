import type { ScoutMode } from './scoutFollower.ts';

/**
 * GUG-057: what the HUD says Scout is doing. Coarse on purpose: the HUD shows it, so it must not
 * flicker with every frame of the follower's path-finding.
 */
export type CompanionStatus = 'beside' | 'following' | 'catching-up';

/** Within this distance (px, feet to feet) Scout counts as at the player's side. */
export const BESIDE_DISTANCE = 96;
/** A new status must hold this long before it is reported (seconds). */
export const STATUS_HOLD_SECONDS = 0.6;
/** After a relocation, "catching up" is shown at least this long (seconds). */
export const RECOVERY_SHOW_SECONDS = 1.5;

/** Scout is beside the player when he is close and settled; moving or apart, he is following. */
export function rawCompanionStatus(mode: ScoutMode, distance: number, moving: boolean): CompanionStatus {
  if (mode === 'stuck') return 'catching-up';
  return !moving && distance <= BESIDE_DISTANCE ? 'beside' : 'following';
}

/** Smooths raw statuses into the reported one; `update` returns a status only when it changes. */
export class CompanionStatusTracker {
  private reported: CompanionStatus = 'beside';
  private candidate: CompanionStatus = 'beside';
  private held = 0;
  private recoveryLeft = 0;

  get status(): CompanionStatus {
    return this.reported;
  }

  update(mode: ScoutMode, distance: number, moving: boolean, recovered: boolean, dt: number): CompanionStatus | null {
    if (recovered) {
      this.recoveryLeft = RECOVERY_SHOW_SECONDS;
      return this.report('catching-up');
    }
    if (this.recoveryLeft > 0) {
      this.recoveryLeft = Math.max(0, this.recoveryLeft - dt);
      return null;
    }
    const raw = rawCompanionStatus(mode, distance, moving);
    if (raw === this.reported) {
      this.candidate = raw;
      this.held = 0;
      return null;
    }
    if (raw !== this.candidate) {
      this.candidate = raw;
      this.held = 0;
    }
    this.held += dt;
    return this.held >= STATUS_HOLD_SECONDS ? this.report(raw) : null;
  }

  private report(next: CompanionStatus): CompanionStatus | null {
    this.candidate = next;
    this.held = 0;
    if (next === this.reported) return null;
    this.reported = next;
    return next;
  }
}
