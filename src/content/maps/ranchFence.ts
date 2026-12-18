import type { WorldObjectInput } from '../../world/index.ts';

/**
 * GUG-037 (R11) + V2 Ranch Entrance Opening:
 * The ranch boundary fence built from three pieces. Decoration only: the boundary bands keep
 * their colliders (ranch.ts), so walkability is unchanged.
 *
 * In V2, two south-central runs (indices 4 & 5, around x = 522..724) are opened to frame the
 * timber Ranch Entrance Gate, breaking the enclosed-box perimeter feeling.
 */
const H = { assetId: 'art.fence-horizontal', displaySize: { width: 101, height: 24 }, origin: { x: 0.0554, y: 1 } } as const;
const V = { assetId: 'art.fence-vertical', displaySize: { width: 13, height: 75 }, origin: { x: 0.5, y: 1 } } as const;
const POST = { assetId: 'art.fence-post', displaySize: { width: 13, height: 24 }, origin: { x: 0.5, y: 1 } } as const;
const CORNER = { assetId: 'art.fence-corner', displaySize: { width: 68, height: 70 }, origin: { x: 0.0907, y: 1 } } as const;
// Mirrored for the south-east: the post is then 9.07% from the right.
const CORNER_SE = { ...CORNER, origin: { x: 1 - 0.0907, y: 1 }, flipX: true } as const;

const WEST = 56;
const EAST = 1224;
const NORTH = 64;
const SOUTH = 916;

function piece(id: string, x: number, y: number, visual: NonNullable<WorldObjectInput['visuals']>[number]): WorldObjectInput {
  return { id: `ranch-fence-${id}`, position: { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }, visuals: [visual] };
}

function steps(from: number, to: number, count: number): number[] {
  return Array.from({ length: count + 1 }, (_, k) => from + ((to - from) * k) / count);
}

export function ranchFence(): WorldObjectInput[] {
  const out: WorldObjectInput[] = [];
  // North: 12 runs from the north-west post; the last rails end in a lone north-east post.
  steps(WEST, EAST, 12).slice(0, -1).forEach((x, k) => out.push(piece(`n${k}`, x, NORTH, H)));
  out.push(piece('ne', EAST, NORTH, POST));
  // West and east: 12 runs down from the north posts, then a corner at the south.
  steps(NORTH, SOUTH, 13).slice(1, -1).forEach((y, k) => {
    out.push(piece(`w${k}`, WEST, y, V));
    out.push(piece(`e${k}`, EAST, y, V));
  });
  out.push(piece('sw', WEST, SOUTH, CORNER));
  out.push(piece('se', EAST, SOUTH, CORNER_SE));
  // South: open runs 4 and 5 (~522..724) so the timber Ranch Entrance Gate frames the arrival trail.
  const southPosts = steps(WEST + 62, EAST - 96, 11);
  southPosts.forEach((x, k) => {
    if (k === 4 || k === 5) return;
    out.push(piece(`s${k}`, x, SOUTH, H));
  });
  // Cap the west side of the gate opening with a clean end post.
  const gateWestPost = southPosts[4];
  if (gateWestPost !== undefined) out.push(piece('s-gate-w', gateWestPost, SOUTH, POST));
  return out;
}
