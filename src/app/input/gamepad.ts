/**
 * GUG-066: gamepad support. Pure logic (no DOM): reads a controller in the browser's standard
 * mapping and turns it into movement and edge-triggered actions. `useGamepad` polls it.
 *
 * Defaults (documented, not remappable; see docs/ACCESSIBILITY.md):
 * left stick or D-pad move; A interact / confirm; B back; X map; Y satchel; LB overview;
 * RB landmarks; View journal; Menu pause. In menus the D-pad moves between controls.
 */

export type GamepadAction = 'confirm' | 'back' | 'pause' | 'journal' | 'map' | 'satchel' | 'landmarks' | 'camera';
export type DpadDirection = 'up' | 'down' | 'left' | 'right';
export interface Vec {
  x: number;
  y: number;
}

/** Standard-mapping button indices (W3C Gamepad, "standard" layout). */
export const BUTTON = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  VIEW: 8,
  MENU: 9,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
} as const;

export const DEFAULT_GAMEPAD_LAYOUT: Readonly<Record<GamepadAction, number>> = {
  confirm: BUTTON.A,
  back: BUTTON.B,
  map: BUTTON.X,
  satchel: BUTTON.Y,
  camera: BUTTON.LB,
  landmarks: BUTTON.RB,
  journal: BUTTON.VIEW,
  pause: BUTTON.MENU,
};

/** The keyboard key each menu action stands for, so controllers reuse the existing shortcuts. */
export const ACTION_KEY: Readonly<Partial<Record<GamepadAction, string>>> = {
  back: 'Escape',
  pause: 'Escape',
  journal: 'j',
  map: 'm',
  satchel: 'i',
  landmarks: 'l',
  camera: 'v',
};

export type GamepadStyle = 'xbox' | 'playstation';

/** Which device the player last used, and the controller family for button names. */
export type InputMode = 'keyboard' | 'gamepad';
export interface InputModeState {
  mode: InputMode;
  style: GamepadStyle;
}

/** Button names for prompts, by controller family. */
export const GAMEPAD_LABELS: Readonly<Record<GamepadStyle, Readonly<Record<GamepadAction, string>>>> = {
  xbox: { confirm: 'A', back: 'B', map: 'X', satchel: 'Y', camera: 'LB', landmarks: 'RB', journal: 'View', pause: 'Menu' },
  playstation: {
    confirm: 'Cross',
    back: 'Circle',
    map: 'Square',
    satchel: 'Triangle',
    camera: 'L1',
    landmarks: 'R1',
    journal: 'Create',
    pause: 'Options',
  },
};

/** Sony controllers report vendor 054c; everything else uses the Xbox names of the standard layout. */
export function gamepadStyle(id: string): GamepadStyle {
  return /054c|playstation|dualshock|dualsense/i.test(id) ? 'playstation' : 'xbox';
}

export const STICK_DEADZONE = 0.22;
/** D-pad menu navigation repeats after this hold, then at this interval. */
export const NAV_REPEAT_DELAY_MS = 420;
export const NAV_REPEAT_INTERVAL_MS = 140;

/** A radial deadzone, rescaled so movement starts from zero just outside it; length ≤ 1. */
export function stickVector(x: number, y: number, deadzone = STICK_DEADZONE): Vec {
  const length = Math.hypot(x, y);
  if (length <= deadzone) return { x: 0, y: 0 };
  const scaled = Math.min(1, (length - deadzone) / (1 - deadzone));
  return { x: (x / length) * scaled, y: (y / length) * scaled };
}

export interface PadSnapshot {
  readonly buttons: readonly boolean[];
  readonly axes: readonly number[];
}

export interface GamepadFrame {
  /** Actions whose button went down this frame. */
  actions: GamepadAction[];
  /** D-pad presses this frame, including hold repeats (for menu navigation). */
  dpad: DpadDirection[];
  /** Left stick after the deadzone. */
  stick: Vec;
  /** Held D-pad as a direction (for walking). */
  dpadVector: Vec;
  /** Anything pressed or pushed: the player is using the controller. */
  active: boolean;
}

const DPAD: readonly [DpadDirection, number][] = [
  ['up', BUTTON.UP],
  ['down', BUTTON.DOWN],
  ['left', BUTTON.LEFT],
  ['right', BUTTON.RIGHT],
];

/** Tracks one controller's previous frame to report presses, not holds. */
export class GamepadReader {
  private previous: readonly boolean[] = [];
  private readonly heldSince = new Map<DpadDirection, number>();
  private readonly lastRepeat = new Map<DpadDirection, number>();

  constructor(private readonly layout: Readonly<Record<GamepadAction, number>> = DEFAULT_GAMEPAD_LAYOUT) {}

  read(pad: PadSnapshot | null, now: number): GamepadFrame {
    if (!pad) {
      this.reset();
      return { actions: [], dpad: [], stick: { x: 0, y: 0 }, dpadVector: { x: 0, y: 0 }, active: false };
    }
    const down = (i: number) => pad.buttons[i] === true;
    const pressed = (i: number) => down(i) && this.previous[i] !== true;

    const actions = (Object.keys(this.layout) as GamepadAction[]).filter((a) => pressed(this.layout[a]));

    const dpad: DpadDirection[] = [];
    for (const [dir, i] of DPAD) {
      if (!down(i)) {
        this.heldSince.delete(dir);
        this.lastRepeat.delete(dir);
        continue;
      }
      if (pressed(i)) {
        this.heldSince.set(dir, now);
        dpad.push(dir);
        continue;
      }
      const since = this.heldSince.get(dir) ?? now;
      const last = this.lastRepeat.get(dir) ?? since + NAV_REPEAT_DELAY_MS - NAV_REPEAT_INTERVAL_MS;
      if (now - since >= NAV_REPEAT_DELAY_MS && now - last >= NAV_REPEAT_INTERVAL_MS) {
        this.lastRepeat.set(dir, now);
        dpad.push(dir);
      }
    }

    const stick = stickVector(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const dpadVector = {
      x: (down(BUTTON.RIGHT) ? 1 : 0) - (down(BUTTON.LEFT) ? 1 : 0),
      y: (down(BUTTON.DOWN) ? 1 : 0) - (down(BUTTON.UP) ? 1 : 0),
    };
    this.previous = pad.buttons.slice();
    const active = pad.buttons.some(Boolean) || stick.x !== 0 || stick.y !== 0;
    return { actions, dpad, stick, dpadVector, active };
  }

  reset(): void {
    this.previous = [];
    this.heldSince.clear();
    this.lastRepeat.clear();
  }
}

/** Stick plus D-pad, clamped to length 1. */
export function combineMovement(stick: Vec, dpad: Vec): Vec {
  const x = stick.x + dpad.x;
  const y = stick.y + dpad.y;
  const length = Math.hypot(x, y);
  return length > 1 ? { x: x / length, y: y / length } : { x, y };
}

/** The browser's controller, reduced to what the reader needs. First connected standard pad wins. */
export function snapshotOf(pads: readonly (Gamepad | null)[]): { pad: PadSnapshot; id: string } | null {
  const pad = pads.find((p): p is Gamepad => p !== null && p.connected);
  if (!pad) return null;
  return { pad: { buttons: pad.buttons.map((b) => b.pressed), axes: pad.axes.slice() }, id: pad.id };
}
