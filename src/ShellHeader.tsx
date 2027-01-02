import { Building2, CheckCircle2, Menu, Search } from 'lucide-react';
import { useAuth } from './session/AuthProvider';

type Props = {
  collapsed: boolean;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onToggleSidebar: () => void;
};

export default function ShellHeader({ collapsed, searchValue, onSearchChange, onToggleSidebar }: Props) {
  const { status, user } = useAuth();
  const branchLabel = user?.branchNames?.[0] || (user?.hasAccessToAllBranches ? 'All Branches' : 'Main Branch');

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
        <Search size={17} strokeWidth={1.7} aria-hidden="true" />
        <input aria-label="Search navigation" placeholder="Search" value={searchValue} onChange={(event) => onSearchChange(event.target.value)} />
      </label>
      {status === 'authenticated' && user && (
        <div className="shell-header-controls">
          <div className="shell-header-branch" title={branchLabel}>
            <Building2 className="shell-header-branch-icon" size={17} strokeWidth={1.7} aria-hidden="true" />
            <div className="shell-header-branch-meta">
              <span className="shell-header-branch-name">{branchLabel}</span>
              <span className="shell-header-branch-status">
                <CheckCircle2 size={11} strokeWidth={2.2} aria-hidden="true" />
                Open
              </span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
