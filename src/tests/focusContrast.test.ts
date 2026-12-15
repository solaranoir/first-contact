import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Guards design bible deviation D-1: focus indicators need >= 3:1 non-text contrast
// (WCAG 2.2 SC 1.4.11) against the surface they are drawn on.
const tokensCss = readFileSync(resolve(process.cwd(), 'src/ui/tokens.css'), 'utf8');
const stylesCss = readFileSync(resolve(process.cwd(), 'src/ui/styles.css'), 'utf8');

function customProps(css: string): Map<string, string> {
  const props = new Map<string, string>();
  for (const [, name, value] of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    if (name && value) props.set(name, value.trim());
  }
  return props;
}

const props = customProps(tokensCss);

function resolveColor(value: string): string {
  const token = value.match(/var\((--[\w-]+)\)/)?.[1];
  if (token) {
    const next = props.get(token);
    if (!next) throw new Error(`Unknown token ${token}`);
    return resolveColor(next);
  }
  const hex = value.match(/#[0-9a-fA-F]{6}\b/)?.[0];
  if (!hex) throw new Error(`No colour in "${value}"`);
  return hex;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe('focus indicator contrast (design bible D-1)', () => {
  const darkRing = resolveColor(props.get('--focus-ring') ?? '');
  const lightRing = resolveColor(props.get('--focus-ring-on-light') ?? '');

  it.each([
    ['app background', '--bg-app'],
    ['dark panel', '--bg-panel-dark'],
  ])('default ring meets 3:1 on %s', (_name, token) => {
    expect(contrast(darkRing, resolveColor(`var(${token})`))).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ['light panel', '--bg-panel-light'],
    ['cream panel / toast banner', '--bg-panel-cream'],
    ['stardust light', '--color-stardust-light'],
  ])('on-light ring meets 3:1 on %s', (_name, token) => {
    expect(contrast(lightRing, resolveColor(`var(${token})`))).toBeGreaterThanOrEqual(3);
  });

  it('applies the on-light ring to the cream toast banner and parchment surfaces', () => {
    const selectors =
      stylesCss.match(/([^{}]*)\{\s*outline:\s*var\(--focus-ring-on-light\);\s*\}/)?.[1] ?? '';
    expect(selectors).toContain('.hud-toast-banner:not(.warning) :focus-visible');
    expect(selectors).toContain('.parchment-surface :focus-visible');
  });
});
