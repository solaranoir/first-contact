import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Guards design bible deviation D-2: status and feedback colours are approved existing
// variants defined once as --status-* / --feedback-* tokens in tokens.css.
const root = process.cwd();
const tokensCss = readFileSync(resolve(root, 'src/ui/tokens.css'), 'utf8');

const STATUS_LITERALS = [
  '#d9e6cf', '#dce6d5', '#f6d59b', '#ffd7cb', '#e48a6f', '#3d1d17',
  '#ffece6', '#e4eef0', '#ffe2d8', '#e2eed9', '#f8e4be',
];

function uiSources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return uiSources(p);
    return /\.(css|tsx?)$/.test(e.name) && !p.endsWith('tokens.css') && !p.includes('/tests/') ? [p] : [];
  });
}

describe('status semantics tokens (D-2)', () => {
  it('defines every approved status colour in tokens.css', () => {
    for (const hex of STATUS_LITERALS) expect(tokensCss.toLowerCase()).toContain(hex);
  });

  it('keeps status colour literals out of components and stylesheets', () => {
    const offenders = uiSources(resolve(root, 'src')).flatMap((file) => {
      const text = readFileSync(file, 'utf8').toLowerCase();
      return STATUS_LITERALS.filter((hex) => text.includes(hex)).map((hex) => `${file.slice(root.length + 1)}: ${hex}`);
    });
    expect(offenders).toEqual([]);
  });
});
