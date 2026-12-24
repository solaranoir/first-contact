import type { GameState } from '../domain/index.ts';
import type { CowgirlExpression, ScoutExpression } from './assets/portraits.ts';

/**
 * GUG-063: one line of a dialogue, and how it is shown.
 * - 'speech': the player's own words, in a bubble beside her portrait.
 * - 'action': what the player or Scout does, beside their portrait, without a bubble.
 * - 'narration': plain description (a place, a note, the scene), with no portrait.
 * Each portrait line names its expression (GUG-050).
 */
export type DialogueLine =
  | { kind: 'speech'; who: 'player'; expression: CowgirlExpression; text: string }
  | { kind: 'action'; who: 'player'; expression: CowgirlExpression; text: string }
  | { kind: 'action'; who: 'scout'; expression: ScoutExpression; text: string }
  | { kind: 'narration'; text: string };

const say = (expression: CowgirlExpression, text: string): DialogueLine => ({ kind: 'speech', who: 'player', expression, text });
const playerDoes = (expression: CowgirlExpression, text: string): DialogueLine => ({ kind: 'action', who: 'player', expression, text });
const scoutDoes = (expression: ScoutExpression, text: string): DialogueLine => ({ kind: 'action', who: 'scout', expression, text });
const narrate = (text: string): DialogueLine => ({ kind: 'narration', text });

/** The plain text of a dialogue's lines, in order. */
export const dialogueText = (d: DialoguePayload): string[] => d.lines.map((l) => l.text);

export interface DialoguePayload {
  id: string;
  speaker: string;
  role: string;
  lines: DialogueLine[];
  actionLabel?: string;
  actionKind?:
    | 'start-mission'
    | 'open-radio'
    | 'investigate-cable'
    | 'open-workshop'
    | 'open-console'
    | 'close';
}

export function getRanchRadioIntroDialogue(state: GameState): DialoguePayload {
  return {
    id: 'ranch-radio-arrival',
    speaker: state.playerName,
    role: 'Standing Wave Ranch · Deck Log',
    lines: [
      say('thinking', 'Forty-three years out of service. Apparently nobody told the transmitter.'),
      scoutDoes(
        'alert',
        `${state.dogName} tilts an ear toward the humming speaker cabinet. A steady three-pulse tone is nudging the analog needle across the 7.1 MHz band.`,
      ),
      say(
        'steady',
        'Old Meridian charts say Redshift Observatory closed down before I ever inherited the Wayfarer. Time to sweep the band, lock the carrier, and see who—or what—left the porch light on.',
      ),
    ],
    actionLabel: 'Log Mission & Open Receiver',
    actionKind: 'start-mission',
  };
}

export function getGreenhouseDialogue(state: GameState): DialoguePayload {
  return {
    id: 'ranch-greenhouse',
    speaker: 'Sun-Dome Greenhouse',
    role: 'Homestead Note',
    lines: [
      narrate('Prickly pear cuttings, terracotta pots of sage, and two stubborn cherry-tomato vines thriving under recycled rover glass.'),
      narrate(
        state.upgradeInstalled
          ? `${state.dogName} naps in the warm patch of sunlight near the potting bench. The ranch feels a little bigger now that the wideband receiver is singing.`
          : 'Not much grows out past the Meridian Line without steady water and stubborn patience. Good thing we have plenty of both.',
      ),
    ],
    actionLabel: 'Back to Courtyard',
    actionKind: 'close',
  };
}

export function getAntennaDialogue(state: GameState): DialoguePayload {
  const pennantLabel =
    state.pennant === 'rust'
      ? 'Redshift Rust'
      : state.pennant === 'sage'
        ? 'Desert Sage'
        : 'Solar Gold';

  return {
    id: 'ranch-antenna',
    speaker: 'Standing Wave Mast',
    role: state.upgradeInstalled ? 'Wideband Pre-Amp Online' : 'Legacy Dipole Array',
    lines: [
      narrate(`A ${pennantLabel} cloth pennant snaps gently in the dry canyon breeze atop the steel lattice mast.`),
      narrate(
        state.upgradeInstalled
          ? state.decision === 'reconnect'
            ? 'The upgraded wideband dish hums softly. Three revived frontier settlements chirp across the band—and beneath them, a quiet pulse from beyond the Meridian Line.'
            : 'The upgraded wideband dish listens quietly in passive mode. Your local observatory tape is backed up safely, and the private research marker holds steady.'
          : 'The old dipole pulls in decent shortwave, though the ranch noise floor steals about 10% off weak signals. Still plenty to catch a stubborn ghost beacon.',
      ),
    ],
    actionLabel: 'Step Back',
    actionKind: 'close',
  };
}

export function getBuriedCableDialogue(state: GameState): DialoguePayload {
  if (state.cableFound) {
    return {
      id: 'buried-cable-found',
      speaker: state.dogName,
      role: 'Brittany Spaniel · Trail Finder',
      lines: [
        scoutDoes('happy', `${state.dogName} trots proudly beside the uncovered copper conduit and gives a cheerful little huff.`),
        narrate(
          'The trench leads straight through the northeast sandstone slot up to Redshift Observatory. You can walk through the trailhead gate or take the Wayfarer hop.',
        ),
      ],
      actionLabel: 'Got It',
      actionKind: 'close',
    };
  }

  if (state.surveyPosts.length < 3) {
    return {
      id: 'buried-cable-early',
      speaker: state.playerName,
      role: 'Field Observation',
      lines: [
        say('thinking', 'Just drifted rust-red sand and a half-buried metal flange along the cliff base.'),
        say(
          'steady',
          `Better sample all three survey posts first so ${state.dogName} and I know whether this wire actually belongs to the 7.113 MHz source.`,
        ),
      ],
      actionLabel: 'Keep Surveying',
      actionKind: 'close',
    };
  }

  return {
    id: 'buried-cable-investigate',
    speaker: state.dogName,
    role: 'Brittany Spaniel · Companion Clue',
    lines: [
      scoutDoes(
        'sniffing',
        `${state.dogName} drops nose-first to the red grit, circles twice, and paws briskly at a half-buried braided cable humming with faint residual static.`,
      ),
      playerDoes(
        'surprised',
        'You clear away two inches of scree with your boot. The armored conduit snakes straight into a narrow canyon cleft masked by dust drifts—the lost service path to Redshift Observatory!',
      ),
    ],
    actionLabel: `Follow ${state.dogName}’s Trail`,
    actionKind: 'investigate-cable',
  };
}

export function getStarChartDialogue(state: GameState): DialoguePayload {
  return {
    id: 'observatory-star-chart',
    speaker: 'Meridian Brass Orrery & Chart',
    role: 'Redshift Observatory Archive',
    lines: [
      narrate(
        'A faded screen-printed map of the outer territories hangs under cracked glass: Standing Wave, Redshift Badlands, Copper Meridian, Verdant Reach, The Drift—and past the dotted border, the Silent Expanse.',
      ),
      narrate(
        state.recordingDecoded
          ? 'Someone penciled a fresh circle past the dotted line forty-three years ago and wrote two words in the margin: “It listened.”'
          : 'Every relay pin west of the line has a brass date tag. Redshift’s tag stops cold forty-three years ago.',
      ),
    ],
    actionLabel: 'Step Back',
    actionKind: 'close',
  };
}
