import { FIRST_CONTACT_QUEST_ID } from '../domain/index.ts';
import type {
  BadgeDefinition,
  DiscoveryDefinition,
  MissionStepGuide,
  SurveyPostContent,
  TerritoryCard,
} from './schemas.ts';

/** The First Contact quest's ID in the quest registry (GUG-008). */
export const MISSION_ID = FIRST_CONTACT_QUEST_ID;
export const MISSION_TITLE = 'First Contact: The Last Broadcast';

export const MISSION_STEPS: readonly MissionStepGuide[] = [
  {
    step: 'arrival',
    beatNumber: 1,
    title: 'Arrival at Standing Wave',
    objective: 'Walk to the Ranch Radio Console on the north porch and inspect the incoming carrier.',
    locationHint: 'Standing Wave Ranch — Radio Porch',
    hints: [
      'Move with WASD or Arrow keys (or click/tap on the ground or touch D-pad).',
      'Walk up to the Ranch Radio Console just north of the courtyard and press E or click Interact.',
    ],
  },
  {
    step: 'tune',
    beatNumber: 2,
    title: 'The Ether',
    objective: 'Tune the ranch receiver to locate and identify the repeating distress signal.',
    locationHint: 'Standing Wave Ranch — Radio Console',
    hints: [
      'Sweep the receiver band (7.1000–7.1250 MHz) with the dial, the step buttons or Direct Entry, and watch Signal Strength climb.',
      'A lock needs at least 85% strength within ±200 Hz of the beacon; the waterfall glows brightest there. Then press Identify Signal.',
      'The beacon is at 7.1130 MHz (7,113,000 Hz). The radio panel’s last hint can also tune the dial there for you.',
    ],
  },
  {
    step: 'prepare',
    beatNumber: 3,
    title: 'Pack for the Badlands',
    objective: 'Collect the Frontier Repair Kit and Spare Fuse from the Ranch Supply Locker.',
    locationHint: 'Standing Wave Ranch — Supply Locker',
    hints: [
      'The Supply Locker sits just east of the Radio Porch.',
      'Open the locker and collect both the Frontier Repair Kit and the 30A Spare Fuse.',
    ],
  },
  {
    step: 'depart',
    beatNumber: 4,
    title: 'Departure via Wayfarer',
    objective: 'Board the Wayfarer at the landing pad (or open Map [M]) and travel to Redshift Badlands.',
    locationHint: 'Standing Wave Ranch — Wayfarer Pad',
    hints: [
      'Walk east to the Wayfarer Landing Pad or press M to open the Wayfarer Navigation panel.',
      'Select Redshift Badlands and confirm Launch.',
    ],
  },
  {
    step: 'survey',
    beatNumber: 5,
    title: 'Badlands Signal Survey',
    objective: 'Sample the distress carrier’s bearing at all three marked canyon survey posts.',
    locationHint: 'Redshift Badlands — North Spire, Ironwood Ridge, Dry Wash Basin',
    hints: [
      'Follow the red canyon trails to the three amber beacon posts: North Spire, Ironwood Ridge, and Dry Wash Basin.',
      'Interact with each post to record its bearing. You can track progress in the Survey Map or Journal [J].',
    ],
  },
  {
    step: 'companion',
    beatNumber: 6,
    title: 'Scout’s Lead',
    objective: 'Investigate the buried conduit cable in the northeast canyon with your dog.',
    locationHint: 'Redshift Badlands — Northeast Buried Conduit',
    hints: [
      'Head toward the northeast sandstone wall where the converged bearing points.',
      'Interact with the Buried Conduit Mound to ask your dog to sniff out where the line goes.',
    ],
  },
  {
    step: 'power',
    beatNumber: 7,
    title: 'Restore Observatory Power',
    objective: 'Enter Redshift Observatory, salvage a replacement cable, and repair the power junction.',
    locationHint: 'Redshift Observatory — Storage Bay & Power Junction',
    hints: [
      'Travel to Redshift Observatory through the northeast trailhead gate or the Wayfarer Map [M].',
      'Search the Salvage Crate on the west alcove to pick up the Shielded Feeder Cable.',
      'Open the Power Junction, replace both the blown fuse and severed cable, then close the main breaker switch.',
    ],
  },
  {
    step: 'relay',
    beatNumber: 8,
    title: 'Diagnose the Relay',
    objective: 'Inspect Channels A, B, and C at the Observatory Relay Rack and route through the healthy channel.',
    locationHint: 'Redshift Observatory — East Relay Rack',
    hints: [
      'Walk to the Relay Rack on the east wall of the observatory.',
      'Inspect all three channels before routing: one is an open circuit and one is noisy.',
      'Channel B is the healthy one. Select it and confirm.',
    ],
  },
  {
    step: 'decode',
    beatNumber: 9,
    title: 'Decode the Last Broadcast',
    objective: 'Arrange the three recovered recording fragments in chronological order at the main console.',
    locationHint: 'Redshift Observatory — Telemetry Console',
    hints: [
      'Interact with the central Telemetry Console beneath the dome.',
      'Each fragment shows a timestamp. Use Up/Down to put the earliest first, then confirm.',
      'The order is FRAG-01, FRAG-02, FRAG-03 (1 → 2 → 3).',
    ],
  },
  {
    step: 'decide',
    beatNumber: 10,
    title: 'Keep the Signal or Hold the Line',
    objective: 'Decide whether to reconnect Redshift Observatory to the Meridian network or isolate the station.',
    locationHint: 'Redshift Observatory — Telemetry Console',
    hints: [
      'Open the Telemetry Console to review both options.',
      'Both Reconnect and Isolate are valid choices with full rewards and their own frontier outcomes.',
    ],
  },
  {
    step: 'return',
    beatNumber: 11,
    title: 'Homeward Bound',
    objective: 'Return to Standing Wave Ranch and install the Wideband Receiver Upgrade at your workshop.',
    locationHint: 'Standing Wave Ranch — Frontier Workshop',
    hints: [
      'Open the Wayfarer Map [M] (or use the south airlock) to fly back to Standing Wave Ranch.',
      'Walk to the Frontier Workshop southwest of the courtyard and install the receiver upgrade.',
    ],
  },
  {
    step: 'complete',
    beatNumber: null,
    title: 'Frontier Signal Alive',
    objective: 'Mission complete! Explore freely, customize your antenna pennant, or review your journal.',
    locationHint: 'Standing Wave Ranch & Redshift Frontier',
    hints: [
      'You can revisit Redshift Badlands and Redshift Observatory anytime via the Wayfarer Map.',
      'Try switching your ranch antenna pennant color (Rust, Sage, or Gold) at the Workshop.',
    ],
  },
] as const;

export const MISSION_STEP_MAP: Record<string, MissionStepGuide> = Object.fromEntries(
  MISSION_STEPS.map((s) => [s.step, s]),
);

/** GUG-016: the number of story beats, counted from the steps (11; completion is not a beat). */
export const STORY_BEAT_COUNT = MISSION_STEPS.filter((s) => s.beatNumber !== null).length;

/** The HUD's progress label: "Beat 5/11", or "Complete" once the mission is done. */
export function beatProgressLabel(guide: MissionStepGuide | undefined): string {
  if (guide && guide.beatNumber === null) return 'Complete';
  return `Beat ${guide?.beatNumber ?? 1}/${STORY_BEAT_COUNT}`;
}

export const BADGES: readonly BadgeDefinition[] = [
  {
    id: 'signal-wrangler',
    name: 'Signal Wrangler',
    profession: 'Signal Wrangler — First Contact Patch',
    description:
      'Awarded for locking onto a 43-year-old distress carrier and triangulating its canyon bearing across all three Redshift survey posts.',
    criteria: 'Complete the Redshift Badlands three-post signal survey.',
    iconPath: './assets/badge-signal-wrangler.svg',
  },
  {
    id: 'frontier-engineer',
    name: 'Frontier Engineer',
    profession: 'Frontier Engineer — First Contact Patch',
    description:
      'Awarded for restoring dead observatory bus power without wasting parts and routing legacy telemetry across a clean relay channel.',
    criteria: 'Restore power and solve the relay channel diagnosis at Redshift Observatory.',
    iconPath: './assets/badge-frontier-engineer.svg',
  },
] as const;

export const BADGE_BY_ID: Record<string, BadgeDefinition> = Object.fromEntries(
  BADGES.map((b) => [b.id, b]),
);

export const DISCOVERIES: readonly DiscoveryDefinition[] = [
  {
    id: 'ranch-radio-log',
    title: 'Ghost Carrier on the Ranch Deck',
    location: 'ranch',
    summary: 'Standing Wave’s old receiver caught an unscheduled pulse in the 7.1 MHz band.',
    detail:
      'The Meridian Line has been shedding relays for years, yet something in the outer rust canyons just keyed up a distress cadence after four decades of silence.',
  },
  {
    id: 'signal-7113',
    title: '7.1130 MHz Distress Beacon',
    location: 'ranch',
    summary: 'Identified a repeating three-pulse callsign from decommissioned Redshift Observatory.',
    detail:
      'Archived Meridian charts list Redshift Observatory as decommissioned forty-three years ago. Nobody sent a crew to pull the plug—or something else kept the line warm.',
  },
  {
    id: 'observatory-bearing',
    title: 'Converged Canyon Bearing',
    location: 'canyon',
    summary: 'Three survey posts triangulate to the high sandstone shelf northeast of the canyon.',
    detail:
      'North Spire, Ironwood Ridge, and Dry Wash Basin all point into a steep box canyon where dust storms erased the access road decades ago.',
  },
  {
    id: 'buried-conduit',
    title: 'Scout’s Buried Conduit',
    location: 'canyon',
    summary: 'Your spaniel tracked a faint 60 Hz hum along a buried copper conduit into a hidden pass.',
    detail:
      'Beneath two inches of red silt lies an armored Meridian power conduit running straight into a narrow rock slot leading up to Redshift Observatory.',
  },
  {
    id: 'observatory-powered',
    title: 'Redshift Bus Energized',
    location: 'observatory',
    summary: 'Replaced the blown 30A fuse and severed feeder cable; observatory consoles lit up.',
    detail:
      'Forty-three years of canyon dust didn’t ruin the brass switchgear. As soon as the breaker closed, warm amber tube lamps bloomed across the dome floor.',
  },
  {
    id: 'relay-channel-b',
    title: 'Clean Signal on Channel B',
    location: 'observatory',
    summary: 'Bypassed open-circuit Channel A and noisy Channel C to recover the archival tape.',
    detail:
      'Channel B’s silver-plated contacts held true through decades of cold nights, feeding an intact three-fragment magnetic tape reel into the console buffer.',
  },
  {
    id: 'beyond-the-line',
    title: 'Something Beyond the Line',
    location: 'observatory',
    summary: 'Decoded the final observatory log: the distress call was an echo—something beyond Meridian answered.',
    detail:
      '“Meridian control, this is Redshift Observatory. The signal is not coming from our transmitter. Something beyond the line is answering.” The silence of the frontier may never have been empty.',
  },
  {
    id: 'ending-reconnect',
    title: 'Branch: Meridian Line Reconnected',
    location: 'observatory',
    summary: 'You linked Redshift back onto the relay backbone. Three frontier settlements lit up—along with a new unknown carrier.',
    detail:
      'Outpost indicators at Copper Meridian, Dry Creek, and Solitude blinked green for the first time in a decade. Beneath their chatter rides a calm, unfamiliar harmonic from the Silent Expanse.',
  },
  {
    id: 'ending-isolate',
    title: 'Branch: Station Isolated & Archived',
    location: 'observatory',
    summary: 'You kept Redshift off the public grid, preserving the local recording and marking a quiet research beacon.',
    detail:
      'The observatory sleeps safely behind local breakers, keeping the frontier undisturbed while your preserved tape reel and private research marker invite careful study on your own terms.',
  },
  {
    id: 'standing-wave-upgraded',
    title: 'Standing Wave Wideband Upgrade',
    location: 'ranch',
    summary: 'Installed the Wideband Meridian Pre-Amp on the ranch mast, opening distant horizon bands.',
    detail:
      'Your ranch antenna now sweeps clear across the outer territories. Whatever kind of network replaces the Meridian Line, Standing Wave Ranch is ready to listen.',
  },
] as const;

export const DISCOVERY_BY_ID: Record<string, DiscoveryDefinition> = Object.fromEntries(
  DISCOVERIES.map((d) => [d.id, d]),
);

export const SURVEY_POSTS: readonly SurveyPostContent[] = [
  {
    id: 'survey-post-north',
    name: 'North Spire Post',
    sectorLabel: 'Sector N-04',
    bearing: '112° ESE',
    signalNote: 'Clean line-of-sight pulse reflecting off the upper sandstone arch.',
    clue: 'Strongest envelope points east-southeast toward the high canyon shelf.',
    mapCoord: { xPct: 30, yPct: 24 },
  },
  {
    id: 'survey-post-ridge',
    name: 'Ironwood Ridge Post',
    sectorLabel: 'Sector C-11',
    bearing: '048° NE',
    signalNote: 'Moderate dust attenuation with crisp 3-pulse carrier lock.',
    clue: 'Signal climbs sharply northeast over the red rock mesa.',
    mapCoord: { xPct: 54, yPct: 50 },
  },
  {
    id: 'survey-post-basin',
    name: 'Dry Wash Basin Post',
    sectorLabel: 'Sector S-07',
    bearing: '024° NNE',
    signalNote: 'Echoes bounce off the south wall, confirming elevation to the north-northeast.',
    clue: 'All lines intersect above the northeast rockfall—look for ground-level wiring.',
    mapCoord: { xPct: 42, yPct: 78 },
  },
] as const;

export const SURVEY_POST_BY_ID: Record<string, SurveyPostContent> = Object.fromEntries(
  SURVEY_POSTS.map((p) => [p.id, p]),
);

export const TERRITORIES: readonly TerritoryCard[] = [
  {
    id: 'standing-wave',
    name: 'Standing Wave Ranch',
    subtitle: 'Homestead · Desert Communications',
    playableLocation: 'ranch',
    description:
      'Your sun-baked desert homestead, radio porch, workshop, greenhouse, and the Wayfarer landing pad.',
    lockedReason: 'Home base — always open.',
    coordinatesLabel: 'SW-01 · 14.2°N',
    mapPosition: { xPct: 20, yPct: 62 },
  },
  {
    id: 'redshift-badlands',
    name: 'Redshift Badlands',
    subtitle: 'Playable Expedition · Rust Canyons',
    playableLocation: 'canyon',
    description:
      'Wind-carved ironstone canyons, weathered Meridian survey posts, and dust-drifted ridges hiding an old observatory.',
    lockedReason: 'Identify the distress signal and collect your Repair Kit + Spare Fuse at the ranch first.',
    coordinatesLabel: 'RB-09 · 31.8°N',
    mapPosition: { xPct: 44, yPct: 46 },
  },
  {
    id: 'redshift-observatory',
    name: 'Redshift Observatory',
    subtitle: 'Playable Expedition · Decommissioned Station',
    playableLocation: 'observatory',
    description:
      'A 43-year-old Meridian listening dome perched above the badlands, still humming on a forgotten carrier.',
    lockedReason: 'Complete the three-post canyon survey and investigate the buried cable with your companion.',
    coordinatesLabel: 'RB-09A · Ridge Crest',
    mapPosition: { xPct: 58, yPct: 31 },
  },
  {
    id: 'copper-meridian',
    name: 'Copper Meridian',
    subtitle: 'Future Territory · Orbital Markets',
    playableLocation: null,
    description:
      'Industrial relay yards, brass foundry settlements, and courier docks along the mid-rim trade spine.',
    lockedReason: 'Chart teaser — reserved for a future chapter beyond First Contact.',
    coordinatesLabel: 'CM-22 · Mid-Rim',
    mapPosition: { xPct: 72, yPct: 68 },
  },
  {
    id: 'verdant-reach',
    name: 'Verdant Reach',
    subtitle: 'Future Territory · Alien Botany',
    playableLocation: null,
    description:
      'Bioluminescent spore valleys and tangled canopy relays where frontier botanists trade seeds by shortwave.',
    lockedReason: 'Chart teaser — navigation beacons beyond First Contact are still dark.',
    coordinatesLabel: 'VR-15 · Outer Arc',
    mapPosition: { xPct: 33, yPct: 20 },
  },
  {
    id: 'the-drift',
    name: 'The Drift',
    subtitle: 'Future Territory · Nomadic Asteroids',
    playableLocation: null,
    description:
      'Slow-tumbling nickel rocks and tethered tramp freighters drifting through zero-g salvage lanes.',
    lockedReason: 'Chart teaser — requires long-range drift charts in a future release.',
    coordinatesLabel: 'DR-40 · Belt Rim',
    mapPosition: { xPct: 80, yPct: 38 },
  },
  {
    id: 'silent-expanse',
    name: 'The Silent Expanse',
    subtitle: 'Narrative Teaser · Beyond the Meridian',
    playableLocation: null,
    description:
      'Unmapped deep space beyond the farthest decommissioned relay—where something just answered back.',
    lockedReason: 'Uncharted — no Meridian beacons exist beyond the line.',
    coordinatesLabel: 'SE-?? · Beyond Line',
    mapPosition: { xPct: 87, yPct: 16 },
  },
] as const;
