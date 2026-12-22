import { useCallback, useEffect, useRef, useState } from 'react';

export type NoticeKind = 'info' | 'warning';
export interface Notice {
  kind: NoticeKind;
  text: string;
}

/** How long a notice stays up. */
export const NOTICE_DURATION_MS = 6500;
/** The same navigation message is not announced again within this window (GUG-001). */
export const NAVIGATION_REPEAT_WINDOW_MS = 4000;

/** True when a navigation message repeats the last one too soon to announce again. */
export function isRepeatNotice(
  last: { text: string; at: number } | null,
  text: string,
  now: number,
): boolean {
  return last !== null && last.text === text && now - last.at < NAVIGATION_REPEAT_WINDOW_MS;
}

/**
 * Non-blocking notice banner (the HUD toast). One notice at a time; a new notice
 * replaces the current one and restarts its timer.
 */
export function useNotices() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const timerRef = useRef<number | null>(null);
  const lastNavigationRef = useRef<{ text: string; at: number } | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const showNotice = useCallback((kind: NoticeKind, text: string) => {
    setNotice({ kind, text });
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      setNotice(null);
      timerRef.current = null;
    }, NOTICE_DURATION_MS);
  }, []);

  const dismissNotice = useCallback(() => setNotice(null), []);

  const showNavigationNotice = useCallback(
    (message: string) => {
      const now = Date.now();
      if (isRepeatNotice(lastNavigationRef.current, message, now)) return;
      lastNavigationRef.current = { text: message, at: now };
      showNotice('info', message);
    },
    [showNotice],
  );

  useEffect(() => clearTimer, []);

  return { notice, showNotice, dismissNotice, showNavigationNotice };
}

