import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { PopupSelect } from './PopupSelect';

type FilterBarProps = {
  children: ReactNode;
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
  actions?: ReactNode;
  className?: string;
};

export function FilterBar({ children, onSubmit, actions, className }: FilterBarProps) {
  return (
    <form
      className={`grid-toolbar ui-filter-bar${className ? ` ${className}` : ''}`}
      aria-label="Filters"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.(event);
      }}
    >
      <div className="grid-filters">{children}</div>
      {actions && <div className="ui-filter-actions">{actions}</div>}
    </form>
  );
}

type SearchInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

export function SearchInput({ label, value, onChange, placeholder }: SearchInputProps) {
  return (
    <div className="ui-field">
      <span className="visually-hidden">{label}</span>
      <span className="ui-search-input">
        <Search size={16} aria-hidden="true" />
        <input
          className="input"
          type="search"
          aria-label={label}
          value={value}
          placeholder={placeholder ?? label}
          onChange={(event) => onChange(event.target.value)}
        />
      </span>
    </div>
  );
}

type SelectFilterProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
};

export function SelectFilter({ label, value, onChange, options }: SelectFilterProps) {
  return (
    <div className="ui-field">
      <span className="visually-hidden">{label}</span>
      <PopupSelect ariaLabel={label} label={label} value={value} onChange={onChange} options={options} />
    </div>
  );
}
