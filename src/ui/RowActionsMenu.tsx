import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal, MoreVertical } from 'lucide-react';
import './ui.css';

export type RowAction = {
  ariaLabel: string;
  label: string;
  onSelect: () => void;
  danger?: boolean;
};

type RowActionsMenuProps = {
  ariaLabel: string;
  items: readonly RowAction[];
  orientation?: 'horizontal' | 'vertical';
  triggerClassName?: string;
  container?: HTMLElement | null;
};

const MENU_WIDTH = 184;

export function RowActionsMenu({ ariaLabel, items, orientation = 'vertical', triggerClassName, container }: RowActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const containerEl = container ?? document.body;
    const containerRect = containerEl.getBoundingClientRect();
    const menuHeight = items.length * 34 + 8;
    const containerWidth = containerRect.width;
    const containerHeight = containerRect.height;
    // Prefer opening below the trigger; flip above if it would overflow.
    let top = rect.bottom + 4 - containerRect.top;
    if (top + menuHeight > containerHeight && rect.top - menuHeight - 4 >= 0) {
      top = rect.top - menuHeight - 4 - containerRect.top;
    }
    top = Math.max(4, Math.min(top, containerHeight - menuHeight - 4));
    // Right-align to the trigger, clamped within the container.
    let left = rect.right - MENU_WIDTH - containerRect.left;
    left = Math.max(4, Math.min(left, containerWidth - MENU_WIDTH - 4));
    setPosition({ top, left });
  }, [items.length, container]);

  useEffect(() => {
    if (!open) return;
    place();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (open) itemRefs.current[0]?.focus();
  }, [open]);

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const current = itemRefs.current.indexOf(document.activeElement as HTMLButtonElement | null);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const next = (current + step + items.length) % items.length;
    itemRefs.current[next]?.focus();
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`row-actions-trigger${triggerClassName ? ` ${triggerClassName}` : ''}`}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => { event.stopPropagation(); setOpen((value) => !value); }}
      >
        {orientation === 'vertical'
          ? <MoreVertical size={16} aria-hidden="true" />
          : <MoreHorizontal size={16} aria-hidden="true" />}
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          className="row-actions-popover"
          role="menu"
          aria-label={ariaLabel}
          style={{ top: position.top, left: position.left, width: MENU_WIDTH }}
          onKeyDown={onMenuKeyDown}
        >
          {items.map((item, index) => (
            <button
              key={item.ariaLabel}
              ref={(node) => { itemRefs.current[index] = node; }}
              type="button"
              role="menuitem"
              className={item.danger ? 'row-actions-item row-actions-item--danger' : 'row-actions-item'}
              aria-label={item.ariaLabel}
              onClick={(event) => {
                event.stopPropagation();
                setOpen(false);
                triggerRef.current?.focus();
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>,
        container ?? document.body,
      )}
    </>
  );
}
