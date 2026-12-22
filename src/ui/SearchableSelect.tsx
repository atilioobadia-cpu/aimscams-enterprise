import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';

export type SearchableOption = {
  value: string;
  label: string;
};

type SearchableSelectProps = {
  options: SearchableOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  filterOnly?: boolean;
  emptyMessage?: string;
  id?: string;
  name?: string;
  className?: string;
  fallbackLabel?: string;
  compact?: boolean;
  'aria-label'?: string;
};

/**
 * Searchable combobox: type to filter options, click to select.
 * Matches the Wakandi "Select or type to search" pattern.
 */
export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Select or type to search',
  disabled = false,
  filterOnly = false,
  emptyMessage,
  id,
  name,
  className,
  fallbackLabel = '',
  compact = false,
  'aria-label': ariaLabel,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const displayValue = selectedOption?.label ?? fallbackLabel;

  const filtered = query.trim()
    ? options.filter((opt) =>
        opt.label.toLowerCase().includes(query.toLowerCase()) ||
        opt.value.toLowerCase().includes(query.toLowerCase()),
      )
    : options;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);


  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!open) {
          setOpen(true);
        } else {
          setHighlightedIndex((prev) => Math.min(prev + 1, filtered.length - 1));
        }
        break;
      case 'ArrowUp':
        event.preventDefault();
        setHighlightedIndex((prev) => Math.max(prev - 1, 0));
        break;
      case 'Enter':
        event.preventDefault();
        if (open && !filterOnly && filtered[highlightedIndex]) {
          onChange(filtered[highlightedIndex].value);
        }
        if (open) {
          setOpen(false);
          setQuery('');
        }
        break;
      case 'Escape':
        event.preventDefault();
        setOpen(false);
        setQuery('');
        break;
      default:
        break;
    }
  }

  function handleSelect(option: SearchableOption) {
    if (filterOnly) return;
    onChange(option.value);
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  }

  return (
    <div ref={containerRef} className={className} data-unavailable={filterOnly ? 'true' : undefined} style={{ position: 'relative', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          border: compact ? '0' : `1px ${filterOnly ? 'dashed' : 'solid'} var(--color-border-strong)`,
          borderRadius: compact ? '0' : 'var(--radius)',
          background: compact ? 'var(--policy-inline-background, transparent)' : 'var(--color-surface-3)',
          height: compact ? 'var(--grid-row-height)' : 'var(--control-height)',
          padding: compact ? '0 var(--space-3)' : '0 var(--space-2)',
          cursor: disabled ? 'not-allowed' : 'text',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <input
          ref={inputRef}
          id={id}
          name={name}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label={ariaLabel}
          value={open ? query : displayValue}
          onChange={(e) => {
            setQuery(e.target.value);
            setHighlightedIndex(0);
            if (!open) setOpen(true);
          }}
          onFocus={() => {
            if (!disabled) {
              setQuery('');
              setOpen(true);
            }
          }}
          onBlur={(event) => {
            if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
              setOpen(false);
              setQuery('');
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={open && displayValue ? displayValue : placeholder}
          disabled={disabled}
          style={{
            border: 'none',
            background: 'transparent',
            color: 'var(--color-text)',
            fontSize: compact ? 'var(--font-size-base)' : 'var(--font-size-small)',
            height: compact ? 'var(--grid-row-height)' : undefined,
            padding: compact ? '0' : undefined,
            width: '100%',
            cursor: disabled ? 'not-allowed' : 'text',
          }}
        />
        <ChevronDown size={16} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--color-text-muted)', pointerEvents: 'none' }} />
      </div>

      {open && filtered.length > 0 && (
        <ul
          ref={listRef}
                    style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 50,
            maxHeight: 200,
            overflowY: 'auto',
            margin: 0,
            padding: 0,
            listStyle: 'none',
            border: '1px solid var(--color-border-strong)',
            borderTop: 'none',
            borderRadius: '0 0 var(--radius) var(--radius)',
            background: 'var(--color-surface-2)',
            boxShadow: 'var(--shadow-menu)',
          }}
        >
          {filtered.map((option, index) => (
            <li
              key={option.value}
                                          style={{
                padding: 'var(--space-2) var(--space-3)',
                cursor: 'pointer',
                fontSize: 'var(--font-size-small)',
                background: index === highlightedIndex ? 'var(--color-hover)' : 'transparent',
                color: option.value === value ? 'var(--color-blue)' : 'var(--color-text)',
                fontWeight: option.value === value ? 500 : 420,
              }}
              onMouseEnter={() => setHighlightedIndex(index)}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(option);
              }}
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}

      {open && filtered.length === 0 && (query.trim().length > 0 || options.length === 0) && (
        <div
          role="status"
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 50,
            padding: 'var(--space-2) var(--space-3)',
            border: '1px solid var(--color-border-strong)',
            borderTop: 'none',
            borderRadius: '0 0 var(--radius) var(--radius)',
            background: 'var(--color-surface-2)',
            color: 'var(--color-text-muted)',
            fontSize: 'var(--font-size-small)',
          }}
        >
          {emptyMessage ?? (options.length === 0 ? 'Unavailable' : 'No options')}
        </div>
      )}
    </div>
  );
}
