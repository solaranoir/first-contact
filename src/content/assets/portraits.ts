import type { Appearance } from '../../domain/index.ts';
import type { AssetProvenance } from './assetRegistry.ts';
import badgeAnchors from '../../assets/art/portraits/badge-anchors.json';

/**
 * GUG-050: dialogue portraits for the two recurring characters, the cowgirl and Scout, each in
 * four expressions. Like the item icons they are UI images, so they live here rather than in the
 * world asset registry, under the same contract: 2× density, kebab-case IDs, provenance and review
 * status. Players rename both characters, so no portrait carries text; the name is always shown
 * beside it. Files: `<id>.png` (128 px, shown at 64) and `<id>-large.png` (256 px, shown at 128).
 */
export const PORTRAIT_DISPLAY_PX = 64;
export const PORTRAIT_SOURCE_PX = PORTRAIT_DISPLAY_PX * 2;
export const PORTRAIT_LARGE_DISPLAY_PX = 128;
export const PORTRAIT_LARGE_SOURCE_PX = PORTRAIT_LARGE_DISPLAY_PX * 2;

/** Expressions in the order the art brief asked for them (the sheets' cells, row by row). */
export const PORTRAIT_EXPRESSIONS = {
  cowgirl: ['steady', 'thinking', 'surprised', 'smile'],
  scout: ['alert', 'happy', 'sniffing', 'curious'],
} as const;

export type PortraitCharacter = keyof typeof PORTRAIT_EXPRESSIONS;
export type CowgirlExpression = (typeof PORTRAIT_EXPRESSIONS)['cowgirl'][number];
export type ScoutExpression = (typeof PORTRAIT_EXPRESSIONS)['scout'][number];
export type PortraitExpression = CowgirlExpression | ScoutExpression;

/** What each portrait shows, for alt text after the character's name ("Juno, deep in thought"). */
export const EXPRESSION_DESCRIPTION: Readonly<Record<PortraitExpression, string>> = {
  steady: 'steady and determined',
  thinking: 'deep in thought, one eyebrow raised',
  surprised: 'wide-eyed with surprise',
  smile: 'smiling warmly',
  alert: 'alert, ears lifted',
  happy: 'happy, tongue out',
  sniffing: 'nose to the ground, sniffing',
  curious: 'head tilted, curious',
};

/**
 * The drawn jacket set used for each jacket choice. Every cowgirl portrait is drawn in rust, the
 * default (art brief, GUG-036 identity). Sage and orbit sheets are still to come: until they
 * arrive those players see the rust set, so the face and expression are right but not the jacket.
 */
export const COWGIRL_PORTRAIT_OUTFIT: Readonly<Record<Appearance['outfit'], Appearance['outfit']>> = {
  rust: 'rust',
  sage: 'rust',
  orbit: 'rust',
};

/**
 * Where the painted star badge sits on the cowgirl's hat in each portrait, as shares of the
 * square: its centre and its width. The player's crescent or sun badge is pinned over it.
 * Measured by scripts/prepare-portraits.mjs.
 */
export const COWGIRL_BADGE_ANCHOR: Readonly<Record<CowgirlExpression, { x: number; y: number; size: number }>> =
  badgeAnchors;

export function portraitId(character: PortraitCharacter, expression: PortraitExpression, outfit?: Appearance['outfit']): string {
  return character === 'cowgirl'
    ? `portrait-cowgirl-${COWGIRL_PORTRAIT_OUTFIT[outfit ?? 'rust']}-${expression}`
    : `portrait-scout-${expression}`;
}

export interface PortraitSheetDefinition {
  character: PortraitCharacter;
  /** The drawn jacket set, for the cowgirl. */
  outfit?: Appearance['outfit'];
  /** Portrait IDs, in expression order. */
  ids: readonly string[];
  sourceSize: { width: number; height: number };
  displaySize: { width: number; height: number };
  largeSourceSize: { width: number; height: number };
  provenance: AssetProvenance;
  status: 'draft' | 'technical-review' | 'art-review' | 'in-engine-review' | 'approved' | 'superseded';
  /** The 2×2 sheet the portraits were cut from. */
  original: string;
}

const provenance: AssetProvenance = {
  creatorOrTool: 'Owner-generated Cosmic Frontier Modernism artwork (GUG-050 dialogue portraits)',
  date: '2026-12-23',
  licenseOrUsageRights: 'Created for this project by the repository owner',
  source: 'docs/design-bible/reference/portraits/, cut and prepared at 2x texel density by scripts/prepare-portraits.mjs',
};

const sizes = {
  sourceSize: { width: PORTRAIT_SOURCE_PX, height: PORTRAIT_SOURCE_PX },
  displaySize: { width: PORTRAIT_DISPLAY_PX, height: PORTRAIT_DISPLAY_PX },
  largeSourceSize: { width: PORTRAIT_LARGE_SOURCE_PX, height: PORTRAIT_LARGE_SOURCE_PX },
};

export const PORTRAIT_SHEETS: readonly PortraitSheetDefinition[] = [
  {
    character: 'cowgirl',
    outfit: 'rust',
    ids: PORTRAIT_EXPRESSIONS.cowgirl.map((e) => `portrait-cowgirl-rust-${e}`),
    ...sizes,
    provenance,
    status: 'in-engine-review',
    original: 'docs/design-bible/reference/portraits/portrait-cowgirl-rust-sheet.png',
  },
  {
    character: 'scout',
    ids: PORTRAIT_EXPRESSIONS.scout.map((e) => `portrait-scout-${e}`),
    ...sizes,
    provenance,
    status: 'in-engine-review',
    original: 'docs/design-bible/reference/portraits/portrait-scout-sheet.png',
  },
];
