import { Menu, Search } from 'lucide-react';

type Props = {
  collapsed: boolean;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onToggleSidebar: () => void;
};

export default function ShellHeader({ collapsed, searchValue, onSearchChange, onToggleSidebar }: Props) {
  return (
    <header className="shell-header">
      <div className="shell-header-start">
        <button
          type="button"
          className="shell-header-nav-toggle"
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          aria-expanded={!collapsed}
          aria-controls="shell-navigation"
          onClick={onToggleSidebar}
        >
          <Menu size={19} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
      <label className="shell-header-search">
        <Search size={18} strokeWidth={1.7} aria-hidden="true" />
        <input aria-label="Search navigation" placeholder="Search" value={searchValue} onChange={(event) => onSearchChange(event.target.value)} />
      </label>
    </header>
  );
}
