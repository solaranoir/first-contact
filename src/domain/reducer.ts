import {
  CommandSchema,
  type Appearance,
  type Command,
  type CommandResult,
  type DomainEvent,
  type GameState,
  type Location,
} from './schemas.ts';
import {
  COLLECT_SOURCES,
  LOCATION_GEOMETRY,
  SURVEY_POST_IDS,
  clampPositionToLocation,
  isStepAtLeast,
  isSurveyPostId,
} from './worldRules.ts';
import { applyQuestEvents, newGameQuestLog } from './quests/engine.ts';
import { missionStep } from './quests/missionProgress.ts';
import { QUEST_REGISTRY } from './quests/registry.ts';
import type { QuestDefinition } from './quests/types.ts';
import { evaluateRadioSignal } from './puzzles/radio.ts';
import {
  evaluateRecordingOrder,
  evaluateRelaySelection,
  isPowerRestored,
} from './puzzles/engineering.ts';

export interface NewGameOptions {
  playerName?: string;
  dogName?: string;
  appearance?: Appearance;
}

export function createInitialState(options: NewGameOptions = {}): GameState {
  const playerName = options.playerName?.trim() || 'Juno';
  const dogName = options.dogName?.trim() || 'Scout';
  const appearance: Appearance = options.appearance ?? {
    outfit: 'rust',
    hatBadge: 'star',
  };

  return {
    schemaVersion: 2,
    playerName,
    dogName,
    location: 'ranch',
    position: { ...LOCATION_GEOMETRY.ranch.spawn },
    quests: newGameQuestLog(QUEST_REGISTRY),
    inventory: {},
    collectedSources: [],
    surveyPosts: [],
    radioIdentified: false,
    cableFound: false,
    power: {
      fuseInstalled: false,
      cableInstalled: false,
      switchClosed: false,
    },
    relaySolved: false,
    recordingDecoded: false,
    decision: null,
    upgradeInstalled: false,
    badges: [],
    discoveries: [],
    pennant: 'rust',
    appearance,
  };
}

function addUnique(list: readonly string[], item: string): string[] {
  return list.includes(item) ? [...list] : [...list, item];
}

function getItemCount(inventory: Record<string, number>, itemId: string): number {
  return inventory[itemId] ?? 0;
}

function addItem(inventory: Record<string, number>, itemId: string, qty: number): Record<string, number> {
  return {
    ...inventory,
    [itemId]: getItemCount(inventory, itemId) + qty,
  };
}

function consumeItem(inventory: Record<string, number>, itemId: string, qty: number): Record<string, number> {
  const nextQty = Math.max(0, getItemCount(inventory, itemId) - qty);
  const next = { ...inventory };
  if (nextQty === 0) {
    delete next[itemId];
  } else {
    next[itemId] = nextQty;
  }
  return next;
}

export function canTravelToLocation(
  state: GameState,
  destination: Location,
): { allowed: boolean; reason?: string } {
  if (state.location === destination) {
    return { allowed: false, reason: 'Already at this location.' };
  }

  if (destination === 'canyon') {
    if (!isStepAtLeast(missionStep(state), 'depart')) {
      return {
        allowed: false,
        reason:
          'Complete the radio check and pack the repair kit and spare fuse from the ranch locker before departing.',
      };
    }
    return { allowed: true };
  }

  if (destination === 'observatory') {
    if (!state.cableFound) {
      return {
        allowed: false,
        reason:
          'Observatory approach is obscured by canyon scree. Complete the survey and ask your companion to investigate the buried cable first.',
      };
    }
    return { allowed: true };
  }

  // destination === 'ranch'
  if (!isStepAtLeast(missionStep(state), 'survey')) {
    return {
      allowed: false,
      reason: 'You are already at Standing Wave Ranch.',
    };
  }
  return { allowed: true };
}

/**
 * Applies a command, then lets every quest react to the events it produced (GUG-008).
 * `quests` defaults to the game's registry; tests pass their own to exercise the engine.
 */
export function reduceGameState(
  state: GameState,
  rawCommand: Command,
  quests: readonly QuestDefinition[] = QUEST_REGISTRY,
): CommandResult {
  const parsed = CommandSchema.safeParse(rawCommand);
  if (!parsed.success) {
    return { ok: false, reason: 'Invalid command payload.' };
  }
  const result = reduceCommand(state, parsed.data);
  if (!result.ok || result.events.length === 0) return result;

  const progressed = applyQuestEvents(quests, result.state.quests, result.state, result.events);
  if (progressed.events.length === 0) return result;
  return {
    ok: true,
    state: { ...result.state, quests: progressed.log },
    events: [...result.events, ...progressed.events],
  };
}

/** The command's own effect on the world. Quest progress is not touched here. */
function reduceCommand(state: GameState, command: Command): CommandResult {
  const events: DomainEvent[] = [];

  switch (command.type) {
    case 'START_MISSION': {
      if (missionStep(state) !== 'arrival') {
        return { ok: true, state, events };
      }
      const next: GameState = {
        ...state,
        discoveries: addUnique(state.discoveries, 'ranch-radio-log'),
      };
      events.push({ type: 'MISSION_STARTED' });
      return { ok: true, state: next, events };
    }

    case 'IDENTIFY_SIGNAL': {
      if (state.location !== 'ranch') {
        return { ok: false, reason: 'Use the ranch radio console at Standing Wave Ranch to tune the beacon.' };
      }
      if (!isStepAtLeast(missionStep(state), 'tune')) {
        return { ok: false, reason: 'Read the radio console briefing before tuning the receiver.' };
      }
      if (state.radioIdentified) {
        return { ok: true, state, events };
      }
      const evaluation = evaluateRadioSignal(command.frequencyHz);
      if (!evaluation.inBand) {
        return { ok: false, reason: 'Frequency is outside the 7.1000–7.1250 MHz tutorial band.' };
      }
      if (!evaluation.eligible) {
        return {
          ok: false,
          reason: `Signal strength (${evaluation.strength}%) is not locked within tolerance. Tune closer to the repeating distress pattern.`,
        };
      }
      const next: GameState = {
        ...state,
        radioIdentified: true,
        discoveries: addUnique(state.discoveries, 'signal-7113'),
      };
      events.push({ type: 'SIGNAL_IDENTIFIED', frequencyHz: evaluation.frequencyHz });
      return { ok: true, state: next, events };
    }

    case 'COLLECT': {
      const source = COLLECT_SOURCES[command.sourceId];
      if (!source) {
        return { ok: false, reason: `Unknown supply source: ${command.sourceId}` };
      }
      if (state.location !== source.location) {
        return { ok: false, reason: 'You must be at the source location to collect this item.' };
      }
      if (!isStepAtLeast(missionStep(state), source.minStep)) {
        return { ok: false, reason: 'You do not need to salvage this source yet.' };
      }
      if (state.collectedSources.includes(source.id)) {
        return { ok: true, state, events };
      }

      const nextInventory = addItem(state.inventory, source.itemId, source.quantity);
      const nextSources = addUnique(state.collectedSources, source.id);
      const next: GameState = {
        ...state,
        inventory: nextInventory,
        collectedSources: nextSources,
      };
      events.push({
        type: 'ITEM_COLLECTED',
        sourceId: source.id,
        itemId: source.itemId,
        quantity: source.quantity,
      });
      return { ok: true, state: next, events };
    }

    case 'TRAVEL': {
      const check = canTravelToLocation(state, command.destination);
      if (!check.allowed) {
        return { ok: false, reason: check.reason ?? 'Destination unavailable.' };
      }
      const from = state.location;
      const spawn = LOCATION_GEOMETRY[command.destination].spawn;
      const next: GameState = {
        ...state,
        location: command.destination,
        position: { ...spawn },
      };
      events.push({ type: 'TRAVELED', from, to: command.destination });
      return { ok: true, state: next, events };
    }

    case 'SAMPLE_POST': {
      if (state.location !== 'canyon') {
        return { ok: false, reason: 'Survey posts are located in Redshift Badlands.' };
      }
      if (!isStepAtLeast(missionStep(state), 'survey')) {
        return { ok: false, reason: 'Depart for Redshift Badlands before conducting the survey.' };
      }
      if (!isSurveyPostId(command.postId)) {
        return { ok: false, reason: `Unknown survey post: ${command.postId}` };
      }
      if (state.surveyPosts.includes(command.postId)) {
        return { ok: true, state, events };
      }

      const nextPosts = [...state.surveyPosts, command.postId];
      const allSampled = SURVEY_POST_IDS.every((id) => nextPosts.includes(id));

      let nextDiscoveries = state.discoveries;
      let nextBadges = state.badges;

      events.push({
        type: 'POST_SAMPLED',
        postId: command.postId,
        totalSampled: nextPosts.length,
      });

      if (allSampled) {
        nextDiscoveries = addUnique(nextDiscoveries, 'observatory-bearing');
        if (!nextBadges.includes('signal-wrangler')) {
          nextBadges = addUnique(nextBadges, 'signal-wrangler');
          events.push({ type: 'BADGE_AWARDED', badgeId: 'signal-wrangler' });
        }
        events.push({ type: 'SOURCE_LOCATED' });
      }

      const next: GameState = {
        ...state,
        surveyPosts: nextPosts,
        discoveries: nextDiscoveries,
        badges: nextBadges,
      };
      return { ok: true, state: next, events };
    }

    case 'INVESTIGATE_CABLE': {
      if (state.location !== 'canyon') {
        return { ok: false, reason: 'The buried conduit is in Redshift Badlands.' };
      }
      if (!isStepAtLeast(missionStep(state), 'companion')) {
        return {
          ok: false,
          reason: 'Sample all three canyon survey posts so you know which direction to search first.',
        };
      }
      if (state.cableFound) {
        return { ok: true, state, events };
      }
      const next: GameState = {
        ...state,
        cableFound: true,
        discoveries: addUnique(state.discoveries, 'buried-conduit'),
      };
      events.push({ type: 'CABLE_DISCOVERED' });
      return { ok: true, state: next, events };
    }

    case 'INSTALL_FUSE': {
      if (state.location !== 'observatory') {
        return { ok: false, reason: 'The power junction is inside Redshift Observatory.' };
      }
      if (!isStepAtLeast(missionStep(state), 'power')) {
        return { ok: false, reason: 'Reach the observatory power junction first.' };
      }
      if (state.power.fuseInstalled) {
        return { ok: true, state, events };
      }
      if (getItemCount(state.inventory, 'repair-kit') < 1) {
        return { ok: false, reason: 'You need your Frontier Repair Kit to safely pull and seat the fuse.' };
      }
      if (getItemCount(state.inventory, 'spare-fuse') < 1) {
        return { ok: false, reason: 'No Spare Fuse in inventory. Collect one from the ranch locker.' };
      }

      const nextPower = { ...state.power, fuseInstalled: true };
      const next: GameState = {
        ...state,
        inventory: consumeItem(state.inventory, 'spare-fuse', 1),
        power: nextPower,
      };
      events.push({ type: 'POWER_PART_INSTALLED', part: 'fuse' });
      return { ok: true, state: next, events };
    }

    case 'INSTALL_CABLE': {
      if (state.location !== 'observatory') {
        return { ok: false, reason: 'The power junction is inside Redshift Observatory.' };
      }
      if (!isStepAtLeast(missionStep(state), 'power')) {
        return { ok: false, reason: 'Reach the observatory power junction first.' };
      }
      if (state.power.cableInstalled) {
        return { ok: true, state, events };
      }
      if (getItemCount(state.inventory, 'repair-kit') < 1) {
        return { ok: false, reason: 'You need your Frontier Repair Kit to splice the feeder cable.' };
      }
      if (getItemCount(state.inventory, 'replacement-cable') < 1) {
        return {
          ok: false,
          reason: 'No Replacement Cable in inventory. Search the salvage crate in the observatory storage bay.',
        };
      }

      const nextPower = { ...state.power, cableInstalled: true };
      const next: GameState = {
        ...state,
        inventory: consumeItem(state.inventory, 'replacement-cable', 1),
        power: nextPower,
      };
      events.push({ type: 'POWER_PART_INSTALLED', part: 'cable' });
      return { ok: true, state: next, events };
    }

    case 'SET_SWITCH': {
      if (state.location !== 'observatory') {
        return { ok: false, reason: 'The main breaker switch is inside Redshift Observatory.' };
      }
      if (!isStepAtLeast(missionStep(state), 'power')) {
        return { ok: false, reason: 'Inspect the observatory power junction first.' };
      }
      if (isPowerRestored(state.power)) {
        return { ok: true, state, events };
      }
      if (command.closed) {
        if (!state.power.fuseInstalled && !state.power.cableInstalled) {
          return {
            ok: false,
            reason:
              'Breaker tripped open: both the blown fuse and damaged feeder cable must be replaced before energizing the bus. Your supplies are safe.',
          };
        }
        if (!state.power.fuseInstalled) {
          return {
            ok: false,
            reason:
              'Breaker tripped open: main fuse is still blown. Replace the fuse before closing the switch.',
          };
        }
        if (!state.power.cableInstalled) {
          return {
            ok: false,
            reason:
              'Breaker tripped open: feeder cable is still severed. Install the replacement cable before closing the switch.',
          };
        }
      }

      const nextPower = { ...state.power, switchClosed: command.closed };
      const powered = isPowerRestored(nextPower);
      const next: GameState = {
        ...state,
        power: nextPower,
        discoveries: powered
          ? addUnique(state.discoveries, 'observatory-powered')
          : state.discoveries,
      };
      events.push({ type: 'POWER_SWITCH_CHANGED', closed: command.closed, powered });
      if (powered) {
        events.push({ type: 'POWER_RESTORED' });
      }
      return { ok: true, state: next, events };
    }

    case 'SELECT_RELAY': {
      if (state.location !== 'observatory') {
        return { ok: false, reason: 'The relay rack is inside Redshift Observatory.' };
      }
      if (!isPowerRestored(state.power)) {
        return { ok: false, reason: 'Restore observatory bus power before routing the relay.' };
      }
      if (state.relaySolved) {
        return { ok: true, state, events };
      }
      const evaluation = evaluateRelaySelection(command.channel);
      if (!evaluation.ok) {
        return { ok: false, reason: evaluation.reason ?? 'Channel unsuitable.' };
      }

      const hasRecording = getItemCount(state.inventory, 'recording') >= 1;
      const nextInventory = hasRecording
        ? state.inventory
        : addItem(state.inventory, 'recording', 1);
      let nextBadges = state.badges;
      if (!nextBadges.includes('frontier-engineer')) {
        nextBadges = addUnique(nextBadges, 'frontier-engineer');
        events.push({ type: 'BADGE_AWARDED', badgeId: 'frontier-engineer' });
      }

      const next: GameState = {
        ...state,
        relaySolved: true,
        inventory: nextInventory,
        discoveries: addUnique(state.discoveries, 'relay-channel-b'),
        badges: nextBadges,
      };
      events.push({ type: 'RELAY_SOLVED', channel: 'B' });
      return { ok: true, state: next, events };
    }

    case 'DECODE_RECORDING': {
      if (state.location !== 'observatory') {
        return { ok: false, reason: 'Use the observatory console to decode the recording.' };
      }
      if (!state.relaySolved) {
        return { ok: false, reason: 'Route the signal through a healthy relay channel first.' };
      }
      if (state.recordingDecoded) {
        return { ok: true, state, events };
      }
      const evaluation = evaluateRecordingOrder(command.order);
      if (!evaluation.ok) {
        return { ok: false, reason: evaluation.reason ?? 'Fragments are out of order.' };
      }

      const next: GameState = {
        ...state,
        recordingDecoded: true,
        discoveries: addUnique(state.discoveries, 'beyond-the-line'),
      };
      events.push({ type: 'RECORDING_DECODED' });
      return { ok: true, state: next, events };
    }

    case 'CHOOSE_DECISION': {
      if (state.location !== 'observatory') {
        return { ok: false, reason: 'Transmit your station directive from the observatory console.' };
      }
      if (!state.recordingDecoded) {
        return { ok: false, reason: 'Decode all three recording fragments before deciding the station’s fate.' };
      }
      if (state.decision !== null) {
        return {
          ok: false,
          reason: 'Your decision for Redshift Observatory is already permanently logged for this journey.',
        };
      }

      const discoveryId =
        command.decision === 'reconnect' ? 'ending-reconnect' : 'ending-isolate';
      const next: GameState = {
        ...state,
        decision: command.decision,
        discoveries: addUnique(state.discoveries, discoveryId),
      };
      events.push({ type: 'DECISION_MADE', decision: command.decision });
      return { ok: true, state: next, events };
    }

    case 'INSTALL_UPGRADE': {
      if (state.location !== 'ranch') {
        return { ok: false, reason: 'Return to Standing Wave Ranch workshop to install the receiver upgrade.' };
      }
      if (state.decision === null || !isStepAtLeast(missionStep(state), 'return')) {
        return { ok: false, reason: 'Resolve the Redshift Observatory mission before upgrading the ranch receiver.' };
      }
      if (state.upgradeInstalled) {
        return { ok: true, state, events };
      }

      const hasReward = getItemCount(state.inventory, 'receiver-upgrade') >= 1;
      const nextInventory = hasReward
        ? state.inventory
        : addItem(state.inventory, 'receiver-upgrade', 1);

      let nextBadges = state.badges;
      for (const requiredBadge of ['signal-wrangler', 'frontier-engineer']) {
        if (!nextBadges.includes(requiredBadge)) {
          nextBadges = addUnique(nextBadges, requiredBadge);
          events.push({ type: 'BADGE_AWARDED', badgeId: requiredBadge });
        }
      }

      const next: GameState = {
        ...state,
        upgradeInstalled: true,
        inventory: nextInventory,
        discoveries: addUnique(state.discoveries, 'standing-wave-upgraded'),
        badges: nextBadges,
      };
      events.push({ type: 'UPGRADE_INSTALLED' });
      return { ok: true, state: next, events };
    }

    case 'SET_PENNANT': {
      if (state.pennant === command.color) {
        return { ok: true, state, events };
      }
      const next: GameState = {
        ...state,
        pennant: command.color,
      };
      events.push({ type: 'PENNANT_CHANGED', color: command.color });
      return { ok: true, state: next, events };
    }

    case 'CHECKPOINT_POSITION': {
      const clamped = clampPositionToLocation(state.location, command.position);
      if (clamped.x === state.position.x && clamped.y === state.position.y) {
        return { ok: true, state, events };
      }
      const next: GameState = {
        ...state,
        position: clamped,
      };
      events.push({ type: 'POSITION_CHECKPOINTED', position: clamped });
      return { ok: true, state: next, events };
    }

    case 'UPDATE_PROFILE': {
      const next: GameState = {
        ...state,
        playerName: command.playerName ?? state.playerName,
        dogName: command.dogName ?? state.dogName,
        appearance: command.appearance ?? state.appearance,
      };
      events.push({ type: 'PROFILE_UPDATED' });
      return { ok: true, state: next, events };
    }
  }
}
