import { describe, expect, it } from 'vitest';
import {
  FIRST_CONTACT_QUEST,
  FIRST_CONTACT_QUEST_ID,
  MissionStepSchema,
  QUEST_REGISTRY,
  activeQuests,
  applyQuestEvents,
  createInitialState,
  isQuestAtLeast,
  isQuestComplete,
  migrateV1State,
  missionStep,
  newGameQuestLog,
  reduceGameState,
  validateQuestDefinition,
  validateQuestRegistry,
  type Command,
  type GameState,
  type GameStateV1,
  type QuestDefinition,
} from '../domain/index.ts';
import { MISSION_ID } from '../content/mission.ts';
import { validateContentRegistry } from '../content/index.ts';
import { CURRENT_SAVE_VERSION, SAVE_PRIMARY_KEY, createSaveRepository, type StorageLike } from '../persistence/saveRepository.ts';
import { createSavePersistence } from '../app/persistence/savePersistence.ts';
import { createGameStore } from '../domain/index.ts';

const STORY: Command[] = [
  { type: 'START_MISSION' },
  { type: 'IDENTIFY_SIGNAL', frequencyHz: 7_113_000 },
  { type: 'COLLECT', sourceId: 'ranch-locker-kit' },
  { type: 'COLLECT', sourceId: 'ranch-locker-fuse' },
  { type: 'TRAVEL', destination: 'canyon' },
  { type: 'SAMPLE_POST', postId: 'survey-post-north' },
  { type: 'SAMPLE_POST', postId: 'survey-post-ridge' },
  { type: 'SAMPLE_POST', postId: 'survey-post-basin' },
  { type: 'INVESTIGATE_CABLE' },
  { type: 'TRAVEL', destination: 'observatory' },
  { type: 'COLLECT', sourceId: 'observatory-salvage-crate' },
  { type: 'INSTALL_FUSE' },
  { type: 'INSTALL_CABLE' },
  { type: 'SET_SWITCH', closed: true },
  { type: 'SELECT_RELAY', channel: 'B' },
  { type: 'DECODE_RECORDING', order: [1, 2, 3] },
];
const FINISH = (decision: 'reconnect' | 'isolate'): Command[] => [
  { type: 'CHOOSE_DECISION', decision },
  { type: 'TRAVEL', destination: 'ranch' },
  { type: 'INSTALL_UPGRADE' },
];

/** The v1.0 reducer's step after each command of STORY + FINISH (recorded before GUG-008). */
const V1_STEPS_AFTER_EACH = [
  'tune', 'prepare', 'prepare', 'depart', 'survey', 'survey', 'survey', 'companion', 'power', 'power',
  'power', 'power', 'power', 'relay', 'decode', 'decide', 'return', 'return', 'complete',
];

function play(commands: readonly Command[], quests?: readonly QuestDefinition[], start = createInitialState()) {
  const states: GameState[] = [];
  let s = start;
  for (const cmd of commands) {
    const res = reduceGameState(s, cmd, quests);
    if (!res.ok) throw new Error(`${cmd.type}: ${res.reason}`);
    s = res.state;
    states.push(s);
  }
  return states;
}

/** A test-only side quest: begins when the beacon is identified and runs alongside First Contact. */
const CANYON_ECHO: QuestDefinition = {
  id: 'test-canyon-echo',
  title: 'Canyon Echo (test only)',
  stages: ['listening', 'heard', 'logged'],
  start: { on: 'SIGNAL_IDENTIFIED' },
  transitions: [
    { from: 'listening', to: 'heard', on: 'POST_SAMPLED' },
    { from: 'heard', to: 'logged', on: 'CABLE_DISCOVERED' },
  ],
};

describe('GUG-008 quest definitions', () => {
  it('ships a valid registry, checked by the content validator', () => {
    expect(validateQuestRegistry(QUEST_REGISTRY)).toEqual([]);
    expect(validateContentRegistry().errors).toEqual([]);
  });

  it('migrates First Contact with its twelve v1.0 steps and mission ID', () => {
    expect(FIRST_CONTACT_QUEST.stages).toEqual(MissionStepSchema.options);
    expect(FIRST_CONTACT_QUEST_ID).toBe(MISSION_ID);
    expect(newGameQuestLog(QUEST_REGISTRY)).toEqual({ [FIRST_CONTACT_QUEST_ID]: { stage: 'arrival' } });
  });

  it('rejects broken definitions', () => {
    const bad = (patch: Partial<QuestDefinition>) => validateQuestDefinition({ ...CANYON_ECHO, ...patch });
    expect(bad({ stages: [] })).toEqual([expect.stringContaining('at least one stage')]);
    expect(bad({ stages: ['listening', 'heard', 'heard', 'logged'] })).toContainEqual(expect.stringContaining('listed twice'));
    expect(bad({ transitions: [...CANYON_ECHO.transitions, { from: 'nowhere', to: 'heard', on: 'TRAVELED' }] })).toContainEqual(
      expect.stringContaining('unknown stage "nowhere"'),
    );
    expect(bad({ transitions: [...CANYON_ECHO.transitions, { from: 'logged', to: 'listening', on: 'TRAVELED' }] })).toContainEqual(
      expect.stringContaining('does not move forward'),
    );
    expect(bad({ transitions: [CANYON_ECHO.transitions[0]!] })).toContainEqual(expect.stringContaining('"logged" cannot be reached'));
    expect(
      bad({ transitions: [...CANYON_ECHO.transitions, { from: 'listening', to: 'logged', on: 'POST_SAMPLED' }] }),
    ).toContainEqual(expect.stringContaining('more than one unguarded transition'));
    expect(validateQuestRegistry([CANYON_ECHO, CANYON_ECHO])).toContainEqual(expect.stringContaining('defined twice'));
  });
});

describe('GUG-008 validated transitions', () => {
  const state = createInitialState();
  const log = { [FIRST_CONTACT_QUEST_ID]: { stage: 'tune' } };

  it('moves only along a transition declared from the current stage', () => {
    // RELAY_SOLVED is a real First Contact trigger, but not from `tune`.
    expect(applyQuestEvents(QUEST_REGISTRY, log, state, [{ type: 'RELAY_SOLVED', channel: 'B' }])).toEqual({ log, events: [] });
    const moved = applyQuestEvents(QUEST_REGISTRY, log, state, [{ type: 'SIGNAL_IDENTIFIED', frequencyHz: 7_113_000 }]);
    expect(moved.log[FIRST_CONTACT_QUEST_ID]).toEqual({ stage: 'prepare' });
    expect(moved.events).toEqual([
      { type: 'QUEST_ADVANCED', questId: FIRST_CONTACT_QUEST_ID, from: 'tune', to: 'prepare', completed: false },
    ]);
  });

  it('respects transition guards', () => {
    const at = { [FIRST_CONTACT_QUEST_ID]: { stage: 'depart' } };
    const toRanch = { type: 'TRAVELED', from: 'canyon', to: 'ranch' } as const;
    const toCanyon = { type: 'TRAVELED', from: 'ranch', to: 'canyon' } as const;
    expect(applyQuestEvents(QUEST_REGISTRY, at, state, [toRanch]).events).toEqual([]);
    expect(applyQuestEvents(QUEST_REGISTRY, at, state, [toCanyon]).log[FIRST_CONTACT_QUEST_ID]?.stage).toBe('survey');
  });

  it('takes at most one transition per event, and none from a completed quest', () => {
    const done = { [FIRST_CONTACT_QUEST_ID]: { stage: 'complete' } };
    expect(isQuestComplete(FIRST_CONTACT_QUEST, done)).toBe(true);
    expect(applyQuestEvents(QUEST_REGISTRY, done, state, [{ type: 'UPGRADE_INSTALLED' }]).events).toEqual([]);
  });
});

describe('GUG-008 First Contact progression is unchanged', () => {
  for (const decision of ['reconnect', 'isolate'] as const) {
    it(`advances exactly as v1.0 did, through the ${decision} ending`, () => {
      const steps = play([...STORY, ...FINISH(decision)]).map(missionStep);
      expect(steps).toEqual(V1_STEPS_AFTER_EACH);
    });
  }

  it('reports each stage change as a quest event after the command’s own events', () => {
    const res = reduceGameState(createInitialState(), { type: 'START_MISSION' });
    expect(res.ok && res.events.map((e) => e.type)).toEqual(['MISSION_STARTED', 'QUEST_ADVANCED']);
  });
});

describe('GUG-008 concurrent quests with independent progress', () => {
  const both = [FIRST_CONTACT_QUEST, CANYON_ECHO];

  it('runs a second quest alongside First Contact without changing it', () => {
    const states = play([...STORY, ...FINISH('isolate')], both);
    const echo = states.map((s) => s.quests[CANYON_ECHO.id]?.stage ?? null);
    expect(echo.slice(0, 7)).toEqual([null, 'listening', 'listening', 'listening', 'listening', 'heard', 'heard']);
    expect(echo.at(-1)).toBe('logged');
    expect(states.map(missionStep)).toEqual(V1_STEPS_AFTER_EACH);
  });

  it('tracks each quest on its own: one can finish while the other is mid-way', () => {
    const states = play(STORY.slice(0, 9), both);
    const last = states.at(-1)!;
    expect(isQuestComplete(CANYON_ECHO, last.quests)).toBe(true);
    expect(missionStep(last)).toBe('power');
    expect(activeQuests(both, last.quests).map((q) => q.id)).toEqual([FIRST_CONTACT_QUEST_ID]);
    expect(isQuestAtLeast(FIRST_CONTACT_QUEST, last.quests, 'companion')).toBe(true);
  });

  it('announces a quest start', () => {
    const [, identified] = play(STORY.slice(0, 2), both);
    expect(identified!.quests[CANYON_ECHO.id]).toEqual({ stage: 'listening' });
    const res = reduceGameState(play(STORY.slice(0, 1), both)[0]!, STORY[1]!, both);
    expect(res.ok && res.events.filter((e) => e.type === 'QUEST_STARTED')).toEqual([
      { type: 'QUEST_STARTED', questId: CANYON_ECHO.id, stage: 'listening' },
    ]);
  });
});

describe('GUG-008 save format version 2', () => {
  function memoryStorage(): StorageLike {
    const map = new Map<string, string>();
    return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
  }
  function toV1(state: GameState): GameStateV1 {
    const { quests, ...rest } = state;
    return { ...rest, schemaVersion: 1, step: missionStep({ quests }) };
  }
  const v1Envelope = (state: GameState) => JSON.stringify({ version: 1, savedAt: '2026-12-15T12:00:00.000Z', state: toV1(state) });

  it('upgrades every v1.0 step to the same First Contact stage', () => {
    const states = [createInitialState(), ...play([...STORY, ...FINISH('reconnect')])];
    for (const s of states) expect(migrateV1State(toV1(s))).toEqual(s);
  });

  it('loads a version 1 save as version 2 without a repair notice', () => {
    const storage = memoryStorage();
    const atPower = play(STORY.slice(0, 11)).at(-1)!;
    storage.setItem(SAVE_PRIMARY_KEY, v1Envelope(atPower));
    const res = createSaveRepository(storage).inspect();
    expect(res.status).toBe('ok');
    if (res.status !== 'ok') return;
    expect(res.envelope.version).toBe(CURRENT_SAVE_VERSION);
    expect(res.envelope.state).toEqual(atPower);
    expect(res.migratedFrom).toBe(1);
    expect(res.stateRepair).toBeUndefined();
  });

  it('still repairs an inconsistent version 1 save after upgrading it', () => {
    const storage = memoryStorage();
    const atPrepare = play(STORY.slice(0, 2)).at(-1)!;
    storage.setItem(SAVE_PRIMARY_KEY, v1Envelope({ ...atPrepare, cableFound: true }));
    const res = createSaveRepository(storage).inspect();
    expect(res.status === 'ok' && res.stateRepair?.issues.map((i) => i.field)).toContain('cableFound');
  });

  it('imports a save exported by a version 1 build', () => {
    const atSurvey = play(STORY.slice(0, 6)).at(-1)!;
    const res = createSaveRepository(memoryStorage()).importJson(v1Envelope(atSurvey));
    expect(res.ok && missionStep(res.envelope.state)).toBe('survey');
  });

  it('rewrites an upgraded save as version 2 on Continue', () => {
    const storage = memoryStorage();
    const atDepart = play(STORY.slice(0, 4)).at(-1)!;
    storage.setItem(SAVE_PRIMARY_KEY, v1Envelope(atDepart));
    const store = createGameStore();
    const outcome = createSavePersistence(createSaveRepository(storage), store).continueSaved();
    expect(outcome.started).toBe(true);
    expect(outcome.warning).toBeUndefined();
    expect(missionStep(store.getSnapshot())).toBe('depart');
    expect(JSON.parse(storage.getItem(SAVE_PRIMARY_KEY)!).version).toBe(2);
  });
});
