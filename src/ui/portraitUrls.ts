/** GUG-050: portrait ID → bundled file (`<id>.png`, 128 px) and its 256 px `-large` file. */
const files = import.meta.glob<string>('../assets/art/portraits/*.png', { eager: true, query: '?url', import: 'default' });

const byName = (large: boolean): Readonly<Record<string, string>> =>
  Object.fromEntries(
    Object.entries(files)
      .map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.png'.length), url] as const)
      .filter(([name]) => name.endsWith('-large') === large)
      .map(([name, url]) => [large ? name.slice(0, -'-large'.length) : name, url]),
  );

export const PORTRAIT_URLS = byName(false);
export const PORTRAIT_LARGE_URLS = byName(true);
