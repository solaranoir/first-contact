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
  | { type: 'ending' };

export type OpenModal = Exclude<ActiveModal, null>;
