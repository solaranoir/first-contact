import type { Decision, GameState, MissionStep } from '../domain/index.ts';
import { missionStep, stepIndex } from '../domain/index.ts';

/**
 * GUG-092: recurring radio correspondents and their letters.
 *
 * STATUS: PROPOSED. Mara Venn, Inez Vale and Kit Rook are Lore Bible "approved candidates": their
 * names and broad roles are approved, but implementation and anything biographical are not. Every
 * letter here is a proposed story record (docs/narrative/canon-register.json, `correspondence`)
 * until the owner approves it. The letters keep to the approved roles, invent no biography or
 * appearance, confirm no mystery (M-01–M-06), make no branch claim before the decision, and give
 * both endings letters of equal weight.
 *
 * Letters arrive as text packets on the ranch receiver, so their transcript is the letter itself.
 * Each correspondent has a short call tone on arrival, with a text notice as its equivalent.
 */

export type CorrespondentId = 'mara-venn' | 'inez-vale' | 'kit-rook';

export interface Correspondent {
  id: CorrespondentId;
  name: string;
  /** The approved broad role (Lore Bible, "Characters and institutions"). */
  role: string;
  territory: string;
  /** How the call tone sounds, for the transcript and the style guide. */
  callTone: string;
}

export const CORRESPONDENTS: Readonly<Record<CorrespondentId, Correspondent>> = {
  'mara-venn': {
    id: 'mara-venn',
    name: 'Mara Venn',
    role: 'Relay technician',
    territory: 'Copper Meridian',
    callTone: 'two low brass-like notes, rising',
  },
  'inez-vale': {
    id: 'inez-vale',
    name: 'Inez Vale',
    role: 'Seed archivist',
    territory: 'Verdant Reach',
    callTone: 'a soft falling fifth',
  },
  'kit-rook': {
    id: 'kit-rook',
    name: 'Kit Rook',
    role: 'Courier',
    territory: 'The Drift',
    callTone: 'a quick upward skip, like a bell on a mail bag',
  },
};

/** The saved facts a letter can wait for. */
export type LetterFlag = 'radioIdentified' | 'cableFound' | 'relaySolved' | 'upgradeInstalled';

export type SpoilerTier = 'none' | 'mid-mission' | 'post-decision' | 'post-mission';

export interface Letter {
  /** Stable id: never rename without an approved migration. */
  id: string;
  from: CorrespondentId;
  subject: string;
  /** Arrives once First Contact has reached this step. */
  after: MissionStep;
  /** And only once this saved fact is true (Content Authoring: gate on state, not mission order). */
  requires: LetterFlag;
  /** Only on this branch; omitted when the letter is the same for both. */
  branch?: Decision;
  spoiler: SpoilerTier;
  /** Paragraphs; `{player}` and `{dog}` become the profile's names. */
  body: readonly string[];
}

export const LETTERS: readonly Letter[] = [
  {
    id: 'kit-first-packet',
    from: 'kit-rook',
    subject: 'Courier packet',
    after: 'prepare',
    requires: 'radioIdentified',
    spoiler: 'none',
    body: [
      'Your receiver answered my ping. First time this set has talked back in a long while.',
      'I carry mail on my own routes, no relay schedule, so I’ll drop packets through your radio when I pass the Standing Wave lanes. Bag’s light this trip: a seed catalogue, two repair notes and a recipe nobody asked for.',
    ],
  },
  {
    id: 'inez-greenhouse-care',
    from: 'inez-vale',
    subject: 'Seed archive notice',
    after: 'depart',
    requires: 'radioIdentified',
    spoiler: 'none',
    body: [
      'Kit tells me the ranch greenhouse is growing again. Good. I keep a seed library on the Verdant side, and I worry about every tray I can’t see.',
      'If you’re heading into the Badlands, brush the red dust off your boots, and off {dog}, before you go back among the seedlings. I don’t know what canyon dust does to young plants, and I’d rather we never find out.',
    ],
  },
  {
    id: 'mara-relay-notes',
    from: 'mara-venn',
    subject: 'For the shared manual',
    after: 'decode',
    requires: 'relaySolved',
    spoiler: 'mid-mission',
    body: [
      'Kit passed along that a Redshift relay rack is ticking again. One channel open, one noisy, one healthy: that’s the old pattern, and most people pick the loud one.',
      'If you write down what you did, I’ll copy it into the yard’s repair manual so the next technician doesn’t start from nothing. Credit to {player}, unless you’d rather not.',
    ],
  },
  {
    id: 'mara-after-reconnect',
    from: 'mara-venn',
    subject: 'An indicator came back',
    after: 'return',
    requires: 'relaySolved',
    branch: 'reconnect',
    spoiler: 'post-decision',
    body: [
      'The yard board lit an indicator this morning that has been dark for ten years. Somebody linked Redshift to the backbone, and I’d bet my good pliers it was you.',
      'Busy days ahead: every relay that wakes up needs checking before anyone leans on it. Send me what you learn and I’ll send you ours.',
    ],
  },
  {
    id: 'mara-after-isolate',
    from: 'mara-venn',
    subject: 'A careful call',
    after: 'return',
    requires: 'relaySolved',
    branch: 'isolate',
    spoiler: 'post-decision',
    body: [
      'Kit says Redshift stays off the public grid for now. That’s a fair call: a station nobody has listened to properly in 43 years deserves a careful ear first.',
      'When you want a second pair of hands on the relay notes, I’ll keep them in the yard’s private binder until you say otherwise.',
    ],
  },
  {
    id: 'kit-pre-amp',
    from: 'kit-rook',
    subject: 'Courier packet',
    after: 'complete',
    requires: 'upgradeInstalled',
    spoiler: 'post-mission',
    body: [
      'Saw the new pre-amp on your mast from the landing lights. Means your set hears further than my routes go.',
      'Fair trade, then: you listen, I carry. If anything comes in for the Drift, hold it for me.',
    ],
  },
  {
    id: 'inez-beans',
    from: 'inez-vale',
    subject: 'Seed archive notice',
    after: 'complete',
    requires: 'upgradeInstalled',
    spoiler: 'post-mission',
    body: [
      'A packet of drought-hardy beans is on its way with Kit, for the ranch greenhouse. Plant them away from anything that came back from the canyon, label the tray, and tell me what grows.',
      'That’s all an archive is, really: people writing down what happened.',
    ],
  },
];

export const LETTER_BY_ID: ReadonlyMap<string, Letter> = new Map(LETTERS.map((l) => [l.id, l]));

/** Letters that have arrived, in arrival order: a letter waits for its step and its branch. */
export type LetterState = Pick<GameState, 'quests' | 'decision' | LetterFlag>;

export function receivedLetters(state: LetterState): Letter[] {
  const reached = stepIndex(missionStep(state));
  return LETTERS.filter(
    (l) =>
      reached >= stepIndex(l.after) &&
      state[l.requires] &&
      (l.branch === undefined || (state.decision !== null && l.branch === state.decision)),
  );
}

/** The letter's paragraphs with the profile's names filled in. */
export function letterText(letter: Letter, names: { playerName: string; dogName: string }): string[] {
  return letter.body.map((p) => p.replaceAll('{player}', names.playerName).replaceAll('{dog}', names.dogName));
}
