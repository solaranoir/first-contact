import type { AssetProvenance } from './assets/assetRegistry.ts';
import { DISCOVERIES } from './mission.ts';
import type { GameState } from '../domain/index.ts';

/**
 * GUG-055: illustrated collectibles: embroidered patches, discovery stamps and postcards.
 *
 * Nothing here is saved. A collectible is earned by something the save already records (a badge, a
 * discovery, the decision), so it persists with the save, survives a reload and is repaired with
 * the rest of the state by the invariants. The Journal's Collection tab shows them.
 *
 * Names and captions are written here, never drawn: the art has no text. Everything named is
 * "proposed" until the owner approves it in the pull request; nothing adds to the story.
 */

export type CollectibleKind = 'patch' | 'stamp' | 'postcard';

/** What earns it: a badge, a discovery, or the decision at the end. */
export type EarnedBy =
  | { badge: string }
  | { discovery: string }
  | { decision: 'reconnect' | 'isolate' };

export interface Collectible {
  /** Also the art's file name: `<id>.png`. */
  id: string;
  kind: CollectibleKind;
  name: string;
  /** What the picture shows, for people who cannot see it. Never the name again. */
  alt: string;
  earnedBy: EarnedBy;
  /** Shown while it is still locked: how to earn it, without saying what is there. */
  hint: string;
}

/** Display sizes in CSS pixels; the files are exactly 2× these. */
export const COLLECTIBLE_DISPLAY: Readonly<Record<CollectibleKind, { width: number; height: number }>> = {
  patch: { width: 96, height: 96 },
  stamp: { width: 40, height: 48 },
  postcard: { width: 200, height: 140 },
};
export const COLLECTIBLE_SOURCE_SCALE = 2;
export const POSTCARD_BACK_ID = 'postcard-back';

export const COLLECTIBLE_PROVENANCE: AssetProvenance = {
  creatorOrTool: 'Owner-generated Cosmic Frontier Modernism artwork (GUG-055 collectibles)',
  date: '2027-01-01',
  licenseOrUsageRights: 'Created for this project by the repository owner',
  source:
    'docs/design-bible/reference/collectibles/collectibles-sheet.png, cut and resampled to 2x by scripts/prepare-collectibles.mjs',
};
/** The art is in the game for the owner to judge; the owner approves it in the pull request. */
export const COLLECTIBLE_STATUS = 'in-engine-review' as const;

const patch = (id: string, name: string, alt: string, earnedBy: EarnedBy, hint: string): Collectible => ({
  id: `patch-${id}`, kind: 'patch', name, alt, earnedBy, hint,
});
const postcard = (id: string, name: string, alt: string, earnedBy: EarnedBy, hint: string): Collectible => ({
  id: `postcard-${id}`, kind: 'postcard', name, alt, earnedBy, hint,
});

export const PATCHES: readonly Collectible[] = [
  patch('signal-wrangler', 'Signal Wrangler', 'A round patch: a radio tower with signal rings and a looped gold lasso, on teal.', { badge: 'signal-wrangler' }, 'Earned by the Signal Wrangler badge.'),
  patch('frontier-engineer', 'Frontier Engineer', 'A round patch: a wrench crossed with a coil of cable over a junction box, on rust.', { badge: 'frontier-engineer' }, 'Earned by the Frontier Engineer badge.'),
  patch('standing-wave-homestead', 'Standing Wave Homestead', 'A shield patch: the ranch mast with its dish and pennant above the cabin and its lit porch.', { discovery: 'ranch-radio-log' }, 'Earned at the ranch, by the first signal.'),
  patch('redshift-badlands-expedition', 'Redshift Badlands Expedition', 'An arch-topped patch: a red sandstone arch with a leaning relay pole beside it.', { discovery: 'observatory-bearing' }, 'Earned in the Badlands, by following the survey posts.'),
  patch('redshift-observatory-restored', 'Redshift Observatory Restored', 'An eight-sided patch: a stone observatory dome with one amber light in it, under stars.', { discovery: 'observatory-powered' }, 'Earned at the observatory, by restoring its power.'),
  patch('meridian-reconnected', 'Meridian Reconnected', 'A round patch: three green lamps on posts across a dark horizon, with soft signal arcs above.', { decision: 'reconnect' }, 'Earned by one of the two endings.'),
  patch('a-quiet-frontier', 'A Quiet Frontier', 'A round patch: a single lit marker on a dark horizon, a tape reel below, a dome far behind.', { decision: 'isolate' }, 'Earned by one of the two endings.'),
];

/** One stamp per discovery, in the order the discoveries come. The scene is the stamp's own. */
const STAMP_ALT: Readonly<Record<string, string>> = {
  'ranch-radio-log': 'A stamp: an old wooden radio set with glowing dials, on a desert-blue ground, with a blank red postmark ring.',
  'signal-7113': 'A stamp: a lattice radio tower sending out rings of signal over the desert, with a blank red postmark ring.',
  'observatory-bearing': 'A stamp: red mesas under a pale sky, with a blank red postmark ring.',
  'buried-conduit': 'A stamp: a single paw print pressed in sand, with a blank red postmark ring.',
  'observatory-powered': 'A stamp: a small observatory dome with one amber window, with a blank red postmark ring.',
  'relay-channel-b': 'A stamp: a satellite dish on a stone base, with a blank red postmark ring.',
  'beyond-the-line': 'A stamp: a night sky with the Milky Way above a far mesa, with a blank red postmark ring.',
  'ending-reconnect': 'A stamp: yellow wildflowers in front of a mesa, with a blank red postmark ring.',
  'ending-isolate': 'A stamp: a tall flowering yucca in the desert, with a blank red postmark ring.',
  'standing-wave-upgraded': 'A stamp: a clear crystal cluster on red rock, with a blank red postmark ring.',
};
export const STAMPS: readonly Collectible[] = DISCOVERIES.map((d) => ({
  id: `stamp-${d.id}`,
  kind: 'stamp' as const,
  name: d.title,
  alt: STAMP_ALT[d.id] ?? `A postage stamp for ${d.title}.`,
  earnedBy: { discovery: d.id },
  hint: 'Earned by a discovery.',
}));

export const POSTCARDS: readonly Collectible[] = [
  postcard('standing-wave-dusk', 'Standing Wave at Dusk', 'A postcard: the ranch cabin, mast and the Wayfarer on its pad at dusk, with the porch lamp lit.', { discovery: 'ranch-radio-log' }, 'Earned at the ranch, by the first signal.'),
  postcard('redshift-badlands', 'The Redshift Badlands', 'A postcard: a worn trail running under a red sandstone arch, a relay pole leaning beside it.', { discovery: 'buried-conduit' }, 'Earned in the Badlands, by following the buried line.'),
  postcard('moon-window', 'Through the Moon Window', 'A postcard: the observatory inside, a brass telescope facing the round moon window, amber consoles glowing.', { discovery: 'observatory-powered' }, 'Earned at the observatory, by restoring its power.'),
  postcard('wayfarer-in-flight', 'Wayfarer in Flight', 'A postcard: the small ship seen from below against a huge sky over the mesas.', { discovery: 'observatory-bearing' }, 'Earned by flying out to the Badlands.'),
  postcard('radio-porch-night', 'A Radio Porch at Night', 'A postcard: the receiver on the porch under stars, a lit lantern beside it and a dog asleep on a blanket.', { discovery: 'signal-7113' }, 'Earned at the ranch, by identifying the signal.'),
  postcard('three-lamps', 'Three Lamps', 'A postcard: three green lamps on posts across a dark plain, with faint arcs of signal above.', { decision: 'reconnect' }, 'Earned by one of the two endings.'),
  postcard('a-quiet-frontier', 'A Quiet Frontier', 'A postcard: the ranch cabin at sunset with one lit window and a calm horizon.', { decision: 'isolate' }, 'Earned by one of the two endings.'),
];

export const COLLECTIBLES: readonly Collectible[] = [...PATCHES, ...STAMPS, ...POSTCARDS];
export const COLLECTIBLE_BY_ID: Readonly<Record<string, Collectible>> = Object.fromEntries(COLLECTIBLES.map((c) => [c.id, c]));

/** Whether this state has earned it. */
export function isEarned(c: Collectible, state: Pick<GameState, 'badges' | 'discoveries' | 'decision'>): boolean {
  const by = c.earnedBy;
  if ('badge' in by) return state.badges.includes(by.badge);
  if ('discovery' in by) return state.discoveries.includes(by.discovery);
  return state.decision === by.decision;
}

/** The ids earned so far, in the collection's order. */
export function earnedCollectibles(state: Pick<GameState, 'badges' | 'discoveries' | 'decision'>): string[] {
  return COLLECTIBLES.filter((c) => isEarned(c, state)).map((c) => c.id);
}
