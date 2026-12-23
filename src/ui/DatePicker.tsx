import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDate } from './format';
import './date-picker.css';

type Props = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  id?: string;
  name?: string;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  monthYearSelection?: boolean;
};

const monthOptions = Array.from({ length: 12 }, (_, month) => ({
  value: String(month),
  label: new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(2020, month, 1)),
}));
const yearOptions = Array.from({ length: 401 }, (_, index) => {
  const year = 1800 + index;
  return { value: String(year), label: String(year) };
});

const isoDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function parseDate(value: string | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

function dateOnly(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function DatePicker({
  value,
  defaultValue = '',
  onChange,
  id,
  name,
  className,
  placeholder = 'dd mmm yyyy',
  ariaLabel,
  required = false,
  disabled = false,
  min,
  max,
  monthYearSelection = true,
}: Props) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const initial = parseDate(value ?? defaultValue) ?? new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });
  const [position, setPosition] = useState({ left: 8, top: 8 });
  const [filterLabel, setFilterLabel] = useState('');
  useLayoutEffect(() => {
    const field = triggerRef.current?.closest<HTMLElement>('.accounts-filter-date, .report-filter-field-block, .dashboard-filter-field');
    const labelText = field?.querySelector<HTMLElement>(':scope > span')?.textContent?.trim();
    if (labelText) setFilterLabel(labelText);
  }, []);
  const currentValue = value ?? internalValue;
  const selected = parseDate(currentValue);
  const today = dateOnly(new Date());
  const minimum = parseDate(min);
  const maximum = parseDate(max);
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const dayCount = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const rowCount = Math.ceil((firstDay.getDay() + dayCount) / 7);
  const calendarHeight = 142 + rowCount * 37;
  const gridStart = new Date(month.getFullYear(), month.getMonth(), 1 - firstDay.getDay());
  const dates = Array.from({ length: rowCount * 7 }, (_, index) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index));
  const monthLabel = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(month);
  const displayValue = selected ? formatDate(selected) : (filterLabel || placeholder);

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(320, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const below = rect.bottom + 6;
    const above = rect.top - calendarHeight - 6;
    const top = below + calendarHeight <= window.innerHeight - 8
      ? below
      : above >= 8
        ? above
        : Math.max(8, window.innerHeight - calendarHeight - 8);
    setPosition({ left, top });
  }, [calendarHeight]);

  useEffect(() => {
    if (!open) return;
    if (!popupRef.current?.matches(':popover-open')) popupRef.current?.showPopover();
    updatePosition();
    const onOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !popupRef.current?.contains(target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onOutsidePointer);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('pointerdown', onOutsidePointer);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  function chooseDate(date: Date) {
    const nextValue = isoDate(date);
    if (value === undefined) setInternalValue(nextValue);
    onChange?.(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function toggleOpen() {
    if (disabled) return;
    if (!open) {
      const initial = selected ?? today;
      setMonth(new Date(initial.getFullYear(), initial.getMonth(), 1));
      setOpen(true);
    } else setOpen(false);
  }

  function moveMonth(offset: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }

  function handleDayKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, date: Date) {
    const offset = event.key === 'ArrowLeft' ? -1
      : event.key === 'ArrowRight' ? 1
        : event.key === 'ArrowUp' ? -7
          : event.key === 'ArrowDown' ? 7
            : event.key === 'Home' ? -date.getDay()
              : event.key === 'End' ? 6 - date.getDay()
                : event.key === 'PageUp' ? -30
                  : event.key === 'PageDown' ? 30
                    : null;
    if (offset === null) return;
    event.preventDefault();
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
    setMonth(new Date(next.getFullYear(), next.getMonth(), 1));
    window.requestAnimationFrame(() => popupRef.current?.querySelector<HTMLButtonElement>(`[data-date="${isoDate(next)}"]`)?.focus());
  }

  return (
    <span className={`ui-date-picker${className ? ` ${className}` : ''}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="ui-date-picker-trigger"
        role="combobox"
        aria-label={ariaLabel ?? filterLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={toggleOpen}
      >
        <span className={selected ? 'ui-date-picker-value' : 'ui-date-picker-placeholder'}>{displayValue}</span>
        <CalendarDays size={16} aria-hidden="true" />
      </button>
      {name && <input type="hidden" name={name} value={currentValue} />}
      {open && (
        <div
          ref={popupRef}
          className="ui-date-picker-popover"
          popover="manual"
          role="dialog"
          aria-label={`Choose date, ${monthLabel}`}
          style={{ left: position.left, top: position.top }}
        >
          <div className="ui-date-picker-heading">
            <button type="button" className="ui-date-picker-nav" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={17} /></button>
            {monthYearSelection ? (
              <div className="ui-date-picker-month-year">
                <select
                  aria-label="Calendar month"
                  className="ui-date-picker-month-select"
                  value={String(month.getMonth())}
                  onChange={(event) => setMonth((current) => new Date(current.getFullYear(), Number(event.target.value), 1))}
                >
                  {monthOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <select
                  aria-label="Calendar year"
                  className="ui-date-picker-year-select"
                  value={String(month.getFullYear())}
                  onChange={(event) => setMonth((current) => new Date(Number(event.target.value), current.getMonth(), 1))}
                >
                  {yearOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </div>
            ) : <strong aria-live="polite">{monthLabel}</strong>}
            <button type="button" className="ui-date-picker-nav" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={17} /></button>
          </div>
          <div className="ui-date-picker-weekdays" aria-hidden="true">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="ui-date-picker-days">
            {dates.map((date) => {
              const iso = isoDate(date);
              const isOutside = date.getMonth() !== month.getMonth();
              const isSelected = selected ? isoDate(selected) === iso : false;
              const isToday = isoDate(today) === iso;
              const isDisabled = (minimum !== null && minimum !== undefined && dateOnly(date) < dateOnly(minimum))
                || (maximum !== null && maximum !== undefined && dateOnly(date) > dateOnly(maximum));
              return (
                <button
                  key={iso}
                  type="button"
                  className={`ui-date-picker-day${isOutside ? ' is-outside' : ''}${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
                  aria-label={`${new Intl.DateTimeFormat('en', { dateStyle: 'full' }).format(date)}${isSelected ? ', selected' : ''}`}
                  aria-current={isToday ? 'date' : undefined}
                  disabled={isDisabled}
                  tabIndex={isSelected || (!selected && isToday) ? 0 : -1}
                  data-date={iso}
                  onKeyDown={(event) => handleDayKeyDown(event, date)}
                  onClick={() => chooseDate(date)}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
          <div className="ui-date-picker-footer">
            <button type="button" className="ui-date-picker-text-action" onClick={() => chooseDate(today)}>Today</button>
            <button type="button" className="ui-date-picker-text-action" onClick={() => { if (value === undefined) setInternalValue(''); onChange?.(''); setOpen(false); }}>Clear</button>
          </div>
        </div>
      )}
    </span>
  );
}
