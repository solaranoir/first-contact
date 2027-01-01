/**
 * GUG-048: the ground variation drawn when no ground texture is available (a texture that fails to
 * load must not bring the v1.0 repeated squares back, on any map). Soft overlapping ellipses of the
 * alternate ground colour, placed by a fixed hash so a map always looks the same. Visual only.
 */
export function groundVariationBlobs(
  width: number,
  height: number,
  tileSize: number,
): { x: number; y: number; rx: number; ry: number; rotation: number; alpha: number }[] {
  const blobs: { x: number; y: number; rx: number; ry: number; rotation: number; alpha: number }[] = [];
  const cols = Math.ceil(width / tileSize);
  const rows = Math.ceil(height / tileSize);
  // A small deterministic hash in [0, 1): no Math.random, so the result never changes between loads.
  const unit = (n: number) => {
    const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const seed = row * 131 + col * 17;
      if (unit(seed) > 0.55) continue;
      blobs.push({
        x: (col + 0.2 + unit(seed + 1) * 0.6) * tileSize,
        y: (row + 0.2 + unit(seed + 2) * 0.6) * tileSize,
        rx: tileSize * (0.34 + unit(seed + 3) * 0.26),
        ry: tileSize * (0.12 + unit(seed + 4) * 0.16),
        rotation: (unit(seed + 5) - 0.5) * 1.2,
        alpha: 0.12 + unit(seed + 6) * 0.12,
      });
    }
  }
  return blobs;
}
