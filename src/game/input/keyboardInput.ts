import type { KeyBindings } from '../../persistence/settingsRepository.ts';
import { CONTEXT_PANEL_ATTR, type VirtualInputVector } from '../bridge.ts';

/**
 * Movement direction from held keys (the bound keys and the arrow keys) plus the on-screen
 * stick. Not normalised: the caller normalises when it moves.
 */
export function movementVector(keys: ReadonlySet<string>, bindings: KeyBindings, virtual: VirtualInputVector): VirtualInputVector {
  let x = virtual.x;
  let y = virtual.y;
  if (keys.has(bindings.moveLeft) || keys.has('ArrowLeft')) x -= 1;
  if (keys.has(bindings.moveRight) || keys.has('ArrowRight')) x += 1;
  if (keys.has(bindings.moveUp) || keys.has('ArrowUp')) y -= 1;
  if (keys.has(bindings.moveDown) || keys.has('ArrowDown')) y += 1;
  return { x, y };
}

/** No movement: what the on-screen stick reads after a reset (GUG-013). */
export const NO_MOVEMENT: VirtualInputVector = Object.freeze({ x: 0, y: 0 });

/** True when a movement vector is large enough to count as input. */
export function hasMovementInput(v: VirtualInputVector): boolean {
  return Math.abs(v.x) > 0.01 || Math.abs(v.y) > 0.01;
}

export interface KeyboardInputHandlers {
  isPaused(): boolean;
  /** The key code bound to Interact. */
  interactCode(): string;
  onInteract(): void;
  /** Development only: F8 toggles the world-geometry overlay. */
  onToggleOverlay(): void;
  /**
   * GUG-013: the window lost focus or the page was hidden, so key-up and pointer-up events may
   * never arrive. The owner drops every held input, the on-screen stick included.
   */
  onHeldInputLost(): void;
}

/**
 * Window keyboard listeners: tracks held keys, fires Interact, and ignores typing in form
 * fields, keys a focused control already handled, and Interact inside a contextual panel. Held keys are dropped on blur, when the page is hidden, and while paused.
 *
 * GUG-013: after a reset, a key still physically held does not move the player again until it
 * is pressed afresh. Its auto-repeat key-downs are ignored, so nothing moves on resume or after
 * a scene change without a new press.
 */
export class KeyboardInput {
  private readonly keys = new Set<string>();
  private attached = false;

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (import.meta.env.DEV && event.code === 'F8') {
      event.preventDefault();
      this.handlers.onToggleOverlay();
      return;
    }
    if (this.handlers.isPaused()) return;
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    // GUG-064: the world keeps running beside a contextual panel. A key the focused control
    // already used (arrows in the satchel's pockets) doesn't also walk, and Interact pressed
    // inside the panel belongs to the panel, not to the object the player stands at.
    if (event.defaultPrevented) return;
    const inPanel = (event.target as Element | null)?.closest?.(`[${CONTEXT_PANEL_ATTR}]`) != null;
    if (inPanel && event.code === this.handlers.interactCode()) return;
    // An auto-repeat of a key that is not held here was pressed before the last reset.
    if (event.repeat && !this.keys.has(event.code)) return;

    this.keys.add(event.code);
    if (event.code === this.handlers.interactCode()) {
      event.preventDefault();
      this.handlers.onInteract();
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
    this.handlers.onHeldInputLost();
  };

  private readonly onVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') this.onBlur();
  };

  constructor(private readonly handlers: KeyboardInputHandlers) {}

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  detach(): void {
    if (this.attached) {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.onBlur);
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      this.attached = false;
    }
    this.keys.clear();
  }

  clear(): void {
    this.keys.clear();
  }

  vector(bindings: KeyBindings, virtual: VirtualInputVector): VirtualInputVector {
    return movementVector(this.keys, bindings, virtual);
  }
}
