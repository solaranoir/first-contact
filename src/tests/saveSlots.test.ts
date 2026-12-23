import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGameStore, createInitialState, missionStep } from '../domain/index.ts';
import { CURRENT_SAVE_VERSION, SAVE_BACKUP_KEY, SAVE_PRIMARY_KEY, type StorageLike } from '../persistence/saveRepository.ts';
import {
  ACTIVE_SLOT_KEY,
  SAVE_SLOT_IDS,
  cleanExpeditionName,
  createSaveSlots,
  expeditionDisplayName,
  slotKeys,
  type SaveSlotId,
} from '../persistence/saveSlots.ts';
import { createSavePersistence } from '../app/persistence/savePersistence.ts';

/** GUG-014: independent expedition slots, names, and versioned migration fixtures. */

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const FIXTURE_DIR = resolve(process.cwd(), 'src/tests/fixtures/saves');
const fixture = (name: string) => readFileSync(resolve(FIXTURE_DIR, name), 'utf8');
const appearance = createInitialState().appearance;

describe('versioned save fixtures load in every slot (GUG-014)', () => {
  it('has a fixture for every save version this build reads, plus a newer one', () => {
    const versions = readdirSync(FIXTURE_DIR).map((f) => (JSON.parse(fixture(f)) as { version: number }).version);
    for (let v = 1; v <= CURRENT_SAVE_VERSION; v++) expect(versions).toContain(v);
    expect(Math.max(...versions)).toBeGreaterThan(CURRENT_SAVE_VERSION);
  });

  for (const slot of SAVE_SLOT_IDS) {
    it(`reads each fixture in ${slot}`, () => {
      const cases: [string, (res: ReturnType<ReturnType<ReturnType<typeof createSaveSlots>['repo']>['inspect']>) => void][] = [
        ['v1-survey.json', (res) => {
          expect(res).toMatchObject({ status: 'ok', migratedFrom: 1 });
          if (res.status === 'ok') {
            expect(missionStep(res.envelope.state)).toBe('survey');
            expect(res.envelope.state.playerName).toBe('Rae');
            expect(res.stateRepair).toBeUndefined();
          }
        }],
        ['v2-power.json', (res) => {
          expect(res.status).toBe('ok');
          if (res.status === 'ok') {
            expect(missionStep(res.envelope.state)).toBe('power');
            expect(res.migratedFrom).toBeUndefined();
            expect(res.envelope.name).toBeUndefined();
          }
        }],
        ['v2-named-arrival.json', (res) => {
          expect(res.status).toBe('ok');
          if (res.status === 'ok') expect(res.envelope.name).toBe('Second Ride Out');
        }],
        ['v3-future.json', (res) => expect(res).toMatchObject({ status: 'newer_version', detectedVersion: 3 })],
      ];
      for (const [file, check] of cases) {
        const storage = memoryStorage();
        storage.setItem(slotKeys(slot).primary, fixture(file));
        check(createSaveSlots(storage).repo(slot).inspect());
      }
    });
  }

  it('upgrades a version 1 fixture to version 2 on Continue, in its own slot only', () => {
    const storage = memoryStorage();
    storage.setItem(slotKeys('slot-2').primary, fixture('v1-survey.json'));
    const persistence = createSavePersistence(createSaveSlots(storage), createGameStore());
    expect(persistence.continueSaved('slot-2').started).toBe(true);
    expect(JSON.parse(storage.getItem(slotKeys('slot-2').primary)!).version).toBe(CURRENT_SAVE_VERSION);
    expect(storage.getItem(slotKeys('slot-2').backup)).toBe(fixture('v1-survey.json'));
    expect(storage.getItem(SAVE_PRIMARY_KEY)).toBeNull();
  });

  it('never rewrites a newer-version fixture by autosave', () => {
    const storage = memoryStorage();
    storage.setItem(slotKeys('slot-3').primary, fixture('v3-future.json'));
    const store = createGameStore();
    const persistence = createSavePersistence(createSaveSlots(storage), store);
    persistence.selectSlot('slot-3');
    expect(persistence.autosave(store.getSnapshot())).toBeTruthy();
    expect(storage.getItem(slotKeys('slot-3').primary)).toBe(fixture('v3-future.json'));
  });
});

describe('expedition slots (GUG-014)', () => {
  it('keeps the original keys for slot 1, so an existing save is slot 1 with nothing moved', () => {
    expect(slotKeys('slot-1')).toEqual({ primary: SAVE_PRIMARY_KEY, backup: SAVE_BACKUP_KEY });
    const keys = SAVE_SLOT_IDS.flatMap((s) => [slotKeys(s).primary, slotKeys(s).backup]);
    expect(new Set(keys).size).toBe(keys.length);

    const storage = memoryStorage();
    storage.setItem(SAVE_PRIMARY_KEY, fixture('v2-power.json'));
    const slots = createSaveSlots(storage);
    expect(slots.getActive()).toBe('slot-1');
    expect(slots.list().map((s) => s.status.status)).toEqual(['ok', 'empty', 'empty']);
    expect(slots.list()[0]!.name).toBe('Juno & Scout');
  });

  it('falls back to slot 1 when the active-slot record is missing or unknown', () => {
    const storage = memoryStorage();
    storage.setItem(ACTIVE_SLOT_KEY, 'slot-9');
    expect(createSaveSlots(storage).getActive()).toBe('slot-1');
    storage.setItem(ACTIVE_SLOT_KEY, 'slot-3');
    expect(createSaveSlots(storage).getActive()).toBe('slot-3');
  });

  it('keeps slots independent: saves, backups and deletes touch only their own slot', () => {
    const storage = memoryStorage();
    const store = createGameStore();
    const persistence = createSavePersistence(createSaveSlots(storage), store);

    persistence.startNewGame({ playerName: 'Rae', dogName: 'Comet', appearance, overwriteConfirmed: false, slot: 'slot-1' });
    const slot1 = storage.getItem(SAVE_PRIMARY_KEY);
    persistence.startNewGame({ playerName: 'Ines', dogName: 'Pip', appearance, overwriteConfirmed: false, slot: 'slot-2' });
    persistence.autosave({ ...store.getSnapshot(), pennant: 'sage' });

    expect(storage.getItem(SAVE_PRIMARY_KEY)).toBe(slot1);
    expect(storage.getItem(SAVE_BACKUP_KEY)).toBeNull();
    expect(storage.getItem(slotKeys('slot-2').backup)).not.toBeNull();
    expect(storage.getItem(ACTIVE_SLOT_KEY)).toBe('slot-2');

    expect(persistence.deleteSlot('slot-2').ok).toBe(true);
    expect(storage.getItem(slotKeys('slot-2').primary)).toBeNull();
    expect(storage.getItem(slotKeys('slot-2').backup)).toBeNull();
    expect(storage.getItem(SAVE_PRIMARY_KEY)).toBe(slot1);
  });

  it('continues the chosen slot and remembers it as the active one', () => {
    const storage = memoryStorage();
    const store = createGameStore();
    const persistence = createSavePersistence(createSaveSlots(storage), store);
    persistence.startNewGame({ playerName: 'Rae', dogName: 'Comet', appearance, overwriteConfirmed: false, slot: 'slot-1' });
    persistence.startNewGame({ playerName: 'Ines', dogName: 'Pip', appearance, overwriteConfirmed: false, slot: 'slot-3' });

    store.reset();
    expect(persistence.continueSaved('slot-1').started).toBe(true);
    expect(store.getSnapshot().playerName).toBe('Rae');
    expect(persistence.activeSlot()).toBe('slot-1');

    // A new session starts on the last slot played.
    const next = createSavePersistence(createSaveSlots(storage), createGameStore());
    expect(next.activeSlot()).toBe('slot-1');
  });

  it('starts a plain New Game in the first empty slot, else the active one', () => {
    const storage = memoryStorage();
    const persistence = createSavePersistence(createSaveSlots(storage), createGameStore());
    const start = (slot?: SaveSlotId) =>
      persistence.startNewGame({ playerName: 'Rae', dogName: 'Comet', appearance, overwriteConfirmed: true, ...(slot ? { slot } : {}) });
    expect(persistence.newGameSlot()).toBe('slot-1');
    start('slot-1');
    expect(persistence.newGameSlot()).toBe('slot-2');
    start('slot-2');
    start('slot-3');
    persistence.selectSlot('slot-2');
    expect(persistence.newGameSlot()).toBe('slot-2');
  });

  it('tracks other-tab conflicts per slot: a save to another slot is not a conflict', () => {
    const storage = memoryStorage();
    const slots = createSaveSlots(storage);
    const store = createGameStore();
    const persistence = createSavePersistence(slots, store);
    persistence.startNewGame({ playerName: 'Rae', dogName: 'Comet', appearance, overwriteConfirmed: false, slot: 'slot-1' });
    expect(persistence.activeSlotKey()).toBe(SAVE_PRIMARY_KEY);

    // Another tab plays slot 2.
    const other = createSavePersistence(createSaveSlots(storage), createGameStore());
    other.startNewGame({ playerName: 'Ines', dogName: 'Pip', appearance, overwriteConfirmed: false, slot: 'slot-2' });
    expect(persistence.checkForExternalSave()).toBe(false);
    expect(persistence.autosave(store.getSnapshot())).toBeUndefined();

    // Another tab writes slot 1: that is a conflict.
    other.continueSaved('slot-1');
    other.autosave({ ...createInitialState(), playerName: 'Rae', dogName: 'Comet', pennant: 'gold' });
    expect(persistence.checkForExternalSave()).toBe(true);

    // Switching slots drops the old slot's conflict.
    persistence.selectSlot('slot-2');
    expect(persistence.getConflict().conflict).toBe(false);
  });
});

describe('expedition names (GUG-014)', () => {
  it('cleans what the player typed', () => {
    expect(cleanExpeditionName('  The   Long  Ride ')).toBe('The Long Ride');
    expect(cleanExpeditionName('   ')).toBeUndefined();
    expect(cleanExpeditionName('x'.repeat(60))).toHaveLength(40);
  });

  it('stores a new expedition’s name, keeps it through autosaves, and falls back to the crew', () => {
    const storage = memoryStorage();
    const store = createGameStore();
    const slots = createSaveSlots(storage);
    const persistence = createSavePersistence(slots, store);
    persistence.startNewGame({ playerName: 'Rae', dogName: 'Comet', appearance, overwriteConfirmed: false, slot: 'slot-2', expeditionName: ' Dust Devils ' });
    persistence.autosave({ ...store.getSnapshot(), pennant: 'gold' });
    persistence.manualSave();
    expect(slots.summary('slot-2').name).toBe('Dust Devils');

    persistence.startNewGame({ playerName: 'Ines', dogName: 'Pip', appearance, overwriteConfirmed: true, slot: 'slot-2', expeditionName: '' });
    expect(slots.summary('slot-2').name).toBe('Ines & Pip');
    expect(expeditionDisplayName({ state: { playerName: 'A', dogName: 'B' } })).toBe('A & B');
  });

  it('renames a slot in place, keeps the session’s base so autosave carries on, and clears with a blank name', () => {
    const storage = memoryStorage();
    const store = createGameStore();
    const slots = createSaveSlots(storage);
    const persistence = createSavePersistence(slots, store);
    persistence.startNewGame({ playerName: 'Rae', dogName: 'Comet', appearance, overwriteConfirmed: false, slot: 'slot-1' });

    expect(persistence.renameSlot('slot-1', 'Ridge Riders').ok).toBe(true);
    expect(slots.summary('slot-1').name).toBe('Ridge Riders');
    expect(persistence.checkForExternalSave()).toBe(false);
    expect(persistence.autosave(store.getSnapshot())).toBeUndefined();
    expect(slots.summary('slot-1').name).toBe('Ridge Riders');

    persistence.renameSlot('slot-1', '  ');
    expect(slots.summary('slot-1').name).toBe('Rae & Comet');
    expect(persistence.renameSlot('slot-3', 'Nothing here').ok).toBe(false);
  });

  it('exports and imports the name with the save', () => {
    const storage = memoryStorage();
    const store = createGameStore();
    const slots = createSaveSlots(storage);
    const persistence = createSavePersistence(slots, store);
    persistence.startNewGame({ playerName: 'Rae', dogName: 'Comet', appearance, overwriteConfirmed: false, slot: 'slot-1', expeditionName: 'Mesa Run' });
    const exported = persistence.exportSave();
    expect(JSON.parse(exported).name).toBe('Mesa Run');

    persistence.selectSlot('slot-3');
    expect(persistence.importSave(exported).ok).toBe(true);
    expect(slots.summary('slot-3').name).toBe('Mesa Run');
  });
});
