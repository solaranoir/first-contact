import {
  COLLECT_SOURCES,
  LOCATION_GEOMETRY,
  SURVEY_POST_IDS,
  TILE_SIZE,
  type Location,
} from '../domain/index.ts';
import {
  BadgeDefinitionSchema,
  DiscoveryDefinitionSchema,
  ItemDefinitionSchema,
  MapDefinitionSchema,
  MissionStepGuideSchema,
  SurveyPostContentSchema,
  TerritoryCardSchema,
  type RectCollider,
} from './schemas.ts';
import { ITEMS } from './items.ts';
import { BADGES, DISCOVERIES, MISSION_STEPS, SURVEY_POSTS, TERRITORIES } from './mission.ts';
import { MAPS } from './maps.ts';

export * from './schemas.ts';
export * from './items.ts';
export * from './mission.ts';
export * from './dialogue.ts';
export * from './maps.ts';

function pointIntersectsRect(x: number, y: number, rect: RectCollider, pad = 0): boolean {
  return (
    x >= rect.x - pad &&
    x <= rect.x + rect.width + pad &&
    y >= rect.y - pad &&
    y <= rect.y + rect.height + pad
  );
}

export interface ContentValidationReport {
  valid: boolean;
  errors: string[];
}

export function validateContentRegistry(): ContentValidationReport {
  const errors: string[] = [];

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

  // 7. Validate maps, bounds, colliders, spawn walkability, interactables & exits
  const allInteractableIds = new Set<string>();
  const locations: Location[] = ['ranch', 'canyon', 'observatory'];

  for (const loc of locations) {
    const map = MAPS[loc];
    const parsed = MapDefinitionSchema.safeParse(map);
    if (!parsed.success) {
      errors.push(`Invalid map ${loc}: ${parsed.error.message}`);
      continue;
    }

    const geo = LOCATION_GEOMETRY[loc];
    if (map.cols !== geo.cols || map.rows !== geo.rows) {
      errors.push(`Map ${loc} dimensions (${map.cols}x${map.rows}) do not match domain geometry (${geo.cols}x${geo.rows})`);
    }
    if (map.spawn.x !== geo.spawn.x || map.spawn.y !== geo.spawn.y) {
      errors.push(`Map ${loc} spawn does not match domain geometry spawn`);
    }

    const widthPx = map.cols * TILE_SIZE;
    const heightPx = map.rows * TILE_SIZE;

    for (const collider of map.colliders) {
      if (pointIntersectsRect(map.spawn.x, map.spawn.y, collider, 10)) {
        errors.push(`Map ${loc} spawn collides with ${collider.id}`);
      }
    }

    for (const obj of map.interactables) {
      if (allInteractableIds.has(obj.id)) {
        errors.push(`Duplicate interactable ID: ${obj.id}`);
      }
      allInteractableIds.add(obj.id);

      if (obj.x < 0 || obj.x > widthPx || obj.y < 0 || obj.y > heightPx) {
        errors.push(`Interactable ${obj.id} out of map bounds`);
      }
      if (obj.approachX < 0 || obj.approachX > widthPx || obj.approachY < 0 || obj.approachY > heightPx) {
        errors.push(`Interactable ${obj.id} approach point out of bounds`);
      }

      for (const collider of map.colliders) {
        if (pointIntersectsRect(obj.approachX, obj.approachY, collider, 8)) {
          errors.push(`Interactable ${obj.id} approach point collides with ${collider.id}`);
        }
      }

      if (obj.sourceId && !COLLECT_SOURCES[obj.sourceId]) {
        errors.push(`Interactable ${obj.id} references unknown sourceId ${obj.sourceId}`);
      }
      if (obj.postId && !surveyIds.has(obj.postId)) {
        errors.push(`Interactable ${obj.id} references unknown postId ${obj.postId}`);
      }
      if (obj.targetLocation && !MAPS[obj.targetLocation]) {
        errors.push(`Interactable ${obj.id} references invalid targetLocation ${obj.targetLocation}`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
