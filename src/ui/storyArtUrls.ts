/** GUG-054: story panel art, by panel id. A panel without a file shows as text only. */
const files = import.meta.glob<string>('../assets/art/story/*.webp', { eager: true, query: '?url', import: 'default' });

export const STORY_ART_URLS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.replace(/^.*\//, '').replace(/\.webp$/, ''), url]),
);

export function storyArtUrl(id: string): string | undefined {
  return STORY_ART_URLS[id];
}
