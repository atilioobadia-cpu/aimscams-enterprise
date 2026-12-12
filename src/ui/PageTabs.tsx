import { useId, useRef, type KeyboardEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import './page-tabs.css';

export type PageTabOption<T extends string> = { value: T; label: string; icon?: LucideIcon };

type Props<T extends string> = {
  ariaLabel: string;
  options: readonly PageTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  idPrefix?: string;
};

export function PageTabs<T extends string>({ ariaLabel, options, value, onChange, className = '', idPrefix }: Props<T>) {
  const id = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | undefined;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % options.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + options.length) % options.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = options.length - 1;
    if (nextIndex === undefined) return;
    event.preventDefault();
    const next = options[nextIndex];
    if (!next) return;
    onChange(next.value);
    refs.current[nextIndex]?.focus();
  }

  return (
    <div className={`page-tabs ${className}`.trim()} role="tablist" aria-label={ariaLabel}>
      {options.map((option, index) => (
        <button
          key={option.value}
          ref={(element) => { refs.current[index] = element; }}
          id={`${idPrefix ?? id}-tab-${option.value}`}
          aria-controls={idPrefix ? `${idPrefix}-panel` : undefined}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          tabIndex={value === option.value ? 0 : -1}
          className={value === option.value ? 'is-active' : undefined}
          onClick={() => onChange(option.value)}
          onKeyDown={(event) => handleKeyDown(event, index)}
        >
          {option.icon && <option.icon size={15} aria-hidden="true" />}
          {option.label}
        </button>
      ))}
    </div>
  );
}
