import { STATION_IDS } from '../content/stations.ts';
import { z } from 'zod';
import { TIME_OF_DAY_SETTINGS } from '../content/timeOfDay.ts';
import type { StorageLike } from './saveRepository.ts';

export const SETTINGS_KEY = 'gug.settings.v1';

export const KeyBindingsSchema = z.object({
  moveUp: z.string().min(1).default('KeyW'),
  moveDown: z.string().min(1).default('KeyS'),
  moveLeft: z.string().min(1).default('KeyA'),
  moveRight: z.string().min(1).default('KeyD'),
  interact: z.string().min(1).default('KeyE'),
});

export type KeyBindings = z.infer<typeof KeyBindingsSchema>;

/** GUG-065: text size, as a share of the browser's own text size (100% = the player's default). */
export const TEXT_SCALES = [1, 1.15, 1.3, 1.5] as const;
/** GUG-065: size of the HUD cards and buttons, on top of the text size. */
export const HUD_SCALES = [0.85, 1, 1.15, 1.3] as const;
/** GUG-068: camera zoom while following the player, on top of each map's own zoom (100% = as designed). */
export const CAMERA_ZOOMS = [0.8, 0.9, 1, 1.15, 1.3, 1.5] as const;

const oneOf = <T extends readonly number[]>(values: T) =>
  z
    .number()
    .refine((v): v is T[number] => values.includes(v))
    // An unknown stored value falls back to 100% instead of discarding every other setting.
    .catch(1 as T[number])
    .default(1 as T[number]);

const volume = (fallback: number) => z.number().min(0).max(1).catch(fallback).default(fallback);

/**
 * GUG-078: settings saved before the Ambience and Radio & Dialogue volumes existed take them from
 * the volume that used to drive them (music for ambience, effects for the receiver), so nobody's
 * mix changes on upgrade (AUDIO-STYLE-GUIDE §6).
 */
function inheritVolumes(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const s = raw as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : undefined);
  return {
    ...s,
    ambienceVolume: s.ambienceVolume ?? num(s.musicVolume),
    radioVolume: s.radioVolume ?? num(s.sfxVolume),
  };
}

export const GameSettingsObject = z.object({
  muted: z.boolean().default(false),
  /** GUG-078: scales every bus; Mute still silences everything. */
  masterVolume: volume(1),
  musicVolume: z.number().min(0).max(1).default(0.45),
  /** GUG-078: the territory soundscapes (GUG-070), which used to follow the music volume. */
  ambienceVolume: volume(0.45),
  sfxVolume: z.number().min(0).max(1).default(0.7),
  /** GUG-076: the ranch radio's station, a preference rather than part of the save game. */
  radioStation: z.enum(STATION_IDS).catch('off').default('off'),
  /** GUG-078: the receiver speaker (GUG-072) and, later, stations and recorded dialogue. */
  radioVolume: volume(0.7),
  /** GUG-073: Scout's sounds (cues and paws), relative to the effects volume. */
  companionVolume: z.number().min(0).max(1).catch(1).default(1),
  reducedMotion: z.boolean().default(false),
  touchControls: z.enum(['auto', 'always', 'off']).default('auto'),
  /**
   * GUG-001 landmark travel. 'direct' (default, unchanged v1.0 behaviour) places the player at the
   * landmark without walking: an accessibility accommodation. 'guided' walks there on a planned route.
   */
  landmarkTravel: z.enum(['direct', 'guided']).default('direct'),
  /** V2 accessibility / navigation-assistance mode: show persistent text labels over world objects. */
  persistentLabels: z.boolean().default(false),
  /** V2 ranch camera framing: 'closeup' (1.5x zoom) or 'overview' (1.0x full-ranch view). */
  cameraView: z.enum(['closeup', 'overview']).default('closeup'),
  /** GUG-065: interface text size (TEXT_SCALES). */
  textScale: oneOf(TEXT_SCALES),
  /** GUG-065: HUD size (HUD_SCALES). */
  hudScale: oneOf(HUD_SCALES),
  /** GUG-068: CAMERA_ZOOMS; bounded at runtime so the view never leaves the map. */
  cameraZoom: oneOf(CAMERA_ZOOMS),
  /** GUG-053: outdoor lighting: a fixed time of day, or 'passing'. Day is the designed look. */
  timeOfDay: z.enum(TIME_OF_DAY_SETTINGS).catch('day').default('day'),
  keyBindings: KeyBindingsSchema.default({
    moveUp: 'KeyW',
    moveDown: 'KeyS',
    moveLeft: 'KeyA',
    moveRight: 'KeyD',
    interact: 'KeyE',
  }),
});

export const GameSettingsSchema = z.preprocess(inheritVolumes, GameSettingsObject);

export type GameSettings = z.infer<typeof GameSettingsSchema>;

export function createDefaultSettings(): GameSettings {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return GameSettingsSchema.parse({
    reducedMotion: prefersReduced,
  });
}

export function createSettingsRepository(storageOverride?: StorageLike | null) {
  const getStorage = (): StorageLike | null => {
    if (storageOverride !== undefined) return storageOverride;
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  };

  function load(): GameSettings {
    const storage = getStorage();
    const defaults = createDefaultSettings();
    if (!storage) return defaults;

    try {
      const raw = storage.getItem(SETTINGS_KEY);
      if (!raw) return defaults;
      const parsed = GameSettingsSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : defaults;
    } catch {
      return defaults;
    }
  }

  function save(settings: GameSettings): boolean {
    const storage = getStorage();
    if (!storage) return false;
    try {
      const validated = GameSettingsSchema.parse(settings);
      storage.setItem(SETTINGS_KEY, JSON.stringify(validated));
      return true;
    } catch {
      return false;
    }
  }

  return { load, save };
}

export const settingsRepository = createSettingsRepository();
