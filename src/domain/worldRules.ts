import type { Location, MissionStep, Position } from './schemas.ts';
import { TILE_SIZE, locationGeometry } from './locations/registry.ts';

export const MISSION_STEP_ORDER: readonly MissionStep[] = [
  'arrival',
  'tune',
  'prepare',
  'depart',
  'survey',
  'companion',
  'power',
  'relay',
  'decode',
  'decide',
  'return',
  'complete',
] as const;

export function stepIndex(step: MissionStep): number {
  return MISSION_STEP_ORDER.indexOf(step);
}

export function isStepAtLeast(current: MissionStep, required: MissionStep): boolean {
  return stepIndex(current) >= stepIndex(required);
}

export function advanceStep(current: MissionStep, target: MissionStep): MissionStep {
  return stepIndex(target) > stepIndex(current) ? target : current;
}

export function clampPositionToLocation(location: Location, pos: Position): Position {
  const geo = locationGeometry(location);
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
    return { ...geo.spawn };
  }
  const margin = TILE_SIZE * 1.5;
  const x = Math.min(Math.max(Math.round(pos.x), margin), geo.widthPx - margin);
  const y = Math.min(Math.max(Math.round(pos.y), margin), geo.heightPx - margin);
  return { x, y };
}

export interface CollectSourceRule {
  id: string;
  itemId: string;
  quantity: number;
  location: Location;
  minStep: MissionStep;
}

export const COLLECT_SOURCES: Record<string, CollectSourceRule> = {
  'ranch-locker-kit': {
    id: 'ranch-locker-kit',
    itemId: 'repair-kit',
    quantity: 1,
    location: 'ranch',
    minStep: 'prepare',
  },
  'ranch-locker-fuse': {
    id: 'ranch-locker-fuse',
    itemId: 'spare-fuse',
    quantity: 1,
    location: 'ranch',
    minStep: 'prepare',
  },
  'observatory-salvage-crate': {
    id: 'observatory-salvage-crate',
    itemId: 'replacement-cable',
    quantity: 1,
    location: 'observatory',
    minStep: 'power',
  },
};

export const SURVEY_POST_IDS = [
  'survey-post-north',
  'survey-post-ridge',
  'survey-post-basin',
] as const;

export type SurveyPostId = (typeof SURVEY_POST_IDS)[number];

export function isSurveyPostId(id: string): id is SurveyPostId {
  return (SURVEY_POST_IDS as readonly string[]).includes(id);
}
