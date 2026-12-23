import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, reduceGameState, type Command, type GameState } from '../domain/index.ts';
import { columnsFromTops, nextPocketIndex } from '../ui/satchelNav.ts';
import { InventoryPanel } from '../ui/panels/InventoryPanel.tsx';

afterEach(() => cleanup());

function run(commands: Command[]): GameState {
  return commands.reduce((s, c) => {
    const r = reduceGameState(s, c);
    if (!r.ok) throw new Error(`${c.type}: ${r.reason}`);
    return r.state;
  }, createInitialState());
}
const packed = () =>
  run([
    { type: 'START_MISSION' },
    { type: 'IDENTIFY_SIGNAL', frequencyHz: 7_113_100 },
    { type: 'COLLECT', sourceId: 'ranch-locker-kit' },
    { type: 'COLLECT', sourceId: 'ranch-locker-fuse' },
  ]);
/** A satchel with all five items, two fuses among them (state built directly for the layout). */
const full = (): GameState => ({
  ...packed(),
  inventory: { 'repair-kit': 1, 'spare-fuse': 2, 'replacement-cable': 1, recording: 1, 'receiver-upgrade': 1 },
});

describe('GUG-061 pocket navigation', () => {
  it('moves through a grid without wrapping', () => {
    // 5 items in rows of 3: [0 1 2] [3 4]
    expect(nextPocketIndex('ArrowRight', 0, 5, 3)).toBe(1);
    expect(nextPocketIndex('ArrowRight', 4, 5, 3)).toBe(4);
    expect(nextPocketIndex('ArrowLeft', 0, 5, 3)).toBe(0);
    expect(nextPocketIndex('ArrowDown', 1, 5, 3)).toBe(4);
    expect(nextPocketIndex('ArrowDown', 2, 5, 3)).toBe(2); // nothing below
    expect(nextPocketIndex('ArrowUp', 4, 5, 3)).toBe(1);
    expect(nextPocketIndex('ArrowUp', 1, 5, 3)).toBe(1);
    expect(nextPocketIndex('Home', 3, 5, 3)).toBe(0);
    expect(nextPocketIndex('End', 0, 5, 3)).toBe(4);
    expect(nextPocketIndex('Enter', 0, 5, 3)).toBeNull();
    expect(nextPocketIndex('ArrowRight', 0, 0, 3)).toBeNull();
  });

  it('reads the column count from the pockets’ positions', () => {
    expect(columnsFromTops([10, 10, 10, 140, 140])).toBe(3);
    expect(columnsFromTops([10, 10, 140])).toBe(2);
    expect(columnsFromTops([])).toBe(1);
  });
});

describe('GUG-061 satchel', () => {
  it('shows each carried item in a pocket with its icon, name and quantity, plus empty pockets', () => {
    render(<InventoryPanel state={full()} onClose={vi.fn()} />);
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(5);
    expect(screen.getByRole('option', { name: '30A Meridian Cartridge Fuse, quantity 2' })).toBeTruthy();
    const fuse = screen.getByTestId('satchel-slot-spare-fuse');
    expect(fuse.textContent).toContain('×2');
    expect(fuse.querySelector('img')?.getAttribute('alt')).toBe(''); // named by the option itself
    expect(document.querySelectorAll('.satchel-pocket.is-empty')).toHaveLength(1);
    expect(screen.getByTestId('satchel-count').textContent).toBe('5 items carried');
  });

  it('describes the chosen item on the journal card, with a described large icon', () => {
    render(<InventoryPanel state={packed()} onClose={vi.fn()} />);
    const detail = screen.getByTestId('satchel-detail');
    expect(detail.querySelector('h3')?.textContent).toBe('Frontier Repair Kit');
    expect(screen.getByTestId('satchel-detail-qty').textContent).toBe('Quantity 1');
    expect(screen.getByTestId('satchel-detail-use').textContent).toContain('Reusable');
    expect(screen.getByRole('img', { name: /canvas tool roll/i }).getAttribute('width')).toBe('128');
    fireEvent.click(screen.getByTestId('satchel-slot-spare-fuse'));
    expect(detail.querySelector('h3')?.textContent).toBe('30A Meridian Cartridge Fuse');
    expect(screen.getByTestId('satchel-detail-use').textContent).toContain('Used up when fitted');
  });

  it('is one tab stop; arrows and Home/End choose and focus pockets', () => {
    render(<InventoryPanel state={full()} onClose={vi.fn()} />);
    const options = screen.getAllByRole('option');
    expect(options.filter((o) => o.tabIndex === 0)).toHaveLength(1);
    expect(options[0]!.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(options[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(options[1]);
    expect(options[1]!.getAttribute('aria-selected')).toBe('true');
    expect(options[1]!.tabIndex).toBe(0);
    expect(options[0]!.tabIndex).toBe(-1);

    fireEvent.keyDown(options[1]!, { key: 'End' });
    expect(document.activeElement).toBe(options[4]);
    fireEvent.keyDown(options[4]!, { key: 'Home' });
    expect(document.activeElement).toBe(options[0]);
  });

  it('links the chosen pocket to its description for screen readers', () => {
    render(<InventoryPanel state={packed()} onClose={vi.fn()} />);
    const chosen = screen.getByRole('option', { selected: true });
    const descId = chosen.getAttribute('aria-describedby');
    expect(descId).toBeTruthy();
    expect(document.getElementById(descId!)?.textContent).toMatch(/Canvas roll/);
    expect(screen.getByRole('listbox', { name: 'Satchel pockets' })).toBeTruthy();
  });

  it('keeps the chosen item’s pocket valid when it is used up', () => {
    const state = packed();
    const { rerender } = render(<InventoryPanel state={state} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId('satchel-slot-spare-fuse'));
    rerender(<InventoryPanel state={{ ...state, inventory: { 'repair-kit': 1 } }} onClose={vi.fn()} />);
    expect(screen.getByTestId('satchel-detail').querySelector('h3')?.textContent).toBe('Frontier Repair Kit');
  });

  it('says when the satchel is empty, without a listbox', () => {
    render(<InventoryPanel state={run([{ type: 'START_MISSION' }])} onClose={vi.fn()} />);
    expect(screen.getByTestId('satchel-count').textContent).toBe('Empty');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.queryByTestId('satchel-detail')).toBeNull();
    expect(screen.getByText(/Your satchel is empty/)).toBeTruthy();
  });
});
