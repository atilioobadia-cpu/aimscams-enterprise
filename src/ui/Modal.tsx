import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DIALOG_MOTION_MS } from './dialogMotion';

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';
export type DialogVariant = 'standard' | 'form' | 'confirmation' | 'wizard' | 'blocking';

export type ModalProps = {
  title: ReactNode;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Compatibility only: dialogs remain fixed in accordance with project UI rules. */
  movable?: boolean;
  description?: string;
  size?: DialogSize;
  variant?: DialogVariant;
  headerActions?: ReactNode;
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
  busy?: boolean;
  returnFocus?: boolean;
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible modal dialog: labelled, modal, Escape closes, focus moves in on
 * open and returns to the trigger on close, and Tab stays inside the dialog.
 */
export function Modal({
  title, open, onClose, children, footer, className, description, size = 'md',
  variant = 'standard', headerActions, closeOnEscape = true, closeOnBackdrop = false,
  busy = false, returnFocus = true,
}: ModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  onCloseRef.current = onClose;

  // Layout effects run before paint, so focus management, scroll locking and
  // the Escape handler are active before the dialog can be observed. Without
  // this, an immediate Escape can be missed.
  useLayoutEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      return;
    }
    if (!rendered) return;
    setClosing(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : DIALOG_MOTION_MS);
    return () => window.clearTimeout(timer);
  }, [open, rendered]);

  useLayoutEffect(() => {
    if (!rendered) return;
    returnFocusRef.current = document.activeElement;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && closeOnEscape && !busy) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
      if (returnFocus && returnFocusRef.current instanceof HTMLElement) returnFocusRef.current.focus();
    };
  }, [rendered, closeOnEscape, busy, returnFocus]);

  if (!rendered) return null;

  // A modal opened from inside a native <dialog> that used showModal() must
  // mount inside that top-layer dialog. A portal appended to document.body
  // paints below the top layer, which leaves the modal visible but unable to
  // receive pointer events.
  const portalTarget = document.querySelector<HTMLElement>('dialog[open]:modal:not(.operation-progress-dialog)') ?? document.body;

  return createPortal(
    <div
      className={`ui-modal-backdrop${closing ? ' is-closing' : ''}`}
      role="none"
      onMouseDown={(event) => {
        if (closeOnBackdrop && !busy && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`ui-modal ui-modal-size-${size} ui-modal-variant-${variant}${busy ? ' is-busy' : ''}${className ? ` ${className}` : ''}${closing ? ' is-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        aria-busy={busy || undefined}
      >
        <header className="ui-modal-header">
          <div className="ui-modal-heading">
            <h2 id={titleId}>{title}</h2>
            {description && <p id={descriptionId} className="ui-modal-description">{description}</p>}
          </div>
          <div className="ui-modal-header-actions">
            {headerActions}
            <button type="button" className="ui-modal-close" aria-label="Close dialog" title="Close" onClick={onClose} disabled={busy}>&times;</button>
          </div>
        </header>
        <div className="ui-modal-body">{children}</div>
        {footer && (
          <footer className="ui-modal-footer">
            <span className="ui-modal-copyright">&copy; Alpha Integrated Management System</span>
            <div className="ui-modal-footer-actions">{footer}</div>
          </footer>
        )}
      </div>
    </div>,
    portalTarget,
  );
}
