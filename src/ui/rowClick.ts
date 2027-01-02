import type { KeyboardEvent, MouseEvent } from 'react';

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, label, [role="menuitem"], [role="menu"], [data-row-action]';

function isInteractiveTarget(target: EventTarget | null, currentTarget: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const closest = target.closest(INTERACTIVE_SELECTOR);
  if (!closest) return false;
  if (currentTarget instanceof HTMLElement && closest === currentTarget) return false;
  return true;
}

function hasTextSelection(): boolean {
  if (typeof window === 'undefined' || !window.getSelection) return false;
  const selection = window.getSelection();
  return Boolean(selection && selection.type === 'Range' && selection.toString().trim().length > 0);
}

/**
 * Returns className, tabIndex, onClick, and onKeyDown props to make a table row
 * consistently clickable across the entire application while remaining safe for
 * embedded buttons, checkboxes, links, row menus, and drag text selection.
 */
export function clickableRowProps(onOpen: () => void, extraClassName?: string) {
  const className = extraClassName ? `ui-row-clickable ${extraClassName}` : 'ui-row-clickable';
  return {
    className,
    tabIndex: 0,
    onClick: (event: MouseEvent<HTMLTableRowElement>) => {
      if (isInteractiveTarget(event.target, event.currentTarget)) return;
      if (hasTextSelection()) return;
      onOpen();
    },
    onKeyDown: (event: KeyboardEvent<HTMLTableRowElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (isInteractiveTarget(event.target, event.currentTarget)) return;
      event.preventDefault();
      onOpen();
    },
  };
}
