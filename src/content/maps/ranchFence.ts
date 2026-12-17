import type { WorldObjectInput } from '../../world/index.ts';

/**
 * GUG-037 (R11): the ranch boundary fence, built from three pieces. Decoration only: the
 * boundary bands keep their colliders (ranch.ts), so walkability is unchanged.
 *
 * Every piece is registered at its post's ground contact. Spacing keeps each run's rail ends
 * tucked under the next post:
 * - horizontal piece: rails reach 100.8 units right of the post, so posts sit 89.6–100.8 apart;
 * - vertical piece: rails reach 74.6 above the post and the post is 23.4 tall, so 51.2–74.6;
 * - corner: rails reach 69.4 up and 61.9 right of its post.
 * North and west runs sit behind actors; the south run is drawn in front of them.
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
  // South: the south-west corner's rails end in the first post; the last run ends in the
  // south-east corner post, which its mirrored rails overlap.
  steps(WEST + 62, EAST - 96, 11).forEach((x, k) => out.push(piece(`s${k}`, x, SOUTH, H)));
  return out;
}
