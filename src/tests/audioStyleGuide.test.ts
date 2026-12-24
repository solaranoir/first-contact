import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** GUG-069: keeps docs/design-bible/AUDIO-STYLE-GUIDE.md in step with the code and the manifest. */

const ROOT = process.cwd();
const read = (path: string) => readFileSync(resolve(ROOT, path), 'utf8');
const GUIDE = read('docs/design-bible/AUDIO-STYLE-GUIDE.md');

const AUDIO_EXTENSIONS = /\.(m4a|mp3|ogg|oga|opus|wav|webm|flac|aac|caf)$/i;
const AUDIO_ORIGINS = ['procedural', 'original-recording', 'original-composition', 'commissioned', 'cc0', 'cc-by', 'ai-generated'];
const REQUIRED_FIELDS = ['id', 'path', 'type', 'origin', 'status', 'license', 'attribution', 'author', 'source'] as const;

interface ManifestEntry { [field: string]: unknown; path: string; type: string }

function filesUnder(dir: string): string[] {
  let entries;
  try {
    entries = readdirSync(resolve(ROOT, dir), { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.flatMap((e) => (e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]));
}

/** Manifest paths may use `*` and `{a,b}`, as the image entries do. */
function manifestPathMatches(pattern: string, path: string): boolean {
  const source = pattern
    .split(/(\*|\{[^}]*\})/)
    .map((part) => {
      if (part === '*') return '[^/]*';
      if (part.startsWith('{')) return `(?:${part.slice(1, -1).split(',').map(escape).join('|')})`;
      return escape(part);
    })
    .join('');
  return new RegExp(`^${source}$`).test(path);
}
function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

describe('GUG-069 audio style guide', () => {
  it('lists every sound effect the game can play', () => {
    const adapter = read('src/audio/soundAdapter.ts');
    const union = /export type SfxName =([^;]+);/.exec(adapter)?.[1] ?? '';
    const names = [...union.matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]!);
    expect(names.length).toBeGreaterThan(0);
    const section = GUIDE.slice(GUIDE.indexOf('### 5.1'), GUIDE.indexOf('### 5.2'));
    for (const name of names) expect(section, `${name} missing from §5.1`).toContain(`| \`${name}\` |`);
  });

  it('keeps the beacon frequency out of the station list', () => {
    const stations = GUIDE.slice(GUIDE.indexOf('## 4.'), GUIDE.indexOf('## 5.'));
    expect(stations).toContain('7.113 MHz');
    expect(stations).toMatch(/never a station/);
  });

  it('gives every audio file in the repository a manifest entry with full provenance', () => {
    const manifest = JSON.parse(read('public/assets/manifest.json')) as { assets: ManifestEntry[] };
    const audioEntries = manifest.assets.filter((a) => a.type.startsWith('audio/'));
    for (const entry of audioEntries) {
      for (const field of REQUIRED_FIELDS) expect(entry[field], `${String(entry.id)}: ${field}`).toBeTruthy();
      expect(AUDIO_ORIGINS, `${String(entry.id)}: origin`).toContain(entry.origin);
    }
    const files = ['src', 'public'].flatMap(filesUnder).map((f) => relative(ROOT, resolve(ROOT, f)).split('\\').join('/'));
    for (const file of files.filter((f) => AUDIO_EXTENSIONS.test(f))) {
      expect(audioEntries.some((e) => manifestPathMatches(e.path, file)), `${file} has no audio manifest entry`).toBe(true);
    }
  });

  it('matches manifest globs the way the image entries use them', () => {
    expect(manifestPathMatches('src/assets/audio/sfx/*.m4a', 'src/assets/audio/sfx/latch.m4a')).toBe(true);
    expect(manifestPathMatches('src/assets/audio/sfx/*.m4a', 'src/assets/audio/sfx/x/latch.m4a')).toBe(false);
    expect(manifestPathMatches('src/assets/audio/{ranch,canyon}/bed.m4a', 'src/assets/audio/canyon/bed.m4a')).toBe(true);
    expect(manifestPathMatches('src/assets/audio/{ranch,canyon}/bed.m4a', 'src/assets/audio/observatory/bed.m4a')).toBe(false);
  });
});
