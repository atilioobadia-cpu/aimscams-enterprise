import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

type ModalProps = {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  movable?: boolean;
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const MOVE_STEP = 40;
const EDGE_MARGIN = 8;

/**
 * Accessible modal dialog: labelled, modal, Escape closes, focus moves in on
 * open and returns to the trigger on close, and Tab stays inside the dialog.
 * When movable, the header can be dragged or moved with keyboard controls.
 */
export function Modal({ title, open, onClose, children, footer, movable = false }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<Element | null>(null);
  const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!open) return;
    setOffset({ x: 0, y: 0 });
    returnFocusRef.current = document.activeElement;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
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
  }, [open, onClose]);

  if (!open) return null;

  function moveBy(dx: number, dy: number) {
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    let nextX = offset.x + dx;
    let nextY = offset.y + dy;
    if (rect.left + dx < EDGE_MARGIN) nextX = offset.x + (EDGE_MARGIN - rect.left);
    if (rect.right + dx > window.innerWidth - EDGE_MARGIN) {
      nextX = offset.x + (window.innerWidth - EDGE_MARGIN - rect.right);
    }
    if (rect.top + dy < EDGE_MARGIN) nextY = offset.y + (EDGE_MARGIN - rect.top);
    if (rect.bottom + dy > window.innerHeight - EDGE_MARGIN) {
      nextY = offset.y + (window.innerHeight - EDGE_MARGIN - rect.bottom);
    }
    setOffset({ x: nextX, y: nextY });
  }

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (!movable || (event.target as HTMLElement).closest('button')) return;
    dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    moveBy(event.clientX - drag.lastX, event.clientY - drag.lastY);
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
  }

  function endDrag(event: ReactPointerEvent<HTMLElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
  }

  return (
    <div className="ui-modal-backdrop">
      <div
        ref={panelRef}
        className="ui-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      >
        <header
          className={`ui-modal-header${movable ? ' ui-modal-header--movable' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <h2 id={titleId}>{title}</h2>
          {movable && <span className="visually-hidden">Drag the dialog header to move it.</span>}
          <div className="ui-modal-header-actions">
            {movable && (
              <div className="ui-modal-move" role="toolbar" aria-label="Move dialog">
                <button type="button" aria-label="Move dialog left" onClick={() => moveBy(-MOVE_STEP, 0)}>←</button>
                <button type="button" aria-label="Move dialog up" onClick={() => moveBy(0, -MOVE_STEP)}>↑</button>
                <button type="button" aria-label="Move dialog down" onClick={() => moveBy(0, MOVE_STEP)}>↓</button>
                <button type="button" aria-label="Move dialog right" onClick={() => moveBy(MOVE_STEP, 0)}>→</button>
                <button type="button" onClick={() => setOffset({ x: 0, y: 0 })}>Center</button>
              </div>
            )}
            <button type="button" className="ui-modal-close" aria-label="Close dialog" onClick={onClose}>×</button>
          </div>
        </header>
        <div className="ui-modal-body">{children}</div>
        {footer && <footer className="ui-modal-footer">{footer}</footer>}
      </div>
    </div>
  );
}
