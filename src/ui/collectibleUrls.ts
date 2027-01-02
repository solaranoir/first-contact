/** GUG-055: collectible id (the file name without `.png`) → bundled file. */
const files = import.meta.glob<string>('../assets/art/collectibles/*.png', { query: '?url', import: 'default', eager: true });

export const COLLECTIBLE_URLS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(files).map(([file, url]) => [file.split('/').pop()!.replace(/\.png$/, ''), url]),
);
