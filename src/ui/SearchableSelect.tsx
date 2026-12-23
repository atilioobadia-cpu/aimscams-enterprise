import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';

export type SearchableOption = { value: string; label: string };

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

/** Searchable single-value selector with keyboard navigation and an unclipped popup. */
export function SearchableSelect({
  options, value, onChange, placeholder = 'Select or type to search', disabled = false,
  filterOnly = false, emptyMessage, id, name, className, fallbackLabel = '', compact = false,
  'aria-label': ariaLabel,
}: SearchableSelectProps) {
  const generatedId = useId();
  const listId = `${id ?? generatedId}-options`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [popupStyle, setPopupStyle] = useState<CSSProperties>();
  const containerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value);
  const displayValue = selectedOption?.label ?? fallbackLabel;
  const filtered = query.trim()
    ? options.filter((option) => option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()) || option.value.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
    : options;

  useLayoutEffect(() => {
    if (!open) return;
    const positionPopup = () => {
      const rect = inputRef.current?.getBoundingClientRect();
      if (!rect) return;
      const dialog = containerRef.current?.closest('dialog');
      const dialogRect = dialog?.getBoundingClientRect();
      const topLimit = Math.max(8, (dialog?.querySelector<HTMLElement>('.client-preview-header')?.getBoundingClientRect().bottom ?? 0) + 6);
      const bottomLimit = Math.min(window.innerHeight - 8, (dialog?.querySelector<HTMLElement>('.client-preview-actions')?.getBoundingClientRect().top ?? window.innerHeight) - 6);
      const desiredHeight = Math.min(240, Math.max(42, Math.min(filtered.length, 6) * 36 + 8));
      const aboveSpace = Math.max(0, rect.top - topLimit - 5);
      const belowSpace = Math.max(0, bottomLimit - rect.bottom - 5);
      const openAbove = desiredHeight > belowSpace && aboveSpace > belowSpace;
      const availableSpace = openAbove ? aboveSpace : belowSpace;
      const top = openAbove ? rect.top - Math.min(desiredHeight, availableSpace) - 5 : rect.bottom + 5;
      setPopupStyle({ top: Math.max(topLimit, top) - (dialogRect?.top ?? 0), left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)) - (dialogRect?.left ?? 0), width: rect.width, maxHeight: Math.max(42, Math.min(desiredHeight, availableSpace)) });
    };
    positionPopup();
    window.addEventListener('resize', positionPopup);
    window.addEventListener('scroll', positionPopup, true);
    return () => { window.removeEventListener('resize', positionPopup); window.removeEventListener('scroll', positionPopup, true); };
  }, [open, filtered.length]);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node) && !popupRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault(); setOpen(true); setHighlightedIndex((previous) => Math.min(previous + (open ? 1 : 0), Math.max(0, filtered.length - 1)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault(); setOpen(true); setHighlightedIndex((previous) => open ? Math.max(previous - 1, 0) : Math.max(filtered.length - 1, 0));
    } else if (event.key === 'Home' && open && filtered.length > 0) {
      event.preventDefault(); setHighlightedIndex(0);
    } else if (event.key === 'End' && open && filtered.length > 0) {
      event.preventDefault(); setHighlightedIndex(filtered.length - 1);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault(); const option = filtered[highlightedIndex]; if (option && !filterOnly) handleSelect(option);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault(); setOpen(false); setQuery('');
    } else if (event.key === 'Tab') {
      setOpen(false); setQuery('');
    }
  }

  function handleSelect(option: SearchableOption) {
    if (filterOnly) return;
    onChange(option.value); setOpen(false); setQuery(''); inputRef.current?.blur();
  }

  return (
    <div ref={containerRef} className={className} data-unavailable={filterOnly ? 'true' : undefined} style={{ position: 'relative', width: '100%' }}>
      <div className={`ui-searchable-select-control${open ? ' is-open' : ''}${compact ? ' is-compact' : ''}${disabled ? ' is-disabled' : ''}`}>
        <input ref={inputRef} id={id} name={name} type="text" role="combobox" aria-autocomplete="list" aria-expanded={open}
          aria-haspopup="listbox" aria-controls={open ? listId : undefined}
          aria-activedescendant={open && filtered[highlightedIndex] ? `${listId}-${highlightedIndex}` : undefined}
          aria-label={ariaLabel} value={open ? query : displayValue}
          onChange={(event) => { setQuery(event.target.value); setHighlightedIndex(0); if (!open) setOpen(true); }}
          onFocus={() => { if (!disabled) { setQuery(''); setHighlightedIndex(0); setOpen(true); } }}
          onBlur={(event) => { if (!popupRef.current?.contains(event.relatedTarget as Node | null)) { setOpen(false); setQuery(''); } }}
          onKeyDown={handleKeyDown} placeholder={open && displayValue ? displayValue : placeholder} disabled={disabled} />
        <ChevronDown size={16} aria-hidden="true" />
      </div>
      {open && (() => {
        const popup = (
          <div ref={popupRef} className="ui-searchable-select-popup" style={popupStyle}>
            {filtered.length > 0 ? (
              <div ref={listRef} id={listId} role="listbox" aria-label={`${ariaLabel ?? 'Options'} choices`} className="ui-searchable-select-menu">
                {filtered.map((option, index) => (
                  <div key={option.value} id={`${listId}-${index}`} role="option" tabIndex={-1} aria-selected={option.value === value}
                    className={`ui-searchable-select-option${index === highlightedIndex ? ' is-highlighted' : ''}${option.value === value ? ' is-selected' : ''}`}
                    onMouseEnter={() => setHighlightedIndex(index)} onPointerDown={(event) => { event.preventDefault(); handleSelect(option); }}>
                    {option.label}
                  </div>
                ))}
              </div>
            ) : (query.trim().length > 0 || options.length === 0) ? (
              <div role="status" className="ui-searchable-select-empty">{emptyMessage ?? (options.length === 0 ? 'Unavailable' : 'No options')}</div>
            ) : null}
          </div>
        );
        return createPortal(popup, containerRef.current?.closest('dialog') ?? document.body);
      })()}
    </div>
  );
}
