import { cleanup, render, screen } from '@testing-library/react';
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import {
  COWGIRL_BADGE_ANCHOR,
  COWGIRL_PORTRAIT_OUTFIT,
  EXPRESSION_DESCRIPTION,
  PORTRAIT_DISPLAY_PX,
  PORTRAIT_EXPRESSIONS,
  PORTRAIT_LARGE_DISPLAY_PX,
  PORTRAIT_LARGE_SOURCE_PX,
  PORTRAIT_SHEETS,
  PORTRAIT_SOURCE_PX,
  portraitId,
} from '../content/assets/portraits.ts';
import { HatBadgeSchema, OutfitToneSchema } from '../domain/schemas.ts';
import { Portrait } from '../ui/Portrait.tsx';
import { PORTRAIT_LARGE_URLS, PORTRAIT_URLS } from '../ui/portraitUrls.ts';

afterEach(() => cleanup());

function pngHeader(file: string) {
  const b = fs.readFileSync(file);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), bitDepth: b[24], colourType: b[25] };
}

describe('GUG-050 dialogue portraits', () => {
  it('has four expressions for each recurring character, by stable kebab-case ID', () => {
    expect(PORTRAIT_EXPRESSIONS.cowgirl).toHaveLength(4);
    expect(PORTRAIT_EXPRESSIONS.scout).toHaveLength(4);
    for (const sheet of PORTRAIT_SHEETS) {
      expect(sheet.ids).toHaveLength(4);
      for (const id of sheet.ids) {
        expect(id).toMatch(/^portrait-[a-z0-9-]+$/);
        expect(PORTRAIT_URLS[id]).toBeTruthy();
        expect(PORTRAIT_LARGE_URLS[id]).toBeTruthy();
      }
    }
  });

  it('ships every portrait as an RGBA PNG at exactly 2× each display size, with its sheet kept', () => {
    expect(PORTRAIT_SOURCE_PX).toBe(PORTRAIT_DISPLAY_PX * 2);
    expect(PORTRAIT_LARGE_SOURCE_PX).toBe(PORTRAIT_LARGE_DISPLAY_PX * 2);
    for (const sheet of PORTRAIT_SHEETS) {
      expect(fs.existsSync(sheet.original)).toBe(true);
      expect(sheet.provenance.source).toContain('prepare-portraits');
      for (const id of sheet.ids) {
        const small = pngHeader(`src/assets/art/portraits/${id}.png`);
        expect(small).toEqual({ width: PORTRAIT_SOURCE_PX, height: PORTRAIT_SOURCE_PX, bitDepth: 8, colourType: 6 });
        const large = pngHeader(`src/assets/art/portraits/${id}-large.png`);
        expect(large).toEqual({ width: PORTRAIT_LARGE_SOURCE_PX, height: PORTRAIT_LARGE_SOURCE_PX, bitDepth: 8, colourType: 6 });
      }
    }
  });

  it('gives every jacket choice a portrait set, and every expression a description', () => {
    for (const outfit of OutfitToneSchema.options) {
      for (const expression of PORTRAIT_EXPRESSIONS.cowgirl) {
        expect(PORTRAIT_URLS[portraitId('cowgirl', expression, outfit)], `${outfit} ${expression}`).toBeTruthy();
      }
      expect(OutfitToneSchema.options).toContain(COWGIRL_PORTRAIT_OUTFIT[outfit]);
    }
    for (const e of [...PORTRAIT_EXPRESSIONS.cowgirl, ...PORTRAIT_EXPRESSIONS.scout]) {
      expect(EXPRESSION_DESCRIPTION[e].length).toBeGreaterThan(8);
    }
  });

  it("knows where the painted star sits on the cowgirl's hat in every expression", () => {
    expect(Object.keys(COWGIRL_BADGE_ANCHOR).sort()).toEqual([...PORTRAIT_EXPRESSIONS.cowgirl].sort());
    for (const a of Object.values(COWGIRL_BADGE_ANCHOR)) {
      // On the hat: upper half, right of centre (the figure faces right), a small mark.
      expect(a.y).toBeGreaterThan(0.05);
      expect(a.y).toBeLessThan(0.4);
      expect(a.x).toBeGreaterThan(0.4);
      expect(a.x).toBeLessThan(0.9);
      expect(a.size).toBeGreaterThan(0.03);
      expect(a.size).toBeLessThan(0.2);
    }
  });
});

describe('GUG-050 Portrait', () => {
  const appearance = (hatBadge: 'star' | 'crescent' | 'sun', outfit: 'rust' | 'sage' | 'orbit' = 'rust') => ({
    outfit,
    hatBadge,
  });

  it('is decorative by default, since the name is shown beside it', () => {
    render(<Portrait name="Juno" character="cowgirl" expression="smile" appearance={appearance('star')} />);
    const img = screen.getByTestId('portrait-cowgirl-smile');
    expect(img.getAttribute('alt')).toBe('');
    expect(img.getAttribute('width')).toBe(String(PORTRAIT_DISPLAY_PX));
  });

  it("names the character and expression when it stands alone, using the player's names", () => {
    render(<Portrait name="Biscuit" character="scout" expression="sniffing" decorative={false} large />);
    const img = screen.getByRole('img', { name: 'Biscuit, nose to the ground, sniffing' });
    expect(img.getAttribute('width')).toBe(String(PORTRAIT_LARGE_DISPLAY_PX));
    expect(img.getAttribute('data-portrait-id')).toBe('portrait-scout-sniffing');
  });

  it('shows the drawn star as painted, and pins a crescent or sun badge over it', () => {
    const { rerender } = render(
      <Portrait name="Juno" character="cowgirl" expression="thinking" appearance={appearance('star')} />,
    );
    expect(screen.queryByTestId(/portrait-badge-/)).toBeNull();
    for (const badge of HatBadgeSchema.options.filter((b) => b !== 'star')) {
      rerender(<Portrait name="Juno" character="cowgirl" expression="thinking" appearance={appearance(badge)} />);
      const pin = screen.getByTestId(`portrait-badge-${badge}`);
      const anchor = COWGIRL_BADGE_ANCHOR.thinking;
      expect(pin.style.left).toBe(`${anchor.x * 100}%`);
      expect(pin.style.top).toBe(`${anchor.y * 100}%`);
      // Wider than the painted star, so none of it shows around the pin.
      expect(pin.style.width).toMatch(/%$/);
      expect(parseFloat(pin.style.width)).toBeGreaterThan(anchor.size * 100);
    }
  });

  it('uses the rust set for sage and orbit jackets until those sheets arrive', () => {
    render(<Portrait name="Juno" character="cowgirl" expression="steady" appearance={appearance('star', 'orbit')} />);
    expect(screen.getByTestId('portrait-cowgirl-steady').getAttribute('data-portrait-id')).toBe(
      'portrait-cowgirl-rust-steady',
    );
  });
});
