/** GUG-068: "Designed (100%)", "Closer (115%)", "Wider (90%)". */
export function zoomLabel(z: number): string {
  const pct = `${Math.round(z * 100)}%`;
  return z === 1 ? `Designed (${pct})` : z > 1 ? `Closer (${pct})` : `Wider (${pct})`;
}
