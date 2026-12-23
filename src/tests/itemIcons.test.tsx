import { cleanup, render, screen } from '@testing-library/react';
import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEMS } from '../content/index.ts';
import { ITEM_ICONS, ITEM_ICON_DISPLAY_PX, ITEM_ICON_SOURCE_PX } from '../content/assets/itemIcons.ts';
import { createInitialState, reduceGameState } from '../domain/index.ts';
import { ItemIcon } from '../ui/ItemIcon.tsx';
import { ITEM_ICON_URLS } from '../ui/itemIconUrls.ts';
import { InventoryPanel } from '../ui/panels/InventoryPanel.tsx';

afterEach(() => cleanup());

/** Width, height, bit depth and colour type from a PNG's IHDR chunk. */
function pngHeader(file: string) {
  const b = fs.readFileSync(file);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), bitDepth: b[24], colourType: b[25] };
}

describe('GUG-049 inventory icon library', () => {
  it('has exactly one icon for every item, by stable kebab-case ID', () => {
    expect(ITEM_ICONS.map((i) => i.itemId).sort()).toEqual(ITEMS.map((i) => i.id).sort());
    for (const item of ITEMS) {
      expect(item.icon).toBe(`item-${item.id}`);
      expect(ITEM_ICONS.some((i) => i.id === item.icon)).toBe(true);
      expect(ITEM_ICON_URLS[item.icon]).toBeTruthy();
    }
  });

  it('ships each icon as an RGBA PNG at exactly 2× its display size, with its original kept', () => {
    expect(ITEM_ICON_SOURCE_PX).toBe(ITEM_ICON_DISPLAY_PX * 2);
    for (const icon of ITEM_ICONS) {
      const header = pngHeader(`src/assets/art/items/${icon.id}.png`);
      expect(header).toEqual({ width: ITEM_ICON_SOURCE_PX, height: ITEM_ICON_SOURCE_PX, bitDepth: 8, colourType: 6 });
      expect(icon.sourceSize).toEqual({ width: header.width, height: header.height });
      expect(fs.existsSync(icon.original)).toBe(true);
      expect(icon.provenance.source).toContain('prepare-item-icons');
      // GUG-061: the detail card's large icon, also exactly 2×.
      const large = pngHeader(`src/assets/art/items/${icon.id}-large.png`);
      expect(large).toEqual({ width: 256, height: 256, bitDepth: 8, colourType: 6 });
      expect(icon.largeSourceSize).toEqual({ width: large.width, height: large.height });
    }
  });

  it('gives every icon alt text that describes the picture, not the name again', () => {
    for (const item of ITEMS) {
      expect(item.iconAlt.length).toBeGreaterThan(20);
      expect(item.iconAlt.toLowerCase()).not.toBe(item.name.toLowerCase());
      expect(item.iconAlt).not.toMatch(/icon|image|picture/i);
    }
  });

  it('renders at display size with its alt text, and nothing for an unknown item', () => {
    render(<ItemIcon itemId="spare-fuse" />);
    const img = screen.getByRole('img', { name: /ceramic cartridge fuse/i });
    expect(img.getAttribute('width')).toBe(String(ITEM_ICON_DISPLAY_PX));
    const { container } = render(<ItemIcon itemId="no-such-item" />);
    expect(container.innerHTML).toBe('');
  });

  it('shows each carried item with its icon and name in the pack', () => {
    const steps = [
      { type: 'START_MISSION' },
      { type: 'IDENTIFY_SIGNAL', frequencyHz: 7_113_100 },
      { type: 'COLLECT', sourceId: 'ranch-locker-kit' },
      { type: 'COLLECT', sourceId: 'ranch-locker-fuse' },
    ] as const;
    const state = steps.reduce((s, c) => {
      const r = reduceGameState(s, c);
      if (!r.ok) throw new Error(r.reason);
      return r.state;
    }, createInitialState());
    render(<InventoryPanel state={state} onClose={vi.fn()} />);
    expect(screen.getByTestId('item-icon-repair-kit')).toBeTruthy();
    expect(screen.getByTestId('item-icon-spare-fuse')).toBeTruthy();
    expect(screen.getByTestId('satchel-slot-repair-kit').textContent).toContain('Frontier Repair Kit');
    expect(screen.queryByTestId('item-icon-recording')).toBeNull();
  });
});
