import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BUTTON,
  GAMEPAD_LABELS,
  GamepadReader,
  NAV_REPEAT_DELAY_MS,
  NAV_REPEAT_INTERVAL_MS,
  combineMovement,
  gamepadStyle,
  stickVector,
  type GamepadFrame,
} from '../app/input/gamepad.ts';
import { applyGamepadFrame, navigationScope } from '../app/input/useGamepad.ts';
import type { GameBridge } from '../game/bridge.ts';

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

const pad = (pressed: number[] = [], axes: number[] = [0, 0]) => {
  const buttons = Array.from({ length: 17 }, (_, i) => pressed.includes(i));
  return { buttons, axes };
};
const frame = (over: Partial<GamepadFrame> = {}): GamepadFrame => ({
  actions: [],
  dpad: [],
  stick: { x: 0, y: 0 },
  dpadVector: { x: 0, y: 0 },
  active: true,
  ...over,
});

describe('GUG-066 gamepad reader', () => {
  it('reports a button once when it goes down, not while held', () => {
    const r = new GamepadReader();
    expect(r.read(pad([BUTTON.A]), 0).actions).toEqual(['confirm']);
    expect(r.read(pad([BUTTON.A]), 16).actions).toEqual([]);
    expect(r.read(pad([]), 32).actions).toEqual([]);
    expect(r.read(pad([BUTTON.A, BUTTON.Y]), 48).actions.sort()).toEqual(['confirm', 'satchel']);
  });

  it('maps the documented defaults', () => {
    const r = new GamepadReader();
    const all = [BUTTON.A, BUTTON.B, BUTTON.X, BUTTON.Y, BUTTON.LB, BUTTON.RB, BUTTON.VIEW, BUTTON.MENU];
    expect(r.read(pad(all), 0).actions.sort()).toEqual(
      ['back', 'camera', 'confirm', 'journal', 'landmarks', 'map', 'pause', 'satchel'].sort(),
    );
  });

  it('repeats a held D-pad direction for menus after a delay', () => {
    const r = new GamepadReader();
    expect(r.read(pad([BUTTON.DOWN]), 0).dpad).toEqual(['down']);
    expect(r.read(pad([BUTTON.DOWN]), NAV_REPEAT_DELAY_MS - 1).dpad).toEqual([]);
    expect(r.read(pad([BUTTON.DOWN]), NAV_REPEAT_DELAY_MS).dpad).toEqual(['down']);
    expect(r.read(pad([BUTTON.DOWN]), NAV_REPEAT_DELAY_MS + 10).dpad).toEqual([]);
    expect(r.read(pad([BUTTON.DOWN]), NAV_REPEAT_DELAY_MS + NAV_REPEAT_INTERVAL_MS).dpad).toEqual(['down']);
    expect(r.read(pad([BUTTON.DOWN]), 2000).dpadVector).toEqual({ x: 0, y: 1 });
  });

  it('ignores stick drift inside the deadzone and never exceeds full speed', () => {
    expect(stickVector(0.1, -0.15)).toEqual({ x: 0, y: 0 });
    const full = stickVector(1, 0);
    expect(full.x).toBeCloseTo(1);
    const v = combineMovement({ x: 1, y: 0 }, { x: 0, y: 1 });
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
    expect(new GamepadReader().read(pad([], [0.05, 0.05]), 0).active).toBe(false);
  });

  it('names PlayStation buttons for Sony controllers, Xbox names otherwise', () => {
    expect(gamepadStyle('054c-0ce6-DualSense Wireless Controller')).toBe('playstation');
    expect(gamepadStyle('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)')).toBe('xbox');
    expect(GAMEPAD_LABELS.playstation.confirm).toBe('Cross');
  });

  it('drops everything when the controller disconnects', () => {
    const r = new GamepadReader();
    r.read(pad([BUTTON.A]), 0);
    expect(r.read(null, 16)).toMatchObject({ actions: [], active: false });
    expect(r.read(pad([BUTTON.A]), 32).actions).toEqual(['confirm']);
  });
});

describe('GUG-066 applying a controller frame', () => {
  const bridge = () => ({ triggerInteract: vi.fn() }) as unknown as GameBridge & { triggerInteract: ReturnType<typeof vi.fn> };

  function dialog() {
    render(
      <div role="dialog" aria-modal="true">
        <button type="button">First</button>
        <input type="range" min="0" max="1" step="0.1" defaultValue="0.5" aria-label="Volume" />
        <select aria-label="Size" defaultValue="1">
          <option value="1">1</option>
          <option value="2">2</option>
        </select>
        <button type="button">Last</button>
      </div>,
    );
    // jsdom has no layout; treat every control as visible.
    for (const el of document.querySelectorAll<HTMLElement>('button, input, select')) el.getClientRects = () => [{}] as unknown as DOMRectList;
  }

  it('walks with the stick and D-pad in the world, and A interacts', () => {
    const b = bridge();
    const move = applyGamepadFrame(frame({ actions: ['confirm'], dpadVector: { x: 1, y: 0 } }), document, true, b);
    expect(move).toEqual({ x: 1, y: 0 });
    expect(b.triggerInteract).toHaveBeenCalledTimes(1);
  });

  it('moves focus with the D-pad in a modal, wraps, and A presses the focused control', () => {
    dialog();
    expect(navigationScope(document, true)).toBe(screen.getByRole('dialog'));
    const move = applyGamepadFrame(frame({ dpad: ['down'], dpadVector: { x: 0, y: 1 } }), document, true, null);
    expect(document.activeElement).toBe(screen.getByText('First'));
    expect(move).toEqual({ x: 0, y: 0 });
    applyGamepadFrame(frame({ dpad: ['up'] }), document, true, null);
    expect(document.activeElement).toBe(screen.getByText('Last'));
    const onClick = vi.fn();
    screen.getByText('Last').addEventListener('click', onClick);
    const b = bridge();
    applyGamepadFrame(frame({ actions: ['confirm'] }), document, true, b);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(b.triggerInteract).not.toHaveBeenCalled();
  });

  it('left and right change a focused slider or list', () => {
    dialog();
    const slider = screen.getByLabelText('Volume') as HTMLInputElement;
    const onInput = vi.fn();
    slider.addEventListener('input', onInput);
    slider.focus();
    applyGamepadFrame(frame({ dpad: ['right'] }), document, true, null);
    expect(slider.value).toBe('0.6');
    expect(onInput).toHaveBeenCalled();
    const select = screen.getByLabelText('Size') as HTMLSelectElement;
    select.focus();
    applyGamepadFrame(frame({ dpad: ['right'] }), document, true, null);
    expect(select.value).toBe('2');
    expect(document.activeElement).toBe(select);
  });

  it('B, Menu and the panel buttons press the keyboard shortcuts', () => {
    const keys: string[] = [];
    window.addEventListener('keydown', (e) => keys.push(e.key));
    applyGamepadFrame(frame({ actions: ['back', 'pause', 'journal', 'map', 'satchel', 'landmarks', 'camera'] }), document, true, null);
    expect(keys).toEqual(['Escape', 'Escape', 'j', 'm', 'i', 'l', 'v']);
  });

  it('on the title screen the D-pad moves through the page and only Back is a shortcut', () => {
    render(
      <main>
        <button type="button">New Game</button>
        <button type="button">Continue</button>
      </main>,
    );
    for (const el of document.querySelectorAll<HTMLElement>('button')) el.getClientRects = () => [{}] as unknown as DOMRectList;
    const keys: string[] = [];
    window.addEventListener('keydown', (e) => keys.push(e.key));
    const move = applyGamepadFrame(frame({ dpad: ['down', 'down'], actions: ['journal'], stick: { x: 1, y: 0 } }), document, false, null);
    expect(document.activeElement).toBe(screen.getByText('Continue'));
    expect(move).toEqual({ x: 0, y: 0 });
    expect(keys).toEqual([]);
  });
});
