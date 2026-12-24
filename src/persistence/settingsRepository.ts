import { STATION_IDS } from '../content/stations.ts';
import { z } from 'zod';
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

const oneOf = <T extends readonly number[]>(values: T) =>
  z
    .number()
    .refine((v): v is T[number] => values.includes(v))
    // An unknown stored value falls back to 100% instead of discarding every other setting.
    .catch(1 as T[number])
    .default(1 as T[number]);

export const GameSettingsSchema = z.object({
  muted: z.boolean().default(false),
  musicVolume: z.number().min(0).max(1).default(0.45),
  sfxVolume: z.number().min(0).max(1).default(0.7),
  /** GUG-076: the ranch radio's station, a preference rather than part of the save game. */
  radioStation: z.enum(STATION_IDS).catch('off').default('off'),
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
  keyBindings: KeyBindingsSchema.default({
    moveUp: 'KeyW',
    moveDown: 'KeyS',
    moveLeft: 'KeyA',
    moveRight: 'KeyD',
    interact: 'KeyE',
  }),
});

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
