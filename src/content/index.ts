import { COLLECT_SOURCES, QUEST_REGISTRY, SURVEY_POST_IDS, validateQuestRegistry } from '../domain/index.ts';
import { formatDiagnostic, validateWorldMap, validateWorldSet } from '../world/index.ts';
import {
  BadgeDefinitionSchema,
  DiscoveryDefinitionSchema,
  ItemDefinitionSchema,
  MissionStepGuideSchema,
  SurveyPostContentSchema,
  TerritoryCardSchema,
} from './schemas.ts';
import { ASSET_REGISTRY, assetValidationView } from './assets/assetRegistry.ts';
import { ITEMS } from './items.ts';
import { BADGES, DISCOVERIES, MISSION_STEPS, SURVEY_POSTS, TERRITORIES } from './mission.ts';
import { MAPS, WORLD_MAPS, WORLD_MAP_INPUTS } from './maps/index.ts';

export * from './schemas.ts';
export * from './items.ts';
export * from './mission.ts';
export * from './dialogue.ts';
export * from './maps/index.ts';
export * from './assets/assetRegistry.ts';
export * from './dev/geometryKitPreview.ts';
export type { InteractableKind, MapInteractable } from '../world/index.ts';

export interface ContentValidationReport {
  valid: boolean;
  errors: string[];
}

export function validateContentRegistry(): ContentValidationReport {
  const errors: string[] = [];

  // 0. Quest definitions (GUG-008)
  errors.push(...validateQuestRegistry(QUEST_REGISTRY));

  // 1. Validate items & unique IDs
  const itemIds = new Set<string>();
  for (const item of ITEMS) {
    const res = ItemDefinitionSchema.safeParse(item);
    if (!res.success) {
      errors.push(`Invalid item ${item.id}: ${res.error.message}`);
    }
    if (itemIds.has(item.id)) {
      errors.push(`Duplicate item ID: ${item.id}`);
    }
    itemIds.add(item.id);
  }

  // Ensure every domain COLLECT_SOURCE references a known item
  for (const source of Object.values(COLLECT_SOURCES)) {
    if (!itemIds.has(source.itemId)) {
      errors.push(`Collect source ${source.id} references unknown item ${source.itemId}`);
    }
  }

  // 2. Validate badges
  const badgeIds = new Set<string>();
  for (const badge of BADGES) {
    const res = BadgeDefinitionSchema.safeParse(badge);
    if (!res.success) {
      errors.push(`Invalid badge ${badge.id}: ${res.error.message}`);
    }
    if (badgeIds.has(badge.id)) {
      errors.push(`Duplicate badge ID: ${badge.id}`);
    }
    badgeIds.add(badge.id);
  }

  // 3. Validate discoveries
  const discoveryIds = new Set<string>();
  for (const disc of DISCOVERIES) {
    const res = DiscoveryDefinitionSchema.safeParse(disc);
    if (!res.success) {
      errors.push(`Invalid discovery ${disc.id}: ${res.error.message}`);
    }
    if (discoveryIds.has(disc.id)) {
      errors.push(`Duplicate discovery ID: ${disc.id}`);
    }
    discoveryIds.add(disc.id);
  }

  // 4. Validate mission steps
  const stepKeys = new Set<string>();
  for (const step of MISSION_STEPS) {
    const res = MissionStepGuideSchema.safeParse(step);
    if (!res.success) {
      errors.push(`Invalid mission step ${step.step}: ${res.error.message}`);
    }
    if (stepKeys.has(step.step)) {
      errors.push(`Duplicate mission step: ${step.step}`);
    }
    stepKeys.add(step.step);
  }

  // 5. Validate survey posts match domain SURVEY_POST_IDS
  const surveyIds = new Set<string>();
  for (const post of SURVEY_POSTS) {
    const res = SurveyPostContentSchema.safeParse(post);
    if (!res.success) {
      errors.push(`Invalid survey post ${post.id}: ${res.error.message}`);
    }
    if (surveyIds.has(post.id)) {
      errors.push(`Duplicate survey post ID: ${post.id}`);
    }
    surveyIds.add(post.id);
  }
  for (const requiredId of SURVEY_POST_IDS) {
    if (!surveyIds.has(requiredId)) {
      errors.push(`Missing survey post content for domain ID: ${requiredId}`);
    }
  }

  // 6. Validate territories
  const territoryIds = new Set<string>();
  for (const territory of TERRITORIES) {
    const res = TerritoryCardSchema.safeParse(territory);
    if (!res.success) {
      errors.push(`Invalid territory ${territory.id}: ${res.error.message}`);
    }
    if (territoryIds.has(territory.id)) {
      errors.push(`Duplicate territory ID: ${territory.id}`);
    }
    territoryIds.add(territory.id);
  }

  // 7. Validate world maps: structure, geometry, anchors, spawns, transitions, assets (GUG-010)
  const assets = assetValidationView(ASSET_REGISTRY);
  for (const input of Object.values(WORLD_MAP_INPUTS)) {
    const { diagnostics } = validateWorldMap(input, { assets, maps: WORLD_MAPS });
    errors.push(...diagnostics.map(formatDiagnostic));
  }
  errors.push(...validateWorldSet(Object.values(WORLD_MAPS)).map(formatDiagnostic));

  // 8. Domain alignment of interaction references
  for (const map of Object.values(MAPS)) {
    for (const obj of map.interactables) {
      if (obj.sourceId && !COLLECT_SOURCES[obj.sourceId]) {
        errors.push(`map "${map.id}" › object "${obj.objectId}" › interaction (${obj.id}): unknown sourceId ${obj.sourceId}`);
      }
      if (obj.postId && !surveyIds.has(obj.postId)) {
        errors.push(`map "${map.id}" › object "${obj.objectId}" › interaction (${obj.id}): unknown postId ${obj.postId}`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
