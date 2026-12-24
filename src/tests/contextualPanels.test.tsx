import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OpenModal } from '../app/modals/activeModal.ts';
import { CONTEXTUAL_PANELS, layerOf, presentationOf } from '../app/modals/presentation.ts';
import { createInitialState } from '../domain/index.ts';
import { CONTEXT_PANEL_ATTR } from '../game/bridge.ts';
import { KeyboardInput } from '../game/input/keyboardInput.ts';
import { createDefaultSettings } from '../persistence/settingsRepository.ts';
import { ModalFrame } from '../ui/ModalFrame.tsx';
import { PanelPresentationContext, type PanelPresentation } from '../ui/panelPresentation.ts';
import { InventoryPanel } from '../ui/panels/InventoryPanel.tsx';

afterEach(() => cleanup());

function Frame({ presentation, onClose = () => {} }: { presentation: PanelPresentation; onClose?: () => void }) {
  return (
    <PanelPresentationContext.Provider value={presentation}>
      <ModalFrame title="Field Journal" onClose={onClose} testId="frame">
        <button type="button">First</button>
        <button type="button">Last</button>
      </ModalFrame>
    </PanelPresentationContext.Provider>
  );
}

describe('GUG-064 which panels are contextual', () => {
  it('opens ordinary interactions beside the world', () => {
    const contextual: OpenModal[] = [
      { type: 'dialogue', payload: { id: 'x', speaker: 'Sun-Dome Greenhouse', role: 'Note', lines: [{ kind: 'narration', text: 'Hi' }] } },
      { type: 'locker' },
      { type: 'survey', postId: null },
      { type: 'journal' },
      { type: 'inventory' },
    ];
    for (const m of contextual) expect(presentationOf(m), m.type).toBe('contextual');
    expect(CONTEXTUAL_PANELS.size).toBe(contextual.length);
  });

  it('keeps tasks and decisions modal', () => {
    const modal: OpenModal[] = [
      { type: 'radio' },
      { type: 'power' },
      { type: 'relay' },
      { type: 'console' },
      { type: 'workshop' },
      { type: 'navigation' },
      { type: 'directory' },
      { type: 'pause' },
      { type: 'save-conflict' },
      { type: 'ending' },
    ];
    for (const m of modal) expect(presentationOf(m), m.type).toBe('modal');
  });

  it('reports the open layer', () => {
    expect(layerOf(null)).toBe('none');
    expect(layerOf({ type: 'journal' })).toBe('contextual');
    expect(layerOf({ type: 'pause' })).toBe('modal');
  });
});

describe('GUG-064 contextual frame', () => {
  it('is a non-modal dialog docked without a backdrop', () => {
    const { container } = render(<Frame presentation="contextual" />);
    const dialog = screen.getByRole('dialog', { name: 'Field Journal' });
    expect(dialog.hasAttribute('aria-modal')).toBe(false);
    expect(dialog.hasAttribute(CONTEXT_PANEL_ATTR)).toBe(true);
    expect(dialog.getAttribute('data-presentation')).toBe('contextual');
    expect(container.querySelector('.modal-backdrop')).toBeNull();
    expect(container.querySelector('.context-dock')).not.toBeNull();
  });

  it('takes focus on open, lets Tab leave, and closes on Escape', () => {
    const onClose = vi.fn();
    render(<Frame presentation="contextual" onClose={onClose} />);
    const first = screen.getByRole('button', { name: 'Close Field Journal' });
    expect(document.activeElement).toBe(first);
    const last = screen.getByRole('button', { name: 'Last' });
    last.focus();
    // Not trapped: the browser's own Tab is left to run.
    expect(fireEvent.keyDown(last, { key: 'Tab' })).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('hands focus back on close only if the player is not already elsewhere', () => {
    const opener = document.createElement('button');
    const hud = document.createElement('button');
    document.body.append(opener, hud);

    opener.focus();
    const first = render(<Frame presentation="contextual" />);
    first.unmount();
    expect(document.activeElement).toBe(opener);

    opener.focus();
    const second = render(<Frame presentation="contextual" />);
    hud.focus(); // the player moved on (walked away, used the HUD)
    second.unmount();
    expect(document.activeElement).toBe(hud);

    opener.remove();
    hud.remove();
  });

  it('modal frames are unchanged: aria-modal, backdrop and a Tab trap', () => {
    const { container } = render(<Frame presentation="modal" />);
    const dialog = screen.getByRole('dialog', { name: 'Field Journal' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.hasAttribute(CONTEXT_PANEL_ATTR)).toBe(false);
    expect(container.querySelector('.modal-backdrop')).not.toBeNull();
    const last = screen.getByRole('button', { name: 'Last' });
    last.focus();
    expect(fireEvent.keyDown(window, { key: 'Tab' })).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close Field Journal' }));
  });
});

describe('GUG-064 world keys beside a contextual panel', () => {
  function keyboard() {
    const onInteract = vi.fn();
    const input = new KeyboardInput({
      isPaused: () => false,
      interactCode: () => 'KeyE',
      onInteract,
      onToggleOverlay: () => {},
      onHeldInputLost: () => {},
    });
    input.attach();
    const bindings = createDefaultSettings().keyBindings;
    return { input, onInteract, moving: () => input.vector(bindings, { x: 0, y: 0 }) };
  }

  function panelButton() {
    const panel = document.createElement('div');
    panel.setAttribute(CONTEXT_PANEL_ATTR, '');
    const button = document.createElement('button');
    panel.append(button);
    document.body.append(panel);
    return { button, remove: () => panel.remove() };
  }

  it('still walks from a plain panel button, but Interact there does nothing', () => {
    const { input, onInteract, moving } = keyboard();
    const { button, remove } = panelButton();
    fireEvent.keyDown(button, { code: 'KeyE', key: 'e' });
    expect(onInteract).not.toHaveBeenCalled();
    fireEvent.keyDown(button, { code: 'ArrowDown', key: 'ArrowDown' });
    expect(moving()).toEqual({ x: 0, y: 1 });
    input.detach();
    remove();
  });

  it('does not walk on a key the focused control used', () => {
    const { input, moving } = keyboard();
    const { button, remove } = panelButton();
    button.addEventListener('keydown', (e) => e.preventDefault());
    fireEvent.keyDown(button, { code: 'ArrowRight', key: 'ArrowRight' });
    expect(moving()).toEqual({ x: 0, y: 0 });
    input.detach();
    remove();
  });

  it('Interact outside a panel still interacts', () => {
    const { input, onInteract } = keyboard();
    fireEvent.keyDown(document.body, { code: 'KeyE', key: 'e' });
    expect(onInteract).toHaveBeenCalledTimes(1);
    input.detach();
  });

  it("satchel pocket keys are used by the pockets, even at the grid's edge", () => {
    const state = { ...createInitialState(), inventory: { 'repair-kit': 1, 'spare-fuse': 2 } };
    render(
      <PanelPresentationContext.Provider value="contextual">
        <InventoryPanel state={state} onClose={() => {}} />
      </PanelPresentationContext.Provider>,
    );
    const last = screen.getByTestId('satchel-slot-spare-fuse');
    fireEvent.click(last);
    // fireEvent returns false when the default was prevented.
    expect(fireEvent.keyDown(last, { key: 'ArrowRight' })).toBe(false);
    expect(fireEvent.keyDown(last, { key: 'ArrowDown' })).toBe(false);
  });
});
