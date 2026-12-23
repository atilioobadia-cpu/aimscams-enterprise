import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { createPortal } from 'react-dom';
import type { SearchableOption } from './SearchableSelect';

type Props = {
  id?: string;
  ariaLabel: string;
  value: readonly string[];
  options: readonly SearchableOption[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
};

/** Searchable multi-value selector with the Frappe-style Select All and Clear All actions. */
export function SearchableMultiSelect({ id, ariaLabel, value, options, onChange, placeholder = 'Select values', disabled = false }: Props) {
  const generatedId = useId();
  const listId = `${id ?? generatedId}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const selected = new Set(value);
  const filtered = query.trim()
    ? options.filter((option) => option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()) || option.value.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
    : options;
  const selectedLabel = value.length === 0 ? placeholder : options.length > 0 && value.length === options.length ? 'All values' : `${value.length} selected`;

  useEffect(() => {
    if (!open || disabled) return;
    searchRef.current?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node) && !menuRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open, disabled]);

  useLayoutEffect(() => {
    if (!open) return;
    const position = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const dialog = rootRef.current?.closest('dialog');
      const dialogRect = dialog?.getBoundingClientRect();
      const topLimit = Math.max(8, (dialog?.querySelector<HTMLElement>('.client-preview-header')?.getBoundingClientRect().bottom ?? 0) + 6);
      const bottomLimit = Math.min(window.innerHeight - 8, (dialog?.querySelector<HTMLElement>('.client-preview-actions')?.getBoundingClientRect().top ?? window.innerHeight) - 6);
      const above = Math.max(0, rect.top - topLimit - 5);
      const below = Math.max(0, bottomLimit - rect.bottom - 5);
      const desired = Math.min(360, Math.max(160, options.length * 36 + 96));
      const openAbove = desired > below && above > below;
      const available = openAbove ? above : below;
      const top = openAbove ? rect.top - Math.min(desired, available) - 5 : rect.bottom + 5;
      setMenuStyle({ top: Math.max(topLimit, top) - (dialogRect?.top ?? 0), left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)) - (dialogRect?.left ?? 0), width: Math.max(rect.width, 280), maxHeight: Math.max(160, Math.min(desired, available)) });
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => { window.removeEventListener('resize', position); window.removeEventListener('scroll', position, true); };
  }, [open, options.length]);

  function updateSelection(next: Set<string>) {
    onChange([...value.filter((selectedValue) => !options.some((option) => option.value === selectedValue)), ...options.filter((option) => next.has(option.value)).map((option) => option.value)]);
  }

  function toggle(option: SearchableOption) {
    const next = new Set(selected);
    if (next.has(option.value)) next.delete(option.value);
    else next.add(option.value);
    updateSelection(next);
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      setQuery('');
      triggerRef.current?.focus();
    } else if (event.key === 'ArrowDown' && filtered.length) {
      event.preventDefault();
      const next = Math.min(activeIndex + 1, filtered.length - 1);
      setActiveIndex(next);
      optionRefs.current[next]?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'ArrowUp' && filtered.length) {
      event.preventDefault();
      const next = Math.max(activeIndex - 1, 0);
      setActiveIndex(next);
      optionRefs.current[next]?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Home' && filtered.length) {
      event.preventDefault(); setActiveIndex(0); optionRefs.current[0]?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'End' && filtered.length) {
      event.preventDefault(); const next = filtered.length - 1; setActiveIndex(next); optionRefs.current[next]?.scrollIntoView({ block: 'nearest' });
    } else if ((event.key === 'Enter' || event.key === ' ') && filtered[activeIndex]) {
      event.preventDefault(); toggle(filtered[activeIndex]);
    }
  }

  return (
    <div ref={rootRef} className="ui-searchable-multiselect">
      <button ref={triggerRef} id={id} type="button" className="ui-searchable-multiselect-trigger" disabled={disabled}
        aria-label={`${ariaLabel}: ${selectedLabel}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        onClick={() => { setQuery(''); setActiveIndex(0); setOpen((current) => !current); }}>
        <span>{selectedLabel}</span><ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (() => {
        const menu = (
          <div ref={menuRef} className="ui-searchable-multiselect-menu" style={menuStyle}
            onBlurCapture={(event) => {
              const nextTarget = event.relatedTarget as Node | null;
              if (nextTarget && !menuRef.current?.contains(nextTarget) && !rootRef.current?.contains(nextTarget)) {
                setOpen(false);
                setQuery('');
              }
            }}>
            <input ref={searchRef} type="search" className="ui-searchable-multiselect-search" value={query} placeholder="Search options"
              aria-label={`${ariaLabel} search`} aria-controls={listId} aria-activedescendant={filtered[activeIndex] ? `${listId}-${activeIndex}` : undefined}
              onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }} onKeyDown={handleSearchKeyDown} />
            <div id={listId} className="ui-searchable-multiselect-options" role="listbox" aria-label={ariaLabel} aria-multiselectable="true">
              {filtered.map((option, index) => (
                <div key={option.value} id={`${listId}-${index}`} ref={(node) => { optionRefs.current[index] = node; }} role="option" tabIndex={index === activeIndex ? 0 : -1}
                  aria-selected={selected.has(option.value)} className={`ui-searchable-multiselect-option${index === activeIndex ? ' is-active' : ''}`}
                  onMouseEnter={() => setActiveIndex(index)} onClick={() => { toggle(option); searchRef.current?.focus(); }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                      event.preventDefault();
                      const next = Math.max(0, Math.min(index + (event.key === 'ArrowDown' ? 1 : -1), filtered.length - 1));
                      setActiveIndex(next);
                      optionRefs.current[next]?.focus();
                    } else if (event.key === 'Home' || event.key === 'End') {
                      event.preventDefault();
                      const next = event.key === 'Home' ? 0 : filtered.length - 1;
                      setActiveIndex(next);
                      optionRefs.current[next]?.focus();
                    } else if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      toggle(option);
                    } else if (event.key === 'Escape') {
                      event.preventDefault();
                      setOpen(false);
                      setQuery('');
                      triggerRef.current?.focus();
                    }
                  }}>
                  <span>{option.label}</span>{selected.has(option.value) && <Check size={16} aria-hidden="true" />}
                </div>
              ))}
              {filtered.length === 0 && <div className="ui-searchable-multiselect-empty" role="status">No options found</div>}
            </div>
            <div className="ui-searchable-multiselect-actions">
              <button type="button" onClick={() => { const next = new Set(selected); filtered.forEach((option) => { next.add(option.value); }); updateSelection(next); searchRef.current?.focus(); }}>Select All</button>
              <button type="button" onClick={() => { onChange([]); searchRef.current?.focus(); }}>Clear All</button>
            </div>
          </div>
        );
        const portalTarget = rootRef.current?.closest('dialog') ?? document.body;
        return createPortal(menu, portalTarget);
      })()}
    </div>
  );
}
