import { describe, expect, it } from 'vitest';
import {
  locationGeometry,
  checkStateInvariants,
  createInitialState,
  reconcileState,
  reduceGameState,
  type Command,
  type GameState,
  missionStep,
} from '../domain/index.ts';
import { MISSION_STEP_MAP } from '../content/mission.ts';
import { CURRENT_SAVE_VERSION, SAVE_PRIMARY_KEY, createSaveRepository, type StorageLike } from '../persistence/saveRepository.ts';

function run(start: GameState, commands: readonly Command[]): GameState {
  return commands.reduce((s, cmd) => {
    const res = reduceGameState(s, cmd);
    if (!res.ok) throw new Error(`${cmd.type} failed: ${res.reason}`);
    return res.state;
  }, start);
}

/** Every intermediate state of a command sequence (failed commands leave the state unchanged). */
function trace(start: GameState, commands: readonly Command[]): GameState[] {
  const out = [start];
  let s = start;
  for (const cmd of commands) {
    const res = reduceGameState(s, cmd);
    if (res.ok) s = res.state;
    out.push(s);
  }
  return out;
}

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

const base = createInitialState({ playerName: 'Rowan', dogName: 'Biscuit' });
const upTo = (n: number) => run(base, STORY.slice(0, n));
const atPrepare = upTo(2);
const atSurvey = upTo(5);
const atPower = upTo(10);
const atDecide = run(base, STORY);
const finished = (d: 'reconnect' | 'isolate') => run(atDecide, FINISH(d));
const fields = (s: GameState) => checkStateInvariants(s).map((i) => i.field);

/** Small deterministic PRNG so failures reproduce. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COMMAND_POOL: Command[] = [
  ...STORY,
  ...FINISH('reconnect'),
  ...FINISH('isolate'),
  { type: 'IDENTIFY_SIGNAL', frequencyHz: 7_101_000 },
  { type: 'TRAVEL', destination: 'ranch' },
  { type: 'TRAVEL', destination: 'canyon' },
  { type: 'SET_SWITCH', closed: false },
  { type: 'SELECT_RELAY', channel: 'A' },
  { type: 'DECODE_RECORDING', order: [3, 2, 1] },
  { type: 'SET_PENNANT', color: 'gold' },
  { type: 'CHECKPOINT_POSITION', position: { x: 300, y: 300 } },
  { type: 'UPDATE_PROFILE', dogName: 'Comet' },
];

describe('GUG-003 invariants hold for every state the reducer can produce', () => {
  it('the full story and both endings never trigger a repair', () => {
    for (const decision of ['reconnect', 'isolate'] as const) {
      for (const s of trace(base, [...STORY, ...FINISH(decision)])) {
        expect(checkStateInvariants(s), `${missionStep(s)} (${decision})`).toEqual([]);
        expect(reconcileState(s).state).toBe(s);
      }
    }
  });

  it('randomised play in any order never triggers a repair (2,000 runs)', () => {
    const rand = mulberry32(0x6a3);
    const failures: string[] = [];
    const reached = new Set<string>();
    for (let runIdx = 0; runIdx < 2000 && failures.length < 5; runIdx++) {
      let s = base;
      const decision = rand() < 0.5 ? 'reconnect' : 'isolate';
      const story = [...STORY, ...FINISH(decision)];
      let next = 0;
      for (let i = 0; i < 80; i++) {
        // Mostly follow the story (so late steps are reached), interleaved with detours and wrong answers.
        const followStory = rand() < 0.45 && next < story.length;
        const cmd = followStory ? story[next]! : COMMAND_POOL[Math.floor(rand() * COMMAND_POOL.length)]!;
        const res = reduceGameState(s, cmd);
        if (!res.ok) continue;
        if (followStory) next++;
        s = res.state;
        reached.add(missionStep(s));
        const issues = checkStateInvariants(s);
        if (issues.length) failures.push(`run ${runIdx} after ${cmd.type}: ${JSON.stringify(issues)}`);
      }
    }
    expect(failures).toEqual([]);
    expect(reached.size).toBe(12); // every mission step was exercised
  });
});

describe('GUG-003 reconciliation rules', () => {
  it('clears quest flags that are ahead of the mission step', () => {
    const r = reconcileState({ ...atPrepare, cableFound: true, relaySolved: true, power: { fuseInstalled: true, cableInstalled: false, switchClosed: false } });
    expect(missionStep(r.state)).toBe('prepare');
    expect(r.state.cableFound).toBe(false);
    expect(r.state.relaySolved).toBe(false);
    expect(r.state.power.fuseInstalled).toBe(false);
    expect(r.state.inventory).toEqual({});
    expect(r.issues.map((i) => i.field)).toEqual(expect.arrayContaining(['cableFound', 'relaySolved', 'power.fuseInstalled']));
  });

  it('fills in flags that the mission step proves, keeping the step', () => {
    const r = reconcileState({ ...atDecide, relaySolved: false, inventory: { 'repair-kit': 1 } });
    expect(missionStep(r.state)).toBe('decide');
    expect(r.state.relaySolved).toBe(true);
    expect(r.state.inventory).toEqual({ 'repair-kit': 1, recording: 1 });
    expect(r.state.badges).toEqual(['signal-wrangler', 'frontier-engineer']);
  });

  it('completes a stalled advance when the next milestone is already done', () => {
    const posts = ['survey-post-basin', 'survey-post-north', 'survey-post-ridge'];
    const r = reconcileState({ ...atSurvey, surveyPosts: posts });
    expect(missionStep(r.state)).toBe('companion');
    expect(r.state.surveyPosts).toEqual(posts); // sampling order is kept
    expect(r.state.badges).toEqual(['signal-wrangler']);
    expect(r.state.discoveries).toContain('observatory-bearing');
    expect(r.issues[0]?.detail).toMatch(/advanced from "survey" to "companion"/);
  });

  it('chains stalled advances as far as the evidence goes, and no further', () => {
    const posts = ['survey-post-north', 'survey-post-ridge', 'survey-post-basin'];
    // Posts and cable are both done; the stray decision is not evidence because power is not restored.
    const r = reconcileState({ ...atSurvey, surveyPosts: posts, cableFound: true, decision: 'isolate' });
    expect(missionStep(r.state)).toBe('power');
    expect(r.state.decision).toBeNull();
  });

  it('never invents an ending: a later step without a decision rolls back to the choice', () => {
    for (const d of ['reconnect', 'isolate'] as const) {
      const r = reconcileState({ ...finished(d), decision: null });
      expect(missionStep(r.state)).toBe('decide');
      expect(r.state.upgradeInstalled).toBe(false);
      expect(r.state.inventory['receiver-upgrade']).toBeUndefined();
      expect(r.state.discoveries).not.toContain(`ending-${d}`);
      expect(r.state.discoveries).not.toContain('standing-wave-upgraded');
      expect(r.state.recordingDecoded).toBe(true);
    }
  });

  it('keeps the ending discovery in step with the decision', () => {
    const s = finished('reconnect');
    const r = reconcileState({ ...s, decision: 'isolate' });
    expect(missionStep(r.state)).toBe('complete');
    expect(r.state.discoveries).toContain('ending-isolate');
    expect(r.state.discoveries).not.toContain('ending-reconnect');
  });

  it('opens a closed breaker that has no parts behind it', () => {
    const r = reconcileState({ ...atPower, power: { fuseInstalled: false, cableInstalled: true, switchClosed: true } });
    expect(missionStep(r.state)).toBe('power');
    expect(r.state.power).toEqual({ fuseInstalled: false, cableInstalled: true, switchClosed: false });
    expect(r.state.collectedSources).toContain('observatory-salvage-crate');
    expect(fields({ ...atPower, power: { fuseInstalled: true, cableInstalled: false, switchClosed: false } })).toEqual(
      expect.arrayContaining(['inventory.spare-fuse']),
    );
  });

  it('rebuilds inventory from what was collected, installed and earned', () => {
    const r = reconcileState({ ...atPower, inventory: { 'repair-kit': 3, 'spare-fuse': 0, 'laser-lasso': 1, recording: 1 } });
    expect(r.state.inventory).toEqual({ 'repair-kit': 1, 'spare-fuse': 1 });
    expect(r.issues.map((i) => i.field).sort()).toEqual(['inventory.laser-lasso', 'inventory.recording', 'inventory.repair-kit', 'inventory.spare-fuse']);
  });

  it('drops unknown and duplicate IDs and sources collected too early', () => {
    const r = reconcileState({
      ...atSurvey,
      surveyPosts: ['survey-post-north', 'survey-post-north', 'survey-post-moon'],
      collectedSources: ['ranch-locker-kit', 'ranch-locker-fuse', 'observatory-salvage-crate', 'mystery-chest'],
      badges: ['signal-wrangler', 'space-sheriff'],
      discoveries: [...atSurvey.discoveries, 'secret-cow-level'],
    });
    expect(r.state.surveyPosts).toEqual(['survey-post-north']);
    expect(r.state.collectedSources).toEqual(['ranch-locker-kit', 'ranch-locker-fuse']);
    expect(r.state.badges).toEqual([]);
    expect(r.state.discoveries).toEqual(atSurvey.discoveries);
  });

  it('moves the player to a location the step can reach', () => {
    const early = reconcileState({ ...atPrepare, location: 'canyon' });
    expect(early.state.location).toBe('ranch');
    expect(early.locationChanged).toBe(true);
    const sealed = reconcileState({ ...atSurvey, location: 'observatory' });
    expect(sealed.state.location).toBe('canyon');
    // A departure that already reached the canyon is a stalled advance, not a wrong location.
    const departed = reconcileState({ ...upTo(4), location: 'canyon' });
    expect(missionStep(departed.state)).toBe('survey');
    expect(departed.locationChanged).toBe(false);
  });

  it('leaves player-owned fields alone', () => {
    const r = reconcileState({ ...atPrepare, cableFound: true, pennant: 'gold', appearance: { outfit: 'orbit', hatBadge: 'sun' } });
    expect(r.state.pennant).toBe('gold');
    expect(r.state.appearance).toEqual({ outfit: 'orbit', hatBadge: 'sun' });
    expect(r.state.playerName).toBe('Rowan');
  });

  it('always produces a consistent state, from randomly corrupted saves', () => {
    const rand = mulberry32(0xc0ffee);
    const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
    const checkpoints = trace(base, [...STORY, ...FINISH('isolate')]);
    const steps = ['arrival', 'tune', 'prepare', 'depart', 'survey', 'companion', 'power', 'relay', 'decode', 'decide', 'return', 'complete'] as const;
    for (let i = 0; i < 3000; i++) {
      const s: GameState = { ...pick(checkpoints) };
      const mutations = 1 + Math.floor(rand() * 4);
      for (let m = 0; m < mutations; m++) {
        switch (Math.floor(rand() * 8)) {
          case 0:
            s.quests = pick<GameState['quests']>([
              { 'last-broadcast': { stage: pick(steps) } },
              { 'last-broadcast': { stage: 'teleport' } },
              {},
              { ...s.quests, 'unknown-quest': { stage: 'x' } },
            ]);
            break;
          case 1: s.radioIdentified = rand() < 0.5; s.cableFound = rand() < 0.5; break;
          case 2: s.power = { fuseInstalled: rand() < 0.5, cableInstalled: rand() < 0.5, switchClosed: rand() < 0.5 }; break;
          case 3: s.relaySolved = rand() < 0.5; s.recordingDecoded = rand() < 0.5; break;
          case 4: s.decision = pick([null, 'reconnect', 'isolate'] as const); s.upgradeInstalled = rand() < 0.5; break;
          case 5: s.location = pick(['ranch', 'canyon', 'observatory'] as const); break;
          case 6: s.inventory = { 'spare-fuse': Math.floor(rand() * 3), recording: Math.floor(rand() * 2) }; break;
          case 7: s.surveyPosts = ['survey-post-north', 'survey-post-ridge', 'survey-post-basin'].filter(() => rand() < 0.6); break;
        }
      }
      const once = reconcileState(s).state;
      expect(checkStateInvariants(once), JSON.stringify(s)).toEqual([]);
    }
  });

  it('a repaired save can still be played to both endings', () => {
    for (const d of ['reconnect', 'isolate'] as const) {
      const repaired = reconcileState({ ...atDecide, relaySolved: false, power: { fuseInstalled: false, cableInstalled: false, switchClosed: true } }).state;
      expect(missionStep(run(repaired, FINISH(d)))).toBe('complete');
    }
    // Rolled back to the choice: the player decides again and finishes.
    const rolledBack = reconcileState({ ...finished('reconnect'), decision: null }).state;
    expect(run(rolledBack, [{ type: 'TRAVEL', destination: 'observatory' }, ...FINISH('isolate')]).decision).toBe('isolate');
  });
});

describe('GUG-003 save repository integration', () => {
  function memoryStorage(): StorageLike {
    const map = new Map<string, string>();
    return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
  }
  const envelope = (state: GameState) => JSON.stringify({ version: CURRENT_SAVE_VERSION, savedAt: '2026-12-16T00:00:00.000Z', state });

  it('loads a consistent save untouched, with no notice', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_PRIMARY_KEY, envelope(atPower));
    const res = createSaveRepository(storage).inspect();
    expect(res.status === 'ok' && res.envelope.state).toEqual(atPower);
    expect(res.status === 'ok' && res.stateRepair).toBeUndefined();
  });

  it('repairs an inconsistent save instead of rejecting it, and explains the result', () => {
    const storage = memoryStorage();
    const raw = envelope({ ...finished('isolate'), decision: null });
    storage.setItem(SAVE_PRIMARY_KEY, raw);
    const res = createSaveRepository(storage).inspect();
    expect(res.status).toBe('ok');
    if (res.status !== 'ok') return;
    expect(missionStep(res.envelope.state)).toBe('decide');
    expect(res.stateRepair?.issues.length).toBeGreaterThan(0);
    expect(res.stateRepair?.message).toBe(
      `Some of your saved progress didn't fit together, so it was repaired. Your mission continues from: ${MISSION_STEP_MAP.decide!.title}.`,
    );
    expect(storage.getItem(SAVE_PRIMARY_KEY)).toBe(raw); // reading never rewrites storage
  });

  it('places the player at the spawn of a corrected location', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_PRIMARY_KEY, envelope({ ...atSurvey, location: 'observatory', position: { x: 480, y: 400 } }));
    const res = createSaveRepository(storage).inspect();
    if (res.status !== 'ok') throw new Error(res.status);
    expect(res.envelope.state.location).toBe('canyon');
    expect(res.envelope.state.position).toEqual(locationGeometry('canyon').spawn);
    expect(res.positionRecovery).toBeUndefined();
  });

  it('repairs imported JSON and reports it', () => {
    const res = createSaveRepository(memoryStorage()).importJson(envelope({ ...atPrepare, cableFound: true }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.envelope.state.cableFound).toBe(false);
    expect(res.stateRepair?.issues.map((i) => i.field)).toContain('cableFound');
  });

  it('still rejects saves that fail the schema', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_PRIMARY_KEY, envelope({ ...atPrepare, location: 'moon' as never }));
    expect(createSaveRepository(storage).inspect().status).toBe('corrupt');
  });

  it('still rejects a version 1 save whose step does not exist', () => {
    const storage = memoryStorage();
    const v1 = { ...atPrepare, quests: undefined, schemaVersion: 1, step: 'teleport' };
    storage.setItem(SAVE_PRIMARY_KEY, JSON.stringify({ version: 1, savedAt: '2026-12-16T00:00:00.000Z', state: v1 }));
    expect(createSaveRepository(storage).inspect().status).toBe('corrupt');
  });

  it('rebuilds an unknown First Contact stage from the saved progress (GUG-008)', () => {
    const r = reconcileState({ ...atPrepare, quests: { 'last-broadcast': { stage: 'teleport' } } });
    expect(missionStep(r.state)).toBe('prepare');
    expect(r.issues.map((i) => i.field)).toContain('quests.last-broadcast');
  });

  it('drops quests the game does not define (GUG-008)', () => {
    const r = reconcileState({ ...atPrepare, quests: { ...atPrepare.quests, 'ghost-quest': { stage: 'x' } } });
    expect(r.state.quests).toEqual(atPrepare.quests);
    expect(r.issues.map((i) => i.field)).toEqual(['quests.ghost-quest']);
  });
});
