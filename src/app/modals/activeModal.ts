import type { DialoguePayload } from '../../content/index.ts';

/** Every panel the app can show over the world. Only one is open at a time. */
export type ActiveModal =
  | null
  | { type: 'radio' }
  | { type: 'locker' }
  | { type: 'navigation' }
  | { type: 'survey'; postId: string | null }
  | { type: 'power' }
  | { type: 'relay' }
  | { type: 'console' }
  | { type: 'workshop' }
  | { type: 'dialogue'; payload: DialoguePayload }
  | { type: 'journal' }
  | { type: 'inventory' }
  | { type: 'directory' }
  | { type: 'pause' }
  /** GUG-012: another tab or window saved over this session's save. */
  | { type: 'save-conflict' }
  | { type: 'ending' }
  /** GUG-054: an illustrated story moment. Pauses the world; Continue returns. */
  | { type: 'story'; panelId: string }
  /** GUG-067: photo mode. Pauses the world without saving; changes nothing in the save. */
  | { type: 'photo' };

export type OpenModal = Exclude<ActiveModal, null>;
