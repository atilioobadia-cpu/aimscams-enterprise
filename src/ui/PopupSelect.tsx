import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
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
};

export function PopupSelect({ ariaLabel, value, options, onChange, label, className, placement = 'bottom', disabled = false }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const id = useId();
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const selectedOption = options[selectedIndex];

  useEffect(() => {
    if (!open || disabled) return;
    optionRefs.current[selectedIndex]?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open, selectedIndex, disabled]);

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
      {label && <span className="ui-popup-select-label">{label}</span>}
      <div ref={rootRef} className={`ui-popup-select-control${open ? ' is-open' : ''}`}>
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          className="ui-popup-select-trigger"
          disabled={disabled}
          aria-label={`${ariaLabel}: ${selectedOption?.label ?? ''}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? `${id}-list` : undefined}
          onClick={() => setOpen((wasOpen) => !wasOpen)}
          onKeyDown={onTriggerKeyDown}
        >
          <span>{selectedOption?.label ?? ''}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        {open && (
          <div
            id={`${id}-list`}
            className="ui-popup-select-menu"
            data-placement={placement}
            role="listbox"
            aria-label={ariaLabel}
            onKeyDown={onListKeyDown}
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
        )}
      </div>
    </div>
  );
}
