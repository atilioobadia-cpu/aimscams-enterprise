import type { ReactNode } from 'react';

type FilterBarProps = {
  children: ReactNode;
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
  actions?: ReactNode;
};

export function FilterBar({ children, onSubmit, actions }: FilterBarProps) {
  return (
    <form
      className="grid-toolbar ui-filter-bar"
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
    <label className="ui-field">
      <span className="visually-hidden">{label}</span>
      <input
        className="input"
        type="search"
        value={value}
        placeholder={placeholder ?? label}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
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
    <label className="ui-field">
      <span className="visually-hidden">{label}</span>
      <select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}
