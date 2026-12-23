import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { createPortal } from 'react-dom';
import { RequiredText } from './RequiredText';
import './ui.css';

export type PopupSelectOption = { value: string; label: string };

type Props = {
  ariaLabel: string;
  value: string;
  options: readonly PopupSelectOption[];
  onChange: (value: string) => void;
  label?: string;
  className?: string;
  placement?: 'top' | 'bottom';
  disabled?: boolean;
  floatingMenu?: boolean;
  menuMaxHeight?: number;
  menuClassName?: string;
};

export function PopupSelect({ ariaLabel, value, options, onChange, label, className, placement = 'bottom', disabled = false, floatingMenu = false, menuMaxHeight = 240, menuClassName }: Props) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>();
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const id = useId();
  const matchedIndex = options.findIndex((option) => option.value === value);
  const selectedOption = matchedIndex >= 0 ? options[matchedIndex] : undefined;
  // A saved value can be missing from the option list (for example a legacy
  // sector label or a client that is no longer selectable). Show the value
  // itself instead of silently rendering the first option.
  const selectedLabel = selectedOption?.label ?? value;
  const showFilterPlaceholder = Boolean(label && /^all(?:\s|$)/i.test(selectedLabel.trim()));
  const triggerLabel = showFilterPlaceholder ? label : selectedLabel;
  const focusIndex = Math.max(matchedIndex, 0);

  useEffect(() => {
    if (!open || disabled) return;
    optionRefs.current[focusIndex]?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node) && !menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open, focusIndex, disabled]);

  useLayoutEffect(() => {
    if (!open || !floatingMenu) return;
    const positionMenu = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const nativeDialog = rootRef.current?.closest<HTMLDialogElement>('dialog');
      const panel = rootRef.current?.closest<HTMLElement>('.ui-modal') ?? nativeDialog;
      const panelRect = nativeDialog?.getBoundingClientRect();
      const headerBottom = panel?.querySelector<HTMLElement>('.ui-modal-header, .client-preview-header')?.getBoundingClientRect().bottom ?? 0;
      const footerTop = panel?.querySelector<HTMLElement>('.ui-modal-footer, .client-preview-actions')?.getBoundingClientRect().top ?? window.innerHeight;
      const topLimit = Math.max(8, headerBottom + 6);
      const bottomLimit = Math.min(window.innerHeight - 8, footerTop - 6);
      const height = Math.min(menuMaxHeight, options.length * 36 + 10);
      const aboveSpace = Math.max(0, rect.top - topLimit - 5);
      const belowSpace = Math.max(0, bottomLimit - rect.bottom - 5);
      const canFitBelow = height <= belowSpace;
      const openAbove = placement === 'top' || (!canFitBelow && aboveSpace > belowSpace);
      const availableSpace = openAbove ? aboveSpace : belowSpace;
      const top = openAbove ? rect.top - Math.min(height, availableSpace) - 5 : rect.bottom + 5;
      const maxHeight = Math.max(48, Math.min(height, availableSpace));
      setMenuStyle({
        // A floating menu portaled into a native dialog is positioned within
        // that dialog's top layer. Menus portaled to body remain viewport based.
        top: Math.max(topLimit, top) - (panelRect?.top ?? 0),
        left: rect.left - (panelRect?.left ?? 0),
        width: Math.max(rect.width, 150),
        maxHeight,
      });
    };
    positionMenu();
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu, true);
    return () => {
      window.removeEventListener('resize', positionMenu);
      window.removeEventListener('scroll', positionMenu, true);
    };
  }, [open, floatingMenu, placement, options.length, menuMaxHeight]);

  function focusOption(index: number) {
    const boundedIndex = Math.max(0, Math.min(index, options.length - 1));
    optionRefs.current[boundedIndex]?.focus();
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
    }
  }

  function onListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const activeIndex = optionRefs.current.indexOf(document.activeElement as HTMLDivElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusOption((activeIndex + 1) % options.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusOption((activeIndex - 1 + options.length) % options.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusOption(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusOption(options.length - 1);
    }
  }

  function choose(valueToSet: string) {
    onChange(valueToSet);
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className={`ui-popup-select${className ? ` ${className}` : ''}`}>
      {label && <span className="ui-popup-select-label"><RequiredText text={label} /></span>}
      <div ref={rootRef} className={`ui-popup-select-control${open ? ' is-open' : ''}`}>
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          className="ui-popup-select-trigger"
          disabled={disabled}
          aria-label={`${ariaLabel}: ${selectedLabel}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? `${id}-list` : undefined}
          onClick={() => setOpen((wasOpen) => !wasOpen)}
          onKeyDown={onTriggerKeyDown}
        >
          <span className={showFilterPlaceholder ? 'ui-popup-select-placeholder' : undefined}>{triggerLabel}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        {open && (() => {
          const menu = (
          <div
            ref={menuRef}
            id={`${id}-list`}
            className={`ui-popup-select-menu${floatingMenu ? ' is-floating' : ''}${menuClassName ? ` ${menuClassName}` : ''}`}
            data-placement={placement}
            role="listbox"
            aria-label={ariaLabel}
            onKeyDown={onListKeyDown}
            style={floatingMenu ? menuStyle : undefined}
          >
            {options.map((option, index) => (
              <div
                key={option.value}
                ref={(node) => { optionRefs.current[index] = node; }}
                className="ui-popup-select-option"
                role="option"
                aria-selected={option.value === value}
                tabIndex={option.value === value ? 0 : -1}
                onClick={() => choose(option.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    choose(option.value);
                  }
                }}
              >
                <span>{option.label}</span>
                {option.value === value && <Check size={15} className="ui-popup-select-check" aria-hidden="true" />}
              </div>
            ))}
          </div>
          );
          // Native dialogs render in the browser's top layer. A menu portaled
          // to document.body sits underneath that layer and cannot receive
          // pointer input. Keep floating menus inside their nearest dialog.
          const portalTarget = rootRef.current?.closest('dialog') ?? document.body;
          return floatingMenu ? createPortal(menu, portalTarget) : menu;
        })()}
      </div>
    </div>
  );
}
