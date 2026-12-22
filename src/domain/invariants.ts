import type { GameState, Location, MissionStep } from './schemas.ts';
import { COLLECT_SOURCES, MISSION_STEP_ORDER, SURVEY_POST_IDS, stepIndex } from './worldRules.ts';
import { isPowerRestored } from './puzzles/engineering.ts';
import { isKnownStage } from './quests/engine.ts';
import { FIRST_CONTACT_QUEST_ID } from './quests/firstContact.ts';
import { missionStep } from './quests/missionProgress.ts';
import { QUEST_BY_ID } from './quests/registry.ts';
import type { QuestProgress } from './quests/types.ts';

/**
 * GUG-003: cross-field save invariants. Pure.
 *
 * In First Contact, every quest, puzzle, inventory, badge and discovery field is a consequence
 * of the mission step (plus the ending decision and a few in-step choices such as which survey
 * posts have been sampled). `reconcileState` returns the nearest state that the reducer could
 * have produced:
 *
 * 1. **The mission step is the spine.** It is what the HUD shows, so it is kept wherever possible.
 *    Since GUG-008 the step is First Contact's stage in the quest log. A missing or unknown stage
 *    is rebuilt from the evidence, starting at `arrival`. Quests the game does not define, or
 *    stages a quest does not have, are dropped.
 * 2. **A stalled advance is completed.** When the evidence for the next milestone is present (for
 *    example all three survey posts sampled while the step still says `survey`), the step moves
 *    forward, repeatedly, exactly as the reducer would have done.
 * 3. **A choice is never invented.** A step at `return` or later with no ending decision rolls
 *    back to `decide`, so the player makes the choice again.
 * 4. **Everything else follows the step.** Flags behind the step are filled in; flags ahead of it
 *    are cleared. Inventory, badges and discoveries are rebuilt from the flags. Unknown IDs are
 *    dropped. A location the step cannot reach is replaced with one it can.
 *
 * For any state the reducer can produce, the result equals the input (`issues` is empty).
 */

export interface InvariantIssue {
  /** Dotted path of the corrected field, e.g. `quests.last-broadcast`, `power.switchClosed`, `inventory.spare-fuse`. */
  readonly field: string;
  readonly detail: string;
}

export interface ReconcileResult {
  readonly state: GameState;
  readonly issues: readonly InvariantIssue[];
  /** True when the location changed, so the caller must place the player at that map's spawn. */
  readonly locationChanged: boolean;
}

const RANCH_KIT = 'ranch-locker-kit';
const RANCH_FUSE = 'ranch-locker-fuse';
const CRATE = 'observatory-salvage-crate';

/** Discovery recorded when each milestone is reached (the ending discovery depends on the decision). */
const MILESTONE_DISCOVERIES: readonly (readonly [MissionStep, string])[] = [
  ['tune', 'ranch-radio-log'],
  ['prepare', 'signal-7113'],
  ['companion', 'observatory-bearing'],
  ['power', 'buried-conduit'],
  ['relay', 'observatory-powered'],
  ['decode', 'relay-channel-b'],
  ['decide', 'beyond-the-line'],
];
const UPGRADE_DISCOVERY = 'standing-wave-upgraded';

/** Evidence that the milestone *after* `step` has been completed. */
function nextMilestoneReached(step: MissionStep, s: GameState): boolean {
  switch (step) {
    case 'arrival':
      return s.radioIdentified || s.discoveries.includes('ranch-radio-log');
    case 'tune':
      return s.radioIdentified;
    case 'prepare':
      return s.collectedSources.includes(RANCH_KIT) && s.collectedSources.includes(RANCH_FUSE);
    case 'depart':
      return s.location !== 'ranch';
    case 'survey':
      return SURVEY_POST_IDS.every((id) => s.surveyPosts.includes(id));
    case 'companion':
      return s.cableFound;
    case 'power':
      return isPowerRestored(s.power);
    case 'relay':
      return s.relaySolved;
    case 'decode':
      return s.recordingDecoded;
    case 'decide':
      return s.decision !== null;
    case 'return':
      return s.upgradeInstalled;
    case 'complete':
      return false;
  }
}

/** The step the evidence supports, starting from the saved step (rules 1–3). */
export function reconcileStep(s: GameState): MissionStep {
  let step = missionStep(s);
  if (stepIndex(step) >= stepIndex('return') && s.decision === null) {
    return 'decide';
  }
  while (nextMilestoneReached(step, s)) {
    const next = MISSION_STEP_ORDER[stepIndex(step) + 1];
    if (!next) break;
    step = next;
  }
  return step;
}

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && new Set(a).size === a.length && b.every((x) => a.includes(x));
}

function sameCounts(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if ((a[k] ?? 0) !== (b[k] ?? 0)) return false;
  return true;
}

/** Keeps the original order for items that stay, appends required ones, drops the rest. */
function reconcileList(original: readonly string[], keep: (id: string) => boolean, required: readonly string[]): string[] {
  const out: string[] = [];
  for (const id of original) if (keep(id) && !out.includes(id)) out.push(id);
  for (const id of required) if (!out.includes(id)) out.push(id);
  return out;
}

export function reconcileState(input: GameState): ReconcileResult {
  const issues: InvariantIssue[] = [];
  const FC = `quests.${FIRST_CONTACT_QUEST_ID}`;

  // The quest log holds only quests the game defines, each at a stage it has.
  const quests: Record<string, QuestProgress> = {};
  for (const [id, progress] of Object.entries(input.quests)) {
    const def = QUEST_BY_ID[id];
    if (def && isKnownStage(def, progress.stage)) quests[id] = progress;
    else issues.push({ field: `quests.${id}`, detail: def ? `unknown stage "${progress.stage}" dropped` : 'unknown quest dropped' });
  }
  const savedStep = quests[FIRST_CONTACT_QUEST_ID]?.stage as MissionStep | undefined;
  if (savedStep === undefined && input.quests[FIRST_CONTACT_QUEST_ID] === undefined) {
    issues.push({ field: FC, detail: 'missing; rebuilt from the saved progress' });
  }

  const step = reconcileStep({ ...input, quests });
  const at = (m: MissionStep) => stepIndex(step) >= stepIndex(m);
  const fromStep = savedStep ?? 'arrival';
  if (step !== fromStep) {
    issues.push({
      field: FC,
      detail:
        stepIndex(step) > stepIndex(fromStep)
          ? `advanced from "${fromStep}" to "${step}" because the next milestone was already complete`
          : `rolled back from "${fromStep}" to "${step}" because no ending decision was recorded`,
    });
  }
  quests[FIRST_CONTACT_QUEST_ID] = { stage: step };

  const flag = <K extends keyof GameState>(field: K, expected: GameState[K]): GameState[K] => {
    if (input[field] !== expected) issues.push({ field, detail: `set to ${String(expected)} to match step "${step}"` });
    return expected;
  };

  const radioIdentified = flag('radioIdentified', at('prepare'));
  const cableFound = flag('cableFound', at('power'));
  const relaySolved = flag('relaySolved', at('decode'));
  const recordingDecoded = flag('recordingDecoded', at('decide'));
  const decision = flag('decision', at('return') ? input.decision : null);
  const upgradeInstalled = flag('upgradeInstalled', at('complete'));

  // Power: all off before the junction, all on once restored. At `power` itself the parts are
  // in-step choices, and the switch is open (a closed switch with both parts would have advanced).
  const power = at('relay')
    ? { fuseInstalled: true, cableInstalled: true, switchClosed: true }
    : at('power')
      ? { ...input.power, switchClosed: false }
      : { fuseInstalled: false, cableInstalled: false, switchClosed: false };
  for (const k of ['fuseInstalled', 'cableInstalled', 'switchClosed'] as const) {
    if (input.power[k] !== power[k]) issues.push({ field: `power.${k}`, detail: `set to ${power[k]} to match step "${step}"` });
  }

  // Survey posts: in-step choice during `survey`; none before it, all three after it.
  const surveyPosts = !at('survey')
    ? []
    : reconcileList(input.surveyPosts, (id) => (SURVEY_POST_IDS as readonly string[]).includes(id), at('companion') ? SURVEY_POST_IDS : []);
  if (surveyPosts.length !== input.surveyPosts.length || !surveyPosts.every((p, i) => p === input.surveyPosts[i])) {
    issues.push({ field: 'surveyPosts', detail: `corrected to [${surveyPosts.join(', ')}]` });
  }

  // Collected sources: known IDs only, each allowed from its minimum step, and required by later steps.
  const requiredSources = [
    ...(at('depart') ? [RANCH_KIT, RANCH_FUSE] : []),
    ...(power.cableInstalled ? [CRATE] : []),
  ];
  const collectedSources = reconcileList(
    input.collectedSources,
    (id) => {
      const rule = COLLECT_SOURCES[id];
      return rule !== undefined && at(rule.minStep);
    },
    requiredSources,
  );
  if (!sameSet(collectedSources, input.collectedSources)) {
    issues.push({ field: 'collectedSources', detail: `corrected to [${collectedSources.join(', ')}]` });
  }
  const collected = (id: string) => collectedSources.includes(id);

  // Inventory is fully determined by what was collected, installed and earned.
  const expectedInventory: Record<string, number> = {};
  const put = (item: string, present: boolean) => {
    if (present) expectedInventory[item] = 1;
  };
  put('repair-kit', collected(RANCH_KIT));
  put('spare-fuse', collected(RANCH_FUSE) && !power.fuseInstalled);
  put('replacement-cable', collected(CRATE) && !power.cableInstalled);
  put('recording', relaySolved);
  put('receiver-upgrade', upgradeInstalled);
  let inventory = input.inventory;
  if (!sameCounts(input.inventory, expectedInventory)) {
    const keys = new Set([...Object.keys(input.inventory), ...Object.keys(expectedInventory)]);
    for (const k of keys) {
      const was = input.inventory[k] ?? 0;
      const now = expectedInventory[k] ?? 0;
      if (was !== now) issues.push({ field: `inventory.${k}`, detail: `${was} → ${now}` });
    }
    inventory = expectedInventory;
  }

  // Badges and discoveries are milestone records.
  const expectedBadges = [...(at('companion') ? ['signal-wrangler'] : []), ...(at('decode') ? ['frontier-engineer'] : [])];
  const badges = sameSet(input.badges, expectedBadges) ? input.badges : expectedBadges;
  if (badges !== input.badges) issues.push({ field: 'badges', detail: `corrected to [${badges.join(', ')}]` });

  const expectedDiscoveries = [
    ...MILESTONE_DISCOVERIES.filter(([m]) => at(m)).map(([, id]) => id),
    ...(decision ? [`ending-${decision}`] : []),
    ...(upgradeInstalled ? [UPGRADE_DISCOVERY] : []),
  ];
  const discoveries = sameSet(input.discoveries, expectedDiscoveries) ? input.discoveries : expectedDiscoveries;
  if (discoveries !== input.discoveries) {
    issues.push({ field: 'discoveries', detail: `corrected to [${discoveries.join(', ')}]` });
  }

  // Location: the ranch until departure; the observatory only once its approach is open.
  let location: Location = input.location;
  if (!at('survey')) location = 'ranch';
  else if (location === 'observatory' && !cableFound) location = 'canyon';
  const locationChanged = location !== input.location;
  if (locationChanged) issues.push({ field: 'location', detail: `moved from "${input.location}" to "${location}"` });

  if (issues.length === 0) return { state: input, issues, locationChanged: false };
  return {
    state: {
      ...input,
      quests,
      location,
      radioIdentified,
      cableFound,
      relaySolved,
      recordingDecoded,
      decision,
      upgradeInstalled,
      power,
      surveyPosts,
      collectedSources,
      inventory,
      badges,
      discoveries,
    },
    issues,
    locationChanged,
  };
}

/** Lists the invariant violations in a state without changing it. */
export function checkStateInvariants(state: GameState): readonly InvariantIssue[] {
  return reconcileState(state).issues;
}
