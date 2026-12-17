import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DIALOG_MOTION_MS } from './dialogMotion';

type ModalProps = {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Compatibility only: dialogs remain fixed in accordance with project UI rules. */
  movable?: boolean;
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible modal dialog: labelled, modal, Escape closes, focus moves in on
 * open and returns to the trigger on close, and Tab stays inside the dialog.
 */
export function Modal({ title, open, onClose, children, footer, className }: ModalProps) {
  const titleId = useId();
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
      if (event.key === 'Escape') {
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
      if (returnFocusRef.current instanceof HTMLElement) returnFocusRef.current.focus();
    };
  }, [rendered]);

  if (!rendered) return null;

  // A modal opened from inside a native <dialog> that used showModal() must
  // mount inside that top-layer dialog. A portal appended to document.body
  // paints below the top layer, which leaves the modal visible but unable to
  // receive pointer events.
  const portalTarget = document.querySelector<HTMLElement>('dialog[open]:modal:not(.operation-progress-dialog)') ?? document.body;

  return createPortal(
    <div className={`ui-modal-backdrop${closing ? ' is-closing' : ''}`}>
      <div
        ref={panelRef}
        className={`ui-modal${className ? ` ${className}` : ''}${closing ? ' is-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="ui-modal-header">
          <h2 id={titleId}>{title}</h2>
          <div className="ui-modal-header-actions">
            <button type="button" className="ui-modal-close" aria-label="Close dialog" onClick={onClose}>×</button>
          </div>
        </header>
        <div className="ui-modal-body">{children}</div>
        {footer && <footer className="ui-modal-footer">{footer}</footer>}
      </div>
    </div>,
    portalTarget,
  );
}
