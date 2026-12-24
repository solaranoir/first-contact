import { describe, expect, it } from 'vitest';
import {
  getAntennaDialogue,
  getGreenhouseDialogue,
  getRanchRadioIntroDialogue,
  getStarChartDialogue,
  dialogueText,
  type DialoguePayload,
} from '../content/index.ts';
import {
  createInitialState,
  reduceGameState,
  type Command,
  type Decision,
  type GameState,
  missionStep,
} from '../domain/index.ts';

// GUG-091 Lore Bible, "Branch continuity" and "Writing and accessibility": both endings are
// equally valid, branch-specific claims appear only after the decision, the upgrade is never
// described before it is installed, and dynamic text uses the player's chosen companion name.

function run(start: GameState, commands: Command[]): GameState {
  return commands.reduce((s, cmd) => {
    const res = reduceGameState(s, cmd);
    if (!res.ok) throw new Error(`${cmd.type} failed: ${res.reason}`);
    return res.state;
  }, start);
}

const TO_DECISION: Command[] = [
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

const base = createInitialState({ playerName: 'Rowan', dogName: 'Biscuit' });
const atDecision = run(base, TO_DECISION);

function afterDecision(decision: Decision): GameState {
  return run(atDecision, [{ type: 'CHOOSE_DECISION', decision }, { type: 'TRAVEL', destination: 'ranch' }]);
}
function finished(decision: Decision): GameState {
  return run(afterDecision(decision), [{ type: 'INSTALL_UPGRADE' }]);
}

const text = (d: DialoguePayload) => `${d.speaker} ${d.role} ${dialogueText(d).join(' ')}`;
const allDialogue = (s: GameState) =>
  [getAntennaDialogue(s), getGreenhouseDialogue(s), getRanchRadioIntroDialogue(s), getStarChartDialogue(s)]
    .map(text)
    .join(' ');

const BRANCH_CLAIMS = ['Dry Creek', 'Solitude', 'settlements chirp', 'research marker', 'passive mode'];

describe('branch parity (Lore Bible: both endings equally valid)', () => {
  it('awards identical badges and upgrade item on both branches', () => {
    const r = finished('reconnect');
    const i = finished('isolate');
    expect(r.badges).toEqual(i.badges);
    expect(r.inventory['receiver-upgrade']).toBe(1);
    expect(i.inventory['receiver-upgrade']).toBe(1);
    expect(missionStep(r)).toBe('complete');
    expect(missionStep(i)).toBe('complete');
  });

  it('records branch-specific journal entries without the other branch', () => {
    const r = finished('reconnect');
    const i = finished('isolate');
    expect(r.discoveries).toContain('ending-reconnect');
    expect(r.discoveries).not.toContain('ending-isolate');
    expect(i.discoveries).toContain('ending-isolate');
    expect(i.discoveries).not.toContain('ending-reconnect');
  });

  it('gives distinct antenna text per branch once the upgrade is installed', () => {
    const r = text(getAntennaDialogue(finished('reconnect')));
    const i = text(getAntennaDialogue(finished('isolate')));
    expect(r).not.toEqual(i);
    expect(r).toContain('settlements');
    expect(i).toContain('passive mode');
  });
});

describe('spoiler and timing safety', () => {
  it('makes no branch-specific claims before the decision', () => {
    for (const s of [base, atDecision]) {
      const all = allDialogue(s);
      for (const claim of BRANCH_CLAIMS) expect(all).not.toContain(claim);
      expect(s.discoveries.filter((d) => d.startsWith('ending-'))).toEqual([]);
    }
  });

  it('does not describe the upgrade as installed after the decision but before installation', () => {
    for (const decision of ['reconnect', 'isolate'] as const) {
      const antenna = getAntennaDialogue(afterDecision(decision));
      expect(antenna.role).toBe('Legacy Dipole Array');
      expect(text(antenna)).not.toMatch(/upgraded|Pre-Amp Online/);
    }
  });
});

describe('dynamic profile names', () => {
  it('uses the chosen companion name in dynamic dialogue', () => {
    const intro = text(getRanchRadioIntroDialogue(base));
    expect(intro).toContain('Biscuit');
    expect(intro).not.toContain('Scout');
  });
});
