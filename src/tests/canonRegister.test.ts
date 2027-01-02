import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BADGES,
  DISCOVERY_BY_ID,
  MAPS,
  MISSION_ID,
  MISSION_STEPS,
  STORY_BEAT_COUNT,
  TERRITORIES,
  getStarChartDialogue,
  LETTERS,
  BROADCASTS,
  STORY_PANELS,
} from '../content/index.ts';
import {
  CANONICAL_RECORDING_FRAGMENTS,
  DecisionSchema,
  MissionStepSchema,
  createInitialState,
} from '../domain/index.ts';

// GUG-091: keeps docs/narrative/canon-register.json in step with the runtime content
// registry. The runtime is authoritative for implemented progression (Lore Bible,
// "Authority and scope"). If this test fails, reconcile the register or record a decision.

interface Fact {
  id: string;
  status: string;
  dependsOn?: string[];
  unresolved?: string[];
  year?: number;
  yearsBeforeMission?: number;
  names?: string[];
  branch?: string;
}
interface Register {
  version: string;
  statuses: string[];
  territories: { id: string; cards: string[]; locations: string[]; status: string; cultureStatus: string }[];
  mission: { id: string; steps: string[]; branches: string[]; badges: string[] };
  facts: Fact[];
  characters: { id: string; status: string; defaultName?: string; implementationApproved?: boolean }[];
  storyPanels: { id: string; status: string; approvedDate?: string; shownIn: string; branch: string; spoilerTier: string; art: string; prerequisites: { missionStepAtLeast: string; flag: string } }[];
  broadcasts: { id: string; status: string; approvedDate?: string; station: string; branch: string; spoilerTier: string; prerequisites: { missionStepAtLeast: string; flag: string } }[];
  correspondence: { id: string; status: string; from: string; branch: string; spoilerTier: string; prerequisites: { missionStepAtLeast: string; flag: string } }[];
  mysteries: { id: string; status: string }[];
  approvedDecisions: string[];
  pendingDecisions: string[];
}

const register = JSON.parse(
  readFileSync(resolve(process.cwd(), 'docs/narrative/canon-register.json'), 'utf8'),
) as Register;

const factById = new Map(register.facts.map((f) => [f.id, f]));

function unique(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length;
}

describe('canon register structure', () => {
  it('uses unique identifiers in every collection', () => {
    expect(unique(register.territories.map((t) => t.id))).toBe(true);
    expect(unique(register.facts.map((f) => f.id))).toBe(true);
    expect(unique(register.characters.map((c) => c.id))).toBe(true);
    expect(unique(register.mysteries.map((m) => m.id))).toBe(true);
  });

  it('uses only declared status values', () => {
    const allowed = new Set(register.statuses);
    const used = [
      ...register.territories.flatMap((t) => [t.status, t.cultureStatus]),
      ...register.facts.map((f) => f.status),
      ...register.characters.map((c) => c.status),
      ...register.mysteries.map((m) => m.status),
    ];
    expect(used.filter((s) => !allowed.has(s))).toEqual([]);
  });

  it('resolves every fact and mystery reference', () => {
    const mysteryIds = new Set(register.mysteries.map((m) => m.id));
    for (const fact of register.facts) {
      for (const dep of fact.dependsOn ?? []) expect(factById.has(dep), `${fact.id} -> ${dep}`).toBe(true);
      for (const m of fact.unresolved ?? []) expect(mysteryIds.has(m), `${fact.id} -> ${m}`).toBe(true);
    }
  });

  it('keeps all six mysteries open, and the GUG-092 correspondents approved only in their scope', () => {
    expect(register.mysteries.map((m) => m.id)).toEqual(['M-01', 'M-02', 'M-03', 'M-04', 'M-05', 'M-06']);
    expect(register.mysteries.every((m) => m.status === 'mystery')).toBe(true);
    // Approved by the owner on 2026-12-24 (GUG-092): names, roles and letters; biographies stay pending.
    const correspondents = register.characters.filter((c) => ['inez-vale', 'kit-rook', 'mara-venn'].includes(c.id));
    expect(correspondents).toHaveLength(3);
    expect(correspondents.every((c) => c.status === 'approved' && c.implementationApproved === true)).toBe(true);
    expect(register.characters.some((c) => c.status === 'approved-candidate')).toBe(false);
    expect(register.pendingDecisions).toContain('npc-biographies-and-visuals');
  });

  it('records every GUG-054 story panel as an approved story record matching the runtime', () => {
    expect(register.storyPanels.map((r) => r.id)).toEqual(STORY_PANELS.map((p) => p.id));
    for (const p of STORY_PANELS) {
      const record = register.storyPanels.find((r) => r.id === p.id)!;
      expect(record).toMatchObject({ status: 'approved', approvedDate: '2026-12-31', shownIn: p.shownIn, branch: p.branch ?? 'both', spoilerTier: p.spoiler, art: `src/assets/art/story/${p.id}.webp` });
      expect(record.prerequisites).toEqual({ missionStepAtLeast: p.after, flag: p.requires });
    }
  });

  it('records every GUG-077 broadcast as an approved story record matching the runtime', () => {
    expect(register.broadcasts.map((b) => b.id)).toEqual(BROADCASTS.map((b) => b.id));
    for (const b of BROADCASTS) {
      const record = register.broadcasts.find((r) => r.id === b.id)!;
      expect(record).toMatchObject({ status: 'approved', approvedDate: '2026-12-24', station: b.station, branch: b.branch ?? 'both', spoilerTier: b.spoiler });
      expect(record.prerequisites).toEqual({ missionStepAtLeast: b.after, flag: b.requires });
    }
  });

  it('records every GUG-092 letter as an approved story record matching the runtime', () => {
    expect(register.correspondence.map((c) => c.id)).toEqual(LETTERS.map((l) => l.id));
    for (const letter of LETTERS) {
      const record = register.correspondence.find((c) => c.id === letter.id)!;
      expect(record.status).toBe('approved');
      expect(record.from).toBe(letter.from);
      expect(record.branch).toBe(letter.branch ?? 'both');
      expect(record.spoilerTier).toBe(letter.spoiler);
      expect(record.prerequisites.missionStepAtLeast).toBe(letter.after);
      expect(record.prerequisites.flag).toBe(letter.requires);
    }
  });

  it('records exactly the seven approved decisions', () => {
    expect(register.approvedDecisions).toHaveLength(7);
    expect(unique(register.approvedDecisions)).toBe(true);
    expect(register.approvedDecisions.filter((d) => register.pendingDecisions.includes(d))).toEqual([]);
  });

  it('derives the Redshift date from the established interval and approved setting year', () => {
    const silence = factById.get('redshift-silence')?.yearsBeforeMission;
    const missionYear = factById.get('mission-year')?.year;
    expect(factById.get('redshift-year')?.year).toBe((missionYear ?? NaN) - (silence ?? NaN));
  });
});

describe('canon register matches the runtime registry', () => {
  it('has six territories, seven chart cards and four playable locations (the Wayfarer is inside the ranch)', () => {
    expect(register.territories).toHaveLength(6);
    const cards = register.territories.flatMap((t) => t.cards);
    expect(cards.sort()).toEqual(TERRITORIES.map((t) => t.id).sort());

    const playable = register.territories.flatMap((t) => t.locations);
    expect(playable.sort()).toEqual(Object.keys(MAPS).sort());
    for (const territory of register.territories) {
      for (const cardId of territory.cards) {
        const card = TERRITORIES.find((t) => t.id === cardId);
        if (card?.playableLocation) expect(territory.locations).toContain(card.playableLocation);
      }
    }
  });

  it('matches mission id, step order, branches and badges', () => {
    expect(register.mission.id).toBe(MISSION_ID);
    expect(register.mission.steps).toEqual(MissionStepSchema.options);
    expect(register.mission.steps).toEqual(MISSION_STEPS.map((s) => s.step));
    expect(register.mission.branches).toEqual(DecisionSchema.options);
    expect(register.mission.badges.sort()).toEqual(BADGES.map((b) => b.id).sort());
  });

  it('numbers 11 story beats plus a completion state, as the lore bible says (GUG-016)', () => {
    const lore = readFileSync(resolve(process.cwd(), 'docs/narrative/LORE-BIBLE.md'), 'utf8');
    expect(lore).toContain('11 story beats plus completion state');
    expect(STORY_BEAT_COUNT).toBe(11);
    expect(MISSION_STEPS.map((s) => s.beatNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, null]);
  });

  it('matches default profile names', () => {
    const state = createInitialState();
    const byId = new Map(register.characters.map((c) => [c.id, c]));
    expect(byId.get('player')?.defaultName).toBe(state.playerName);
    expect(byId.get('companion')?.defaultName).toBe(state.dogName);
  });

  it('keeps settlement indicators in the reconnect branch only', () => {
    const names = factById.get('settlement-indicators')?.names ?? [];
    expect(names).toHaveLength(3);
    const reconnect = DISCOVERY_BY_ID['ending-reconnect']?.detail ?? '';
    const isolate = `${DISCOVERY_BY_ID['ending-isolate']?.summary} ${DISCOVERY_BY_ID['ending-isolate']?.detail}`;
    for (const name of names) {
      expect(reconnect).toContain(name);
      expect(isolate).not.toContain(name);
    }
  });

  it('preserves the three recording fragments verbatim', () => {
    expect(CANONICAL_RECORDING_FRAGMENTS.map((f) => f.text)).toEqual([
      'Meridian control, this is Redshift Observatory.',
      'The signal is not coming from our transmitter.',
      'Something beyond the line is answering.',
    ]);
  });

  it('reveals "It listened." only after decoding', () => {
    const before = getStarChartDialogue({ ...createInitialState(), recordingDecoded: false });
    const after = getStarChartDialogue({ ...createInitialState(), recordingDecoded: true });
    expect(before.lines.map((l) => l.text).join(' ')).not.toContain('It listened');
    expect(after.lines.map((l) => l.text).join(' ')).toContain('It listened');
  });
});
