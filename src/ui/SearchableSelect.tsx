import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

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
  id?: string;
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
  id,
  'aria-label': ariaLabel,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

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
        if (open && filtered[highlightedIndex]) {
          onChange(filtered[highlightedIndex].value);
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
    onChange(option.value);
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  }

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          border: '1px solid var(--color-border-strong)',
          borderRadius: 'var(--radius)',
          background: 'var(--color-surface-3)',
          height: 'var(--control-height)',
          padding: '0 var(--space-2)',
          cursor: disabled ? 'not-allowed' : 'text',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label={ariaLabel}
          value={open ? query : (selectedOption?.label ?? '')}
          onChange={(e) => {
            setQuery(e.target.value);
            setHighlightedIndex(0);
            if (!open) setOpen(true);
          }}
          onFocus={() => {
            if (!disabled) {
              setOpen(true);
              setQuery('');
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          style={{
            border: 'none',
            background: 'transparent',
            color: 'var(--color-text)',
            fontSize: 'var(--font-size-small)',
            width: '100%',
            outline: 'none',
            cursor: disabled ? 'not-allowed' : 'text',
          }}
        />
        <span
          style={{
            color: 'var(--color-text-muted)',
            fontSize: '10px',
            marginLeft: 'var(--space-1)',
            pointerEvents: 'none',
          }}
        >
          â–¾
        </span>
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
                fontWeight: option.value === value ? 500 : 400,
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

      {open && filtered.length === 0 && query.trim() && (
        <div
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
          No records found
        </div>
      )}
    </div>
  );
}
