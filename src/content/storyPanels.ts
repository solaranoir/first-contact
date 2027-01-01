import type { Decision, GameState, MissionStep } from '../domain/index.ts';
import { missionStep, stepIndex } from '../domain/index.ts';
import type { AssetProvenance } from './assets/assetRegistry.ts';

/**
 * GUG-054: illustrated story panels for the journey's major moments and both endings.
 *
 * STATUS: APPROVED 2026-12-31. The choice of moments and every caption are approved story records
 * (canon-register.json, `storyPanels`) until the owner approves them. Captions keep to established
 * facts, confirm no mystery (M-01–M-06) and give both endings equal weight. Every panel carries
 * its text, so it reads in full without the picture: the caption is shown with it, and `alt`
 * describes the picture itself. Players rename both characters, so the art carries no text and
 * the names come from the profile ({player}, {dog}).
 *
 * Art: `src/assets/art/story/<id>.webp`, 1672 × 941 (shown up to 836 px wide at 2× density).
 */

export type StoryFlag = 'radioIdentified' | 'cableFound' | 'relaySolved' | 'recordingDecoded' | 'upgradeInstalled';

export interface StoryPanel {
  /** Stable id and art file name: never rename without moving the art. */
  id: string;
  title: string;
  /** Reached once First Contact gets to this step... */
  after: MissionStep;
  /** ...and this saved fact is true. */
  requires: StoryFlag | 'none';
  /** Only on this branch (the endings). */
  branch?: Decision;
  /**
   * Where the moment is shown as it happens: its own panel; inside the observatory console, above
   * the decision it leads into (decoding and deciding happen in one sitting); or in the ending panel.
   */
  shownIn: 'own' | 'console' | 'ending';
  spoiler: 'none' | 'mid-mission' | 'post-decision';
  caption: string;
  /** What the picture shows, for screen readers. */
  alt: string;
}

export const STORY_PANELS: readonly StoryPanel[] = [
  {
    id: 'ghost-carrier',
    title: 'A Ghost Carrier',
    after: 'prepare',
    requires: 'radioIdentified',
    shownIn: 'own',
    spoiler: 'none',
    caption:
      'On the porch at Standing Wave, the old receiver catches an unscheduled pulse in the 7.1 MHz band. {player} leans in to listen, and {dog}’s ears lift.',
    alt: '{player}, in a wide-brimmed hat, leans toward a brass radio on a lamplit porch at night, chin in hand. {dog} sits close, ears lifted. Red mesas and a pale moon lie beyond the railing.',
  },
  {
    id: 'into-the-badlands',
    title: 'Into the Redshift Badlands',
    after: 'survey',
    requires: 'none',
    shownIn: 'own',
    spoiler: 'none',
    caption: '{player} and {dog} follow the survey trail into the Redshift Badlands, past relay poles the Meridian Line lost years ago.',
    alt: 'Seen from behind, {player} and {dog} walk a dusty trail between red sandstone cliffs. Leaning, broken relay poles trail cables toward a deep canyon and a natural arch.',
  },
  {
    id: 'observatory-wakes',
    title: 'Power Returns',
    after: 'relay',
    requires: 'none',
    shownIn: 'own',
    spoiler: 'mid-mission',
    caption: 'With the junction repaired, Redshift Observatory wakes: consoles glow amber beneath the moon window, and {dog} looks up at the lights.',
    alt: '{player} throws a switch on a wall junction inside the observatory. Rows of consoles light up amber, a great telescope points at a pale moon in a daylit sky, and {dog} gazes up, tail wagging.',
  },
  {
    id: 'the-recording',
    title: 'The Recording',
    after: 'decide',
    requires: 'recordingDecoded',
    shownIn: 'console',
    spoiler: 'mid-mission',
    caption: '{player} listens to the decoded tape at the telemetry console while {dog} dozes underfoot. There is a choice to make.',
    alt: '{player} sits at a console in headphones, chin in hand, watching a waveform beside turning tape reels. {dog} sleeps on a striped rug under the desk; desert mesas show through the curved window.',
  },
  {
    id: 'ending-reconnect',
    title: 'Three Lamps Answer',
    after: 'complete',
    requires: 'upgradeInstalled',
    branch: 'reconnect',
    shownIn: 'ending',
    spoiler: 'post-decision',
    caption:
      'Back at Standing Wave, {player} fits the Wideband Meridian Pre-Amp to the mast. Three settlement lamps glow green across the horizon, and a calm, unmapped carrier drifts in from the Silent Expanse.',
    alt: 'At dusk, {player} fits a small device to the ranch’s radio mast while {dog} looks up happily. Three green lights shine on distant mesas, and a faint green shimmer drifts across the sky.',
  },
  {
    id: 'ending-isolate',
    title: 'A Quiet Frontier',
    after: 'complete',
    requires: 'upgradeInstalled',
    branch: 'isolate',
    shownIn: 'ending',
    spoiler: 'post-decision',
    caption:
      'Back at Standing Wave, {player} settles in at the home receiver. The observatory on the crest stays dark, the recovered tape is archived safely, and a quiet marker glows on a private chart.',
    alt: 'At dusk, {player} sits at the ranch’s receiver desk, smiling, beside a paper chart with one glowing marker. A tape reel rests on a shelf, {dog} sleeps on a blanket, and the observatory stands dark on a far crest.',
  },
];

export const STORY_PANEL_BY_ID: ReadonlyMap<string, StoryPanel> = new Map(STORY_PANELS.map((p) => [p.id, p]));

/** The art's size, and how wide it is shown (2× density). */
export const STORY_ART_SIZE = { width: 1672, height: 941 } as const;
export const STORY_ART_DISPLAY_WIDTH = STORY_ART_SIZE.width / 2;

export const STORY_ART_PROVENANCE: AssetProvenance = {
  creatorOrTool: 'Owner-generated artwork (GUG-054 story panels), from docs/design-bible/STORY-PANELS-ART-BRIEF.md',
  date: '2026-12-25',
  licenseOrUsageRights: 'Created for this project by the repository owner',
  source: 'Six owner-supplied PNGs (1672 × 941), converted to WebP at quality 0.92; originals kept by the owner',
};

export type StoryState = Pick<GameState, 'quests' | 'decision' | StoryFlag>;

/** Panels the journey has reached, in story order. */
export function reachedStoryPanels(state: StoryState): StoryPanel[] {
  const reached = stepIndex(missionStep(state));
  return STORY_PANELS.filter(
    (p) =>
      reached >= stepIndex(p.after) &&
      (p.requires === 'none' || state[p.requires]) &&
      (p.branch === undefined || (state.decision !== null && p.branch === state.decision)),
  );
}

export function storyText(text: string, names: { playerName: string; dogName: string }): string {
  return text.replaceAll('{player}', names.playerName).replaceAll('{dog}', names.dogName);
}
