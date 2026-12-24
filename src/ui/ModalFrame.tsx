import React, { useContext, useEffect, useId, useRef } from 'react';
import { CONTEXT_PANEL_ATTR } from '../game/bridge.ts';
import { PanelPresentationContext } from './panelPresentation.ts';

interface ModalFrameProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  closeLabel?: string;
  testId?: string;
  /** GUG-063: the element that describes the dialog (read out when it opens). */
  describedBy?: string;
  /** GUG-063: what takes focus on open; otherwise the first focusable control. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const ModalFrame: React.FC<ModalFrameProps> = ({
  title,
  subtitle,
  onClose,
  children,
  footer,
  closeLabel = 'Close',
  testId,
  describedBy,
  initialFocusRef,
}) => {
  const contextual = useContext(PanelPresentationContext) === 'contextual';
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const panel = panelRef.current;
    if (panel) {
      const focusables = panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      const first = initialFocusRef?.current ?? focusables[0];
      if (first) {
        first.focus();
      } else {
        panel.focus();
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      // A contextual panel sits beside the running world: Tab may leave it (GUG-064).
      if (event.key === 'Tab' && !contextual && panelRef.current) {
        const focusables = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      // Hand focus back only if it is still ours: a contextual panel the player walked away
      // from may close while they are already playing on.
      const active = document.activeElement;
      const ours = !contextual || active === null || active === document.body || panel?.contains(active);
      if (ours && previousFocusRef.current && document.contains(previousFocusRef.current)) {
        previousFocusRef.current.focus();
      }
    };
    // initialFocusRef is read once, on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, contextual]);

  const dialog = (
    <div
      ref={panelRef}
      className={`modal-panel analog-surface${contextual ? ' context-panel' : ''}`}
      role="dialog"
      aria-modal={contextual ? undefined : 'true'}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      tabIndex={-1}
      data-testid={testId}
      data-presentation={contextual ? 'contextual' : 'modal'}
      {...(contextual ? { [CONTEXT_PANEL_ATTR]: '' } : {})}
    >
      <div className="modal-header">
        <div>
          {subtitle && <div className="modal-subtitle">{subtitle}</div>}
          <h2 id={titleId} className="modal-title">
            {title}
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onClose}
          aria-label={`${closeLabel} ${title}`}
        >
          {closeLabel} [Esc]
        </button>
      </div>

      <div className="modal-body">{children}</div>

      {footer && <div className="modal-footer">{footer}</div>}
    </div>
  );

  if (contextual) return <div className="context-dock">{dialog}</div>;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {dialog}
    </div>
  );
};
