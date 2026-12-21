import type { KeyBindings } from '../../persistence/settingsRepository.ts';
import type { VirtualInputVector } from '../bridge.ts';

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
}

/**
 * Window keyboard listeners: tracks held keys, fires Interact, and ignores typing in form
 * fields. Held keys are dropped on blur and while paused.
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
  };

  constructor(private readonly handlers: KeyboardInputHandlers) {}

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    if (this.attached) {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.onBlur);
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
