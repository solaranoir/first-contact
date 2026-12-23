/**
 * GUG-061: keyboard movement through the satchel's pockets, a grid read left to right.
 * Arrows move one pocket (Up/Down a whole row), Home/End jump to the first and last.
 * Returns the new index, or null for a key the grid doesn't use. Never wraps.
 */
export function nextPocketIndex(key: string, index: number, count: number, columns: number): number | null {
  if (count === 0) return null;
  const cols = Math.max(1, columns);
  const last = count - 1;
  switch (key) {
    case 'ArrowLeft':
      return Math.max(0, index - 1);
    case 'ArrowRight':
      return Math.min(last, index + 1);
    case 'ArrowUp':
      return index - cols >= 0 ? index - cols : index;
    case 'ArrowDown':
      return index + cols <= last ? index + cols : index;
    case 'Home':
      return 0;
    case 'End':
      return last;
    default:
      return null;
  }
}

/** How many pockets sit in the first row, from their rendered positions. */
export function columnsFromTops(tops: readonly number[]): number {
  if (tops.length === 0) return 1;
  const first = tops[0]!;
  const n = tops.filter((t) => Math.abs(t - first) < 2).length;
  return Math.max(1, n);
}
