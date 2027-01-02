import { COWGIRL_ASSET_IDS, type Outfit } from '../../content/assets/characterArt.ts';
import { cowgirlAnimationIds } from '../../content/assets/characterAnimation.ts';
import type { WorldMapDefinition } from '../../world/index.ts';
import { SCOUT_ASSET_IDS } from '../actors/scoutView.ts';
import { SCOUT_ANIMATION_ASSET_IDS } from '../../content/assets/scoutAnimation.ts';

/**
 * GUG-015: which images load when. Pure, so budgets can be checked without Phaser.
 *
 * - **Essential** images are queued by every scene start, whatever the map: the player's and
 *   Scout's sprites in every outfit and direction (an outfit can change at any time).
 * - **Territory** images are the ones the active map draws: its ground and path textures and every
 *   visual and occlusion layer of its objects. They load lazily, when the map is first entered.
 *
 * Textures persist across scene restarts, so each image is fetched and decoded once per session.
 */
export const ESSENTIAL_IMAGE_IDS: readonly string[] = [...COWGIRL_ASSET_IDS, ...SCOUT_ASSET_IDS];

/**
 * GUG-015 budgets, documented in docs/ASSET_BUDGETS.md. Memory is decoded RGBA (width × height × 4),
 * which is what a texture costs once uploaded, whatever the PNG's file size.
 */
export const ASSET_BUDGETS = {
  /** Decoded size of the essential set (all character sprites). */
  essentialBytes: 1 * 2 ** 20,
  /** Decoded size of one territory's own images. */
  territoryImageBytes: 32 * 2 ** 20,
  /** PNG bytes fetched on first entry to one territory. */
  territoryDownloadBytes: 12 * 2 ** 20,
  /** GUG-042: decoded size of one outfit's cowgirl animation strips (only the chosen outfit is loaded). */
  animationBytes: 2 * 2 ** 20,
  /** GUG-043: decoded size of Scout's animation strips (always loaded; he is in every scene). */
  scoutAnimationBytes: 2 * 2 ** 20,
  /** Longest edge of any image: 2048 is safe on every WebGL device the game supports. */
  maxTextureEdge: 2048,
  /** All textures held at once, at any point in a session (images and generated canvases). */
  residentBytes: 64 * 2 ** 20,
} as const;

/** The image asset IDs a map draws (not including the essential set). */
export function territoryImageIds(world: WorldMapDefinition): Set<string> {
  const ids = new Set<string>();
  if (world.terrain.groundTexture) ids.add(world.terrain.groundTexture.assetId);
  if (world.terrain.pathTexture) ids.add(world.terrain.pathTexture.assetId);
  for (const obj of world.objects) {
    for (const v of obj.visuals) ids.add(v.assetId);
    for (const occ of obj.occlusion) if (occ.visual) ids.add(occ.visual.assetId);
  }
  return ids;
}

/**
 * Everything a scene start needs for `world`: the essential set, the territory's images and, when
 * an outfit is given, that outfit's cowgirl animation strips (GUG-042). The strips of the other two
 * outfits are not loaded, and are released if they were.
 */
export function sceneImageIds(world: WorldMapDefinition, outfit?: Outfit): Set<string> {
  return new Set([...ESSENTIAL_IMAGE_IDS, ...(outfit ? cowgirlAnimationIds(outfit) : []), ...SCOUT_ANIMATION_ASSET_IDS, ...territoryImageIds(world)]);
}

/** The cache key prefix of a map's painted terrain canvas (see WorldRenderer). */
export const TERRAIN_FILL_PREFIX = 'terrain-fill:';

/**
 * Textures to release when a scene starts on `mapId`: production images the new scene does not
 * use, and other maps' painted terrain canvases. Essential images, procedural sprites, Phaser's
 * own textures and anything the new map draws are kept. Revisiting a map loads its images again
 * (from the browser's HTTP cache) and repaints its terrain once.
 */
export function texturesToRelease(
  existingKeys: Iterable<string>,
  keep: ReadonlySet<string>,
  mapId: string,
  productionKeys: ReadonlySet<string>,
): string[] {
  const release: string[] = [];
  for (const key of existingKeys) {
    if (keep.has(key)) continue;
    if (productionKeys.has(key)) release.push(key);
    else if (key.startsWith(TERRAIN_FILL_PREFIX) && !key.startsWith(`${TERRAIN_FILL_PREFIX}${mapId}:`)) release.push(key);
  }
  return release;
}

/** Bytes a decoded RGBA texture of this size occupies. */
export function textureBytes(width: number, height: number): number {
  return width * height * 4;
}

/** Phaser's built-in placeholder textures, not counted as game art. */
const BUILT_IN_TEXTURES = new Set(['__DEFAULT', '__MISSING', '__WHITE', '__NORMAL']);

interface TextureSourceLike {
  width: number;
  height: number;
  isCanvas?: boolean;
}

export interface TextureMemoryReport {
  bytes: number;
  textures: number;
  /** Generated canvases (terrain patterns, procedural sprites) as opposed to loaded images. */
  canvasBytes: number;
  /** The largest textures, biggest first, for budget investigations. */
  largest: { key: string; kind: 'image' | 'canvas'; width: number; height: number; bytes: number }[];
}
interface TextureLike {
  key: string;
  source: readonly TextureSourceLike[];
}

/**
 * Decoded texture memory of every texture a game holds: loaded images and generated canvases
 * (terrain patterns, procedural sprites). Built-in placeholders are excluded.
 */
export function measureTextureMemory(textures: Iterable<TextureLike>, largestCount = 8): TextureMemoryReport {
  let bytes = 0;
  let canvasBytes = 0;
  let count = 0;
  const all: TextureMemoryReport['largest'] = [];
  for (const tex of textures) {
    if (BUILT_IN_TEXTURES.has(tex.key)) continue;
    count += 1;
    for (const src of tex.source) {
      const b = textureBytes(src.width, src.height);
      bytes += b;
      if (src.isCanvas) canvasBytes += b;
      all.push({ key: tex.key, kind: src.isCanvas ? 'canvas' : 'image', width: src.width, height: src.height, bytes: b });
    }
  }
  all.sort((a, b) => b.bytes - a.bytes);
  return { bytes, textures: count, canvasBytes, largest: all.slice(0, largestCount) };
}
