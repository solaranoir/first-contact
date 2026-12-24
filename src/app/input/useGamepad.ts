import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { CONTEXT_PANEL_ATTR, type GameBridge } from '../../game/bridge.ts';
import { isTextEntryTarget } from '../modals/shortcuts.ts';
import {
  ACTION_KEY,
  GamepadReader,
  combineMovement,
  gamepadStyle,
  snapshotOf,
  type DpadDirection,
  type GamepadFrame,
  type InputModeState,
  type Vec,
} from './gamepad.ts';


const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Where the D-pad moves focus: the open modal, a contextual panel that holds focus, or the
 * whole page outside play (title screen). Null means the D-pad walks.
 */
export function navigationScope(doc: Document, playing: boolean): HTMLElement | null {
  const modal = doc.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
  if (modal) return modal;
  const active = doc.activeElement;
  const panel = active?.closest?.<HTMLElement>(`[${CONTEXT_PANEL_ATTR}]`) ?? null;
  if (panel) return panel;
  return playing ? null : doc.body;
}

function focusables(scope: HTMLElement): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0 || el === el.ownerDocument.activeElement);
}

/** Moves focus to the previous or next control in the scope, wrapping. */
export function moveFocus(scope: HTMLElement, step: 1 | -1): HTMLElement | null {
  const list = focusables(scope);
  if (list.length === 0) return null;
  const index = list.indexOf(scope.ownerDocument.activeElement as HTMLElement);
  const next = index === -1 ? list[step === 1 ? 0 : list.length - 1]! : list[(index + step + list.length) % list.length]!;
  next.focus();
  next.scrollIntoView?.({ block: 'nearest' });
  return next;
}

/** Sets a form control's value the way React notices (native setter plus an input/change event). */
function setNativeValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Left and right adjust a focused slider or select instead of moving focus. Returns true if used. */
export function adjustControl(el: Element | null, dir: DpadDirection): boolean {
  if (dir !== 'left' && dir !== 'right') return false;
  const step = dir === 'right' ? 1 : -1;
  if (el instanceof HTMLInputElement && el.type === 'range') {
    const before = el.value;
    if (step === 1) el.stepUp();
    else el.stepDown();
    const after = el.value;
    el.value = before;
    setNativeValue(el, after);
    return true;
  }
  if (el instanceof HTMLSelectElement) {
    const index = Math.min(el.options.length - 1, Math.max(0, el.selectedIndex + step));
    const option = el.options[index];
    if (option) setNativeValue(el, option.value);
    return true;
  }
  return false;
}

function pressKey(target: EventTarget, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, code: key === 'Escape' ? 'Escape' : `Key${key.toUpperCase()}`, bubbles: true, cancelable: true }));
  target.dispatchEvent(new KeyboardEvent('keyup', { key, code: key === 'Escape' ? 'Escape' : `Key${key.toUpperCase()}`, bubbles: true }));
}

/** Applies one controller frame to the page. Exported for tests. */
export function applyGamepadFrame(
  frame: GamepadFrame,
  doc: Document,
  playing: boolean,
  bridge: GameBridge | null,
): Vec {
  const scope = navigationScope(doc, playing);
  const active = doc.activeElement;
  const inScope = scope !== null && active !== null && active !== doc.body && scope.contains(active);

  for (const dir of frame.dpad) {
    if (!scope) break;
    if (inScope && adjustControl(active, dir)) continue;
    moveFocus(scope, dir === 'up' || dir === 'left' ? -1 : 1);
  }

  for (const action of frame.actions) {
    if (action === 'confirm') {
      if (inScope && active instanceof HTMLElement) active.click();
      else if (playing && !scope) bridge?.triggerInteract();
      else if (scope) moveFocus(scope, 1);
      continue;
    }
    const key = ACTION_KEY[action];
    if (!key) continue;
    if (!playing && key !== 'Escape') continue;
    const target = active && active !== doc.body ? active : doc.body;
    if (key !== 'Escape' && isTextEntryTarget(target)) continue;
    pressKey(target, key);
  }

  if (!playing) return { x: 0, y: 0 };
  // The D-pad walks unless it is moving focus; the stick always walks (a modal pauses the world).
  return combineMovement(frame.stick, scope ? { x: 0, y: 0 } : frame.dpadVector);
}

/**
 * GUG-066: polls the first connected controller each frame while one is connected, and reports
 * whether the player is using a controller or the keyboard and mouse, for on-screen prompts.
 */
export function useGamepad(bridgeRef: MutableRefObject<GameBridge | null>, playing: boolean): InputModeState {
  const [state, setState] = useState<InputModeState>({ mode: 'keyboard', style: 'xbox' });
  const playingRef = useRef(playing);
  playingRef.current = playing;

  useEffect(() => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const reader = new GamepadReader();
    let raf: number | null = null;
    let lastMove: Vec = { x: 0, y: 0 };

    const sendMove = (move: Vec) => {
      if (Math.abs(move.x - lastMove.x) < 0.01 && Math.abs(move.y - lastMove.y) < 0.01) return;
      lastMove = move;
      bridgeRef.current?.setVirtualInput(move);
    };

    const tick = () => {
      raf = null;
      const snap = snapshotOf(navigator.getGamepads());
      if (!snap) {
        reader.reset();
        sendMove({ x: 0, y: 0 });
        return;
      }
      const frame = reader.read(snap.pad, performance.now());
      if (frame.active) {
        const style = gamepadStyle(snap.id);
        setState((s) => (s.mode === 'gamepad' && s.style === style ? s : { mode: 'gamepad', style }));
      }
      sendMove(applyGamepadFrame(frame, document, playingRef.current, bridgeRef.current));
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (raf === null) raf = requestAnimationFrame(tick);
    };
    const toKeyboard = (event: Event) => {
      if (!event.isTrusted) return;
      setState((s) => (s.mode === 'keyboard' ? s : { ...s, mode: 'keyboard' }));
    };
    const onDisconnect = () => {
      if (!snapshotOf(navigator.getGamepads())) setState((s) => ({ ...s, mode: 'keyboard' }));
    };

    window.addEventListener('gamepadconnected', start);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    window.addEventListener('keydown', toKeyboard);
    window.addEventListener('pointerdown', toKeyboard);
    if (snapshotOf(navigator.getGamepads())) start();
    return () => {
      window.removeEventListener('gamepadconnected', start);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
      window.removeEventListener('keydown', toKeyboard);
      window.removeEventListener('pointerdown', toKeyboard);
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, [bridgeRef]);

  return state;
}
