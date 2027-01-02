import { describe, expect, it } from 'vitest';
import {
  RADIO_BAND_MAX_HZ,
  RADIO_BAND_MIN_HZ,
  RADIO_TARGET_HZ,
  canTravelToLocation,
  createGameStore,
  createInitialState,
  evaluatePowerCircuit,
  evaluateRadioSignal,
  evaluateRecordingOrder,
  evaluateRelaySelection,
  evaluateSurvey,
  isPowerRestored,
  reduceGameState,
  selectHasSupplies,
  selectIsMissionComplete,
  selectMissionProgressPercent,
  selectSurveyProgress,
  selectUnlockedLocations,
  type Command,
  type GameState,
  missionStep,
  withMissionStep,
} from '../domain/index.ts';

function runSequence(start: GameState, commands: Command[]): GameState {
  let current = start;
  for (const cmd of commands) {
    const res = reduceGameState(current, cmd);
    if (!res.ok) {
      throw new Error(`Command ${cmd.type} failed unexpectedly: ${res.reason}`);
    }
    current = res.state;
  }
  return current;
}

describe('Radio puzzle evaluator (A03)', () => {
  it('calculates exact synthetic strength formula and tolerance boundaries', () => {
    const exact = evaluateRadioSignal(RADIO_TARGET_HZ);
    expect(exact.strength).toBe(90);
    expect(exact.inTolerance).toBe(true);
    expect(exact.eligible).toBe(true);

    const upperEdge = evaluateRadioSignal(RADIO_TARGET_HZ + 200);
    expect(upperEdge.strength).toBe(86);
    expect(upperEdge.inTolerance).toBe(true);
    expect(upperEdge.eligible).toBe(true);

    const lowerEdge = evaluateRadioSignal(RADIO_TARGET_HZ - 200);
    expect(lowerEdge.strength).toBe(86);
    expect(lowerEdge.eligible).toBe(true);

    // +250 Hz has strength 85, but is outside ±200 Hz tolerance -> MUST NOT be eligible
    const outsideTol = evaluateRadioSignal(RADIO_TARGET_HZ + 250);
    expect(outsideTol.strength).toBe(85);
    expect(outsideTol.inTolerance).toBe(false);
    expect(outsideTol.eligible).toBe(false);

    // +300 Hz has strength 84 -> rejected
    const weak = evaluateRadioSignal(RADIO_TARGET_HZ + 300);
    expect(weak.strength).toBe(84);
    expect(weak.eligible).toBe(false);

    // Out of band
    expect(evaluateRadioSignal(RADIO_BAND_MIN_HZ - 100).inBand).toBe(false);
    expect(evaluateRadioSignal(RADIO_BAND_MAX_HZ + 100).inBand).toBe(false);
    expect(evaluateRadioSignal(Number.NaN).inBand).toBe(false);
  });
});

describe('Engineering & survey evaluators (A05, A07, A08)', () => {
  it('evaluates power circuit purely from fuse, cable, and switch', () => {
    expect(evaluatePowerCircuit({ fuseInstalled: false, cableInstalled: false, switchClosed: false }).powered).toBe(false);
    expect(evaluatePowerCircuit({ fuseInstalled: true, cableInstalled: false, switchClosed: true }).powered).toBe(false);
    expect(evaluatePowerCircuit({ fuseInstalled: true, cableInstalled: true, switchClosed: false }).powered).toBe(false);
    expect(evaluatePowerCircuit({ fuseInstalled: true, cableInstalled: true, switchClosed: true }).powered).toBe(true);
  });

  it('evaluates relay channels A/B/C', () => {
    expect(evaluateRelaySelection('A').ok).toBe(false);
    expect(evaluateRelaySelection('B').ok).toBe(true);
    expect(evaluateRelaySelection('C').ok).toBe(false);
  });

  it('evaluates recording fragment order strictly', () => {
    expect(evaluateRecordingOrder([1, 2, 3]).ok).toBe(true);
    expect(evaluateRecordingOrder([2, 3, 1]).ok).toBe(false);
    expect(evaluateRecordingOrder([1, 2]).ok).toBe(false);
    expect(evaluateRecordingOrder([1, 1, 3]).ok).toBe(false);
  });

  it('evaluates survey posts uniquely', () => {
    expect(evaluateSurvey([]).allSampled).toBe(false);
    expect(evaluateSurvey(['survey-post-north', 'survey-post-north']).sampledCount).toBe(1);
    expect(
      evaluateSurvey(['survey-post-north', 'survey-post-ridge', 'survey-post-basin']).allSampled,
    ).toBe(true);
  });
});

describe('Domain reducer invariants & full mission paths (A03-A10, A17)', () => {
  it('rejects premature commands and enforces prerequisites', () => {
    const s0 = createInitialState();
    expect(reduceGameState(s0, { type: 'IDENTIFY_SIGNAL', frequencyHz: RADIO_TARGET_HZ }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'COLLECT', sourceId: 'ranch-locker-kit' }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'TRAVEL', destination: 'canyon' }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'TRAVEL', destination: 'observatory' }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'SAMPLE_POST', postId: 'survey-post-north' }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'INVESTIGATE_CABLE' }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'INSTALL_FUSE' }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'INSTALL_CABLE' }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'SET_SWITCH', closed: true }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'SELECT_RELAY', channel: 'B' }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'DECODE_RECORDING', order: [1, 2, 3] }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'CHOOSE_DECISION', decision: 'reconnect' }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'INSTALL_UPGRADE' }).ok).toBe(false);
    expect(reduceGameState(s0, { type: 'COLLECT', sourceId: 'nonexistent-source' }).ok).toBe(false);
  });

  it('prevents duplicate item collection and enforces travel gate until kit + fuse packed (A04)', () => {
    const s = runSequence(createInitialState(), [
      { type: 'START_MISSION' },
      { type: 'START_MISSION' }, // idempotent
    ]);
    expect(missionStep(s)).toBe('tune');

    // Incorrect frequency rejected
    expect(reduceGameState(s, { type: 'IDENTIFY_SIGNAL', frequencyHz: 7_110_000 }).ok).toBe(false);
    expect(reduceGameState(s, { type: 'IDENTIFY_SIGNAL', frequencyHz: 7_200_000 }).ok).toBe(false);

    const sPrep = runSequence(s, [
      { type: 'IDENTIFY_SIGNAL', frequencyHz: RADIO_TARGET_HZ },
      { type: 'IDENTIFY_SIGNAL', frequencyHz: RADIO_TARGET_HZ }, // idempotent
      { type: 'COLLECT', sourceId: 'ranch-locker-kit' },
      { type: 'COLLECT', sourceId: 'ranch-locker-kit' }, // duplicate collect must not add second item
    ]);
    expect(sPrep.inventory['repair-kit']).toBe(1);
    expect(missionStep(sPrep)).toBe('prepare');
    expect(canTravelToLocation(sPrep, 'canyon').allowed).toBe(false);

    const sDepart = runSequence(sPrep, [
      { type: 'COLLECT', sourceId: 'ranch-locker-fuse' },
      { type: 'COLLECT', sourceId: 'ranch-locker-fuse' },
    ]);
    expect(sDepart.inventory['spare-fuse']).toBe(1);
    expect(missionStep(sDepart)).toBe('depart');
    expect(selectHasSupplies(sDepart)).toBe(true);
    expect(selectUnlockedLocations(sDepart)).toEqual(['ranch', 'canyon', 'wayfarer']); // GUG-044: the cabin is always open
  });

  it('completes both reconnect and isolate endings independently without soft-lock (A05-A10, A17)', () => {
    const runUpToDecision = () => {
      let s = runSequence(createInitialState({ playerName: 'Cass', dogName: 'Biscuit' }), [
        { type: 'START_MISSION' },
        { type: 'IDENTIFY_SIGNAL', frequencyHz: 7_113_100 },
        { type: 'COLLECT', sourceId: 'ranch-locker-kit' },
        { type: 'COLLECT', sourceId: 'ranch-locker-fuse' },
        { type: 'TRAVEL', destination: 'canyon' },
      ]);
      expect(missionStep(s)).toBe('survey');

      // Early return to ranch and revisit canyon must NOT regress step (A17)
      s = runSequence(s, [
        { type: 'SAMPLE_POST', postId: 'survey-post-north' },
        { type: 'SAMPLE_POST', postId: 'survey-post-north' }, // idempotent
        { type: 'TRAVEL', destination: 'ranch' },
        { type: 'TRAVEL', destination: 'canyon' },
      ]);
      expect(missionStep(s)).toBe('survey');
      expect(s.surveyPosts).toEqual(['survey-post-north']);

      // Cannot investigate cable before all 3 survey posts
      expect(reduceGameState(s, { type: 'INVESTIGATE_CABLE' }).ok).toBe(false);

      s = runSequence(s, [
        { type: 'SAMPLE_POST', postId: 'survey-post-ridge' },
        { type: 'SAMPLE_POST', postId: 'survey-post-basin' },
      ]);
      expect(missionStep(s)).toBe('companion');
      expect(s.badges).toEqual(['signal-wrangler']);
      expect(selectSurveyProgress(s).complete).toBe(true);

      // Cannot travel to observatory before investigating buried cable
      expect(reduceGameState(s, { type: 'TRAVEL', destination: 'observatory' }).ok).toBe(false);

      s = runSequence(s, [
        { type: 'INVESTIGATE_CABLE' },
        { type: 'INVESTIGATE_CABLE' }, // idempotent
        { type: 'TRAVEL', destination: 'observatory' },
      ]);
      expect(missionStep(s)).toBe('power');
      expect(selectUnlockedLocations(s)).toEqual(['ranch', 'canyon', 'observatory', 'wayfarer']);

      // Failed power switch attempts preserve items (A07)
      expect(reduceGameState(s, { type: 'SET_SWITCH', closed: true }).ok).toBe(false);
      expect(s.inventory['spare-fuse']).toBe(1);
      expect(reduceGameState(s, { type: 'INSTALL_CABLE' }).ok).toBe(false); // haven't salvaged cable yet

      s = runSequence(s, [
        { type: 'COLLECT', sourceId: 'observatory-salvage-crate' },
        { type: 'INSTALL_FUSE' },
        { type: 'INSTALL_FUSE' }, // idempotent
      ]);
      expect(s.inventory['spare-fuse']).toBeUndefined();
      // Still cannot close switch without cable
      expect(reduceGameState(s, { type: 'SET_SWITCH', closed: true }).ok).toBe(false);

      s = runSequence(s, [
        { type: 'INSTALL_CABLE' },
        { type: 'SET_SWITCH', closed: true },
      ]);
      expect(isPowerRestored(s.power)).toBe(true);
      expect(missionStep(s)).toBe('relay');

      // Wrong relay channels rejected (A08)
      expect(reduceGameState(s, { type: 'SELECT_RELAY', channel: 'A' }).ok).toBe(false);
      expect(reduceGameState(s, { type: 'SELECT_RELAY', channel: 'C' }).ok).toBe(false);

      s = runSequence(s, [{ type: 'SELECT_RELAY', channel: 'B' }]);
      expect(missionStep(s)).toBe('decode');
      expect(s.inventory['recording']).toBe(1);
      expect(s.badges).toEqual(['signal-wrangler', 'frontier-engineer']);

      // Wrong fragment order rejected (A08)
      expect(reduceGameState(s, { type: 'DECODE_RECORDING', order: [3, 2, 1] }).ok).toBe(false);

      s = runSequence(s, [{ type: 'DECODE_RECORDING', order: [1, 2, 3] }]);
      expect(missionStep(s)).toBe('decide');
      return s;
    };

    // Branch 1: Reconnect
    const beforeDecision = runUpToDecision();
    const reconnected = runSequence(beforeDecision, [
      { type: 'CHOOSE_DECISION', decision: 'reconnect' },
    ]);
    expect(reconnected.decision).toBe('reconnect');
    expect(missionStep(reconnected)).toBe('return');
    // Decision is immutable
    expect(reduceGameState(reconnected, { type: 'CHOOSE_DECISION', decision: 'isolate' }).ok).toBe(false);

    const finishedReconnect = runSequence(reconnected, [
      { type: 'TRAVEL', destination: 'ranch' },
      { type: 'INSTALL_UPGRADE' },
      { type: 'INSTALL_UPGRADE' }, // idempotent, badges remain unique
      { type: 'SET_PENNANT', color: 'gold' },
    ]);
    expect(selectIsMissionComplete(finishedReconnect)).toBe(true);
    expect(selectMissionProgressPercent(finishedReconnect)).toBe(100);
    expect(finishedReconnect.badges).toEqual(['signal-wrangler', 'frontier-engineer']);
    expect(finishedReconnect.inventory['receiver-upgrade']).toBe(1);
    expect(finishedReconnect.pennant).toBe('gold');

    // Branch 2: Isolate
    const isolated = runSequence(beforeDecision, [
      { type: 'CHOOSE_DECISION', decision: 'isolate' },
      { type: 'TRAVEL', destination: 'ranch' },
      { type: 'INSTALL_UPGRADE' },
    ]);
    expect(isolated.decision).toBe('isolate');
    expect(selectIsMissionComplete(isolated)).toBe(true);
    expect(isolated.badges).toEqual(['signal-wrangler', 'frontier-engineer']);
    expect(isolated.discoveries).toContain('ending-isolate');
    expect(isolated.discoveries).toContain('standing-wave-upgraded');
  });

  it('clamps invalid coordinates and manages store subscriptions cleanly', () => {
    const store = createGameStore();
    let notifications = 0;
    const unsub = store.subscribe(() => {
      notifications += 1;
    });
    expect(store.getListenerCounts().stateListeners).toBe(1);

    store.dispatch({ type: 'CHECKPOINT_POSITION', position: { x: 99999, y: -500 } });
    expect(store.getSnapshot().position.x).toBeLessThan(1280);
    expect(store.getSnapshot().position.y).toBeGreaterThanOrEqual(48);
    expect(notifications).toBe(1);

    store.dispatch({ type: 'UPDATE_PROFILE', playerName: 'Nova', dogName: 'Rusty' });
    expect(store.getSnapshot().playerName).toBe('Nova');
    expect(store.getSnapshot().dogName).toBe('Rusty');

    unsub();
    expect(store.getListenerCounts().stateListeners).toBe(0);

    // Event subscription, hydrate, reset, and rejected dispatch
    const seenEvents: string[] = [];
    const unsubEvents = store.subscribeEvents((evts) => {
      seenEvents.push(...evts.map((e) => e.type));
    });
    expect(store.getListenerCounts().eventListeners).toBe(1);
    expect(store.dispatch({ type: 'TRAVEL', destination: 'canyon' }).ok).toBe(false);
    expect(seenEvents).toEqual([]);

    store.dispatch({ type: 'START_MISSION' });
    expect(seenEvents).toEqual(['MISSION_STARTED', 'QUEST_ADVANCED']);

    store.hydrate(withMissionStep({ ...createInitialState(), location: 'ranch' }, 'depart'));
    expect(missionStep(store.getSnapshot())).toBe('depart');
    store.reset({ playerName: 'Wren', dogName: 'Pip' });
    expect(store.getSnapshot().playerName).toBe('Wren');
    expect(missionStep(store.getSnapshot())).toBe('arrival');
    unsubEvents();
  });

  it('covers remaining invalid/edge branches in reducer, selectors, and coordinate clamping', () => {
    const base = createInitialState();

    // Invalid payload schema check
    expect(reduceGameState(base, { type: 'COLLECT', sourceId: '' }).ok).toBe(false);

    // Travel to same location rejected
    expect(canTravelToLocation(base, 'ranch').allowed).toBe(false);
    expect(reduceGameState(base, { type: 'TRAVEL', destination: 'ranch' }).ok).toBe(false);

    // Non-finite coordinates fall back to safe spawn
    const badPos = reduceGameState(base, {
      type: 'CHECKPOINT_POSITION',
      position: { x: Number.NaN, y: 100 },
    });
    expect(badPos.ok).toBe(false); // Zod rejects NaN at boundary

    // Same position checkpoint is a no-op
    const samePos = reduceGameState(base, {
      type: 'CHECKPOINT_POSITION',
      position: { ...base.position },
    });
    expect(samePos.ok && samePos.events.length === 0).toBe(true);

    // Same pennant color is a no-op
    const samePennant = reduceGameState(base, { type: 'SET_PENNANT', color: 'rust' });
    expect(samePennant.ok && samePennant.events.length === 0).toBe(true);

    // Wrong location rejections for radio, collect, survey, cable, power, relay, decode, decide, upgrade
    const atCanyon: GameState = {
      ...base,
      location: 'canyon',
      quests: { 'last-broadcast': { stage: 'power' } },
      radioIdentified: false,
      cableFound: true,
      inventory: { 'repair-kit': 1, 'spare-fuse': 1, 'replacement-cable': 1 },
    };
    expect(reduceGameState(atCanyon, { type: 'IDENTIFY_SIGNAL', frequencyHz: RADIO_TARGET_HZ }).ok).toBe(false);
    expect(reduceGameState(atCanyon, { type: 'COLLECT', sourceId: 'ranch-locker-kit' }).ok).toBe(false);
    expect(reduceGameState(atCanyon, { type: 'SAMPLE_POST', postId: 'bad-post' }).ok).toBe(false);
    expect(reduceGameState(atCanyon, { type: 'INSTALL_FUSE' }).ok).toBe(false);
    expect(reduceGameState(atCanyon, { type: 'INSTALL_CABLE' }).ok).toBe(false);
    expect(reduceGameState(atCanyon, { type: 'SET_SWITCH', closed: true }).ok).toBe(false);
    expect(reduceGameState(atCanyon, { type: 'SELECT_RELAY', channel: 'B' }).ok).toBe(false);
    expect(reduceGameState(atCanyon, { type: 'DECODE_RECORDING', order: [1, 2, 3] }).ok).toBe(false);
    expect(reduceGameState(atCanyon, { type: 'CHOOSE_DECISION', decision: 'reconnect' }).ok).toBe(false);
    expect(reduceGameState(atCanyon, { type: 'INSTALL_UPGRADE' }).ok).toBe(false);

    // Observatory missing repair-kit / fuse / switch cases & idempotency
    const atObs: GameState = {
      ...base,
      location: 'observatory',
      quests: { 'last-broadcast': { stage: 'power' } },
      cableFound: true,
      inventory: {},
    };
    expect(reduceGameState(atObs, { type: 'INSTALL_FUSE' }).ok).toBe(false);
    expect(reduceGameState(atObs, { type: 'INSTALL_CABLE' }).ok).toBe(false);
    expect(
      reduceGameState({ ...atObs, inventory: { 'repair-kit': 1 } }, { type: 'INSTALL_FUSE' }).ok,
    ).toBe(false);
    expect(
      reduceGameState(
        { ...atObs, power: { fuseInstalled: false, cableInstalled: true, switchClosed: false } },
        { type: 'SET_SWITCH', closed: true },
      ).ok,
    ).toBe(false);
    expect(reduceGameState(atObs, { type: 'SET_SWITCH', closed: false }).ok).toBe(true);
    expect(reduceGameState(atObs, { type: 'SELECT_RELAY', channel: 'B' }).ok).toBe(false);
    expect(reduceGameState(atObs, { type: 'DECODE_RECORDING', order: [1, 2, 3] }).ok).toBe(false);
    expect(reduceGameState(atObs, { type: 'CHOOSE_DECISION', decision: 'isolate' }).ok).toBe(false);

    // Already solved power / relay / decode idempotent branches
    const solvedObs: GameState = {
      ...atObs,
      quests: { 'last-broadcast': { stage: 'decide' } },
      power: { fuseInstalled: true, cableInstalled: true, switchClosed: true },
      relaySolved: true,
      recordingDecoded: true,
    };
    expect(reduceGameState(solvedObs, { type: 'INSTALL_CABLE' }).ok).toBe(true);
    expect(reduceGameState(solvedObs, { type: 'SET_SWITCH', closed: true }).ok).toBe(true);
    expect(reduceGameState(solvedObs, { type: 'SELECT_RELAY', channel: 'B' }).ok).toBe(true);
    expect(reduceGameState(solvedObs, { type: 'DECODE_RECORDING', order: [1, 2, 3] }).ok).toBe(true);
    expect(selectHasSupplies(atObs)).toBe(false);
  });
});
