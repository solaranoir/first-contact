import type { Decision, GameState, MissionStep } from '../domain/index.ts';
import { missionStep, stepIndex } from '../domain/index.ts';
import type { OnAirStation } from './stations.ts';
import type { LetterFlag } from './correspondence.ts';

/**
 * GUG-077: fictional broadcasts on the ranch radio's stations (GUG-076).
 *
 * STATUS: PROPOSED. Every broadcast is a proposed story record (canon-register.json,
 * `broadcasts`) until the owner approves it. No voices (AUDIO-STYLE-GUIDE §4): a broadcast is
 * carried as text on the station's teletype line, so its transcript is the text itself. Each keeps
 * to established or approved facts, names no new character or institution, confirms no mystery
 * (M-01–M-06), makes no branch claim before the decision, and gives both endings equal weight.
 *
 * A broadcast is discovered by playing its station at the ranch while it is on air, for a few
 * seconds of game time. Hearing the audio is never required (Lore Bible: narrative gates never
 * depend on audio perception).
 */

export type BroadcastKind = 'announcement' | 'transmission';

export interface Broadcast {
  /** Stable id: never rename without an approved migration. */
  id: string;
  station: OnAirStation;
  kind: BroadcastKind;
  title: string;
  /** On air once First Contact has reached this step... */
  after: MissionStep;
  /** ...and this saved fact is true. */
  requires: LetterFlag | 'none';
  /** Only on this branch; omitted when the same for both. */
  branch?: Decision;
  spoiler: 'none' | 'mid-mission' | 'post-decision';
  /** The teletype text, line by line; `{player}` and `{dog}` become the profile's names. */
  transcript: readonly string[];
}

export const BROADCASTS: readonly Broadcast[] = [
  {
    id: 'sonde-dust-advisory',
    station: 'sonde',
    kind: 'announcement',
    title: 'Dust advisory, Standing Wave lanes',
    after: 'arrival',
    requires: 'none',
    spoiler: 'none',
    transcript: [
      'WEATHER SONDE · AUTOMATIC REPORT',
      'Standing Wave lanes: wind rising after noon, gusts strong. Visibility falling in blowing dust.',
      'Advice: close greenhouse vents, tie down loose sheeting, keep animals in.',
    ],
  },
  {
    id: 'porch-repair-exchange',
    station: 'homestead',
    kind: 'announcement',
    title: 'Repair exchange notice',
    after: 'arrival',
    requires: 'none',
    spoiler: 'none',
    transcript: [
      'PORCH LIGHT · HOMESTEAD NOTICES',
      'Repair exchange this week: bring what’s broken, take what’s mended. Spare fuses wanted; seed trays offered.',
      'Leave a note on the board if you can lend a hand with a pump or a roof.',
    ],
  },
  {
    id: 'porch-courier-route',
    station: 'homestead',
    kind: 'announcement',
    title: 'Courier route posted',
    after: 'prepare',
    requires: 'radioIdentified',
    spoiler: 'none',
    transcript: [
      'PORCH LIGHT · HOMESTEAD NOTICES',
      'Kit Rook’s courier route passes the Standing Wave lanes again. Packets for the Drift can wait at any working radio.',
      'Label them clearly. Kit does not open other people’s mail and would like everyone else to return the favour.',
    ],
  },
  {
    id: 'sonde-badlands-gusts',
    station: 'sonde',
    kind: 'announcement',
    title: 'Gust bulletin, Redshift Badlands',
    after: 'power',
    requires: 'cableFound',
    spoiler: 'mid-mission',
    transcript: [
      'WEATHER SONDE · AUTOMATIC REPORT',
      'Redshift Badlands: canyon gusts funnelling through the northeast cleft. Loose scree on the service path.',
      'Advice: secure cable reels and watch your footing near the cut.',
    ],
  },
  {
    id: 'nightsky-archive-test',
    station: 'nightsky',
    kind: 'transmission',
    title: 'An archived test card',
    after: 'decode',
    requires: 'relaySolved',
    spoiler: 'mid-mission',
    transcript: [
      'LONG NIGHT · TEXT LINE',
      'Between tracks, the text line replays an old test card from the years of the Connected Frontier:',
      '“Weather and correspondence net. Station test. Relays report in order. Thank you for keeping the line.”',
      'No date is given, and no one says who is replaying it.',
    ],
  },
  {
    id: 'nightsky-after-reconnect',
    station: 'nightsky',
    kind: 'transmission',
    title: 'Three indicators answering',
    after: 'return',
    requires: 'relaySolved',
    branch: 'reconnect',
    spoiler: 'post-decision',
    transcript: [
      'LONG NIGHT · TEXT LINE',
      'A new line appears between tracks: indicators answering for Copper Meridian, Dry Creek and Solitude.',
      'Then the usual sign-off, and the music carries on.',
    ],
  },
  {
    id: 'nightsky-after-isolate',
    station: 'nightsky',
    kind: 'transmission',
    title: 'A quiet request',
    after: 'return',
    requires: 'relaySolved',
    branch: 'isolate',
    spoiler: 'post-decision',
    transcript: [
      'LONG NIGHT · TEXT LINE',
      'A new line appears between tracks: keep notes of anything unusual near 7.1 MHz, and share them with people you trust.',
      'Then the usual sign-off, and the music carries on.',
    ],
  },
];

export const BROADCAST_BY_ID: ReadonlyMap<string, Broadcast> = new Map(BROADCASTS.map((b) => [b.id, b]));

/** Game time a station must play at the ranch before its broadcast counts as heard. */
export const LISTEN_MS = 4000;

export type BroadcastState = Pick<GameState, 'quests' | 'decision' | LetterFlag>;

/** Broadcasts on air now, in order. */
export function onAirBroadcasts(state: BroadcastState): Broadcast[] {
  const reached = stepIndex(missionStep(state));
  return BROADCASTS.filter(
    (b) =>
      reached >= stepIndex(b.after) &&
      (b.requires === 'none' || state[b.requires]) &&
      (b.branch === undefined || (state.decision !== null && b.branch === state.decision)),
  );
}

/** The first on-air broadcast for this station that hasn't been heard, if any. */
export function nextUnheard(state: BroadcastState, station: OnAirStation, heard: ReadonlySet<string>): Broadcast | null {
  return onAirBroadcasts(state).find((b) => b.station === station && !heard.has(b.id)) ?? null;
}

export function broadcastText(b: Broadcast, names: { playerName: string; dogName: string }): string[] {
  return b.transcript.map((l) => l.replaceAll('{player}', names.playerName).replaceAll('{dog}', names.dogName));
}
