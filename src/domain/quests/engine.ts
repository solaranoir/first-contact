import type { DomainEvent, GameState } from '../schemas.ts';
import type { QuestDefinition, QuestLog, QuestProgress, QuestTransition } from './types.ts';

/**
 * GUG-008 quest engine. Pure and generic: it knows nothing about First Contact. Quests advance
 * only along transitions their definition declares, each quest independently of the others.
 */

/** Problems with one definition; empty when it is valid. */
export function validateQuestDefinition(def: QuestDefinition): string[] {
  const errors: string[] = [];
  const at = (msg: string) => errors.push(`Quest "${def.id}": ${msg}`);
  if (!def.id) at('needs an id');
  if (def.stages.length === 0) {
    at('needs at least one stage');
    return errors;
  }
  const index = new Map<string, number>();
  def.stages.forEach((s, i) => {
    if (index.has(s)) at(`stage "${s}" is listed twice`);
    else index.set(s, i);
  });

  const seen = new Set<string>();
  for (const t of def.transitions) {
    const from = index.get(t.from);
    const to = index.get(t.to);
    if (from === undefined) at(`transition from unknown stage "${t.from}"`);
    if (to === undefined) at(`transition to unknown stage "${t.to}"`);
    if (from !== undefined && to !== undefined && to <= from) {
      at(`transition "${t.from}" → "${t.to}" does not move forward`);
    }
    const key = `${t.from}|${t.on}`;
    if (!t.when && seen.has(key)) at(`stage "${t.from}" has more than one unguarded transition on ${t.on}`);
    seen.add(key);
  }

  // Every stage must be reachable from the first.
  const reachable = new Set([def.stages[0]!]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const t of def.transitions) {
      if (reachable.has(t.from) && !reachable.has(t.to)) {
        reachable.add(t.to);
        grew = true;
      }
    }
  }
  for (const s of def.stages) if (!reachable.has(s)) at(`stage "${s}" cannot be reached`);
  return errors;
}

/** Problems with a set of definitions, including duplicate IDs. */
export function validateQuestRegistry(defs: readonly QuestDefinition[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const def of defs) {
    if (ids.has(def.id)) errors.push(`Quest "${def.id}" is defined twice`);
    ids.add(def.id);
    errors.push(...validateQuestDefinition(def));
  }
  return errors;
}

export function isTerminalStage(def: QuestDefinition, stage: string): boolean {
  return !def.transitions.some((t) => t.from === stage);
}

export function isKnownStage(def: QuestDefinition, stage: string): boolean {
  return def.stages.includes(stage);
}

/** True when the quest has started and its stage is `stage` or later. */
export function isQuestAtLeast(def: QuestDefinition, log: QuestLog, stage: string): boolean {
  const current = log[def.id]?.stage;
  return current !== undefined && def.stages.indexOf(current) >= def.stages.indexOf(stage);
}

export function isQuestComplete(def: QuestDefinition, log: QuestLog): boolean {
  const current = log[def.id]?.stage;
  return current !== undefined && isTerminalStage(def, current);
}

/** Started quests that are not complete, in registry order. */
export function activeQuests(defs: readonly QuestDefinition[], log: QuestLog): QuestDefinition[] {
  return defs.filter((d) => log[d.id] !== undefined && !isQuestComplete(d, log));
}

/** The log every new game starts with: each quest that starts on a new game, at its first stage. */
export function newGameQuestLog(defs: readonly QuestDefinition[]): QuestLog {
  const log: Record<string, QuestProgress> = {};
  for (const d of defs) if (d.start.on === 'new-game') log[d.id] = { stage: d.stages[0]! };
  return log;
}

/** Events the engine adds after a command's own events. */
export type QuestEvent = Extract<DomainEvent, { type: 'QUEST_STARTED' | 'QUEST_ADVANCED' }>;

/**
 * Applies a command's events, in order, to every quest. Each event can start quests that are
 * waiting for it and move each active quest along at most one declared transition.
 */
export function applyQuestEvents(
  defs: readonly QuestDefinition[],
  log: QuestLog,
  state: GameState,
  events: readonly DomainEvent[],
): { log: QuestLog; events: QuestEvent[] } {
  let next: Record<string, QuestProgress> | null = null;
  const out: QuestEvent[] = [];
  const current = () => next ?? log;
  const write = (id: string, stage: string) => {
    next = { ...current(), [id]: { stage } };
  };

  for (const event of events) {
    for (const def of defs) {
      const progress = current()[def.id];
      if (!progress) {
        const start = def.start;
        if (start.on === event.type && (!('when' in start) || !start.when || start.when(state, event))) {
          write(def.id, def.stages[0]!);
          out.push({ type: 'QUEST_STARTED', questId: def.id, stage: def.stages[0]! });
        }
        continue;
      }
      const transition = def.transitions.find(
        (t: QuestTransition) => t.from === progress.stage && t.on === event.type && (!t.when || t.when(state, event)),
      );
      if (!transition) continue;
      write(def.id, transition.to);
      out.push({
        type: 'QUEST_ADVANCED',
        questId: def.id,
        from: transition.from,
        to: transition.to,
        completed: isTerminalStage(def, transition.to),
      });
    }
  }
  return { log: next ?? log, events: out };
}
