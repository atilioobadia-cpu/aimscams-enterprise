import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { findRoute } from './routing/routes';
import { Link } from './routing/router';
import {
  isNavGroup,
  isNavTargetVisible,
  navigation,
  type NavTarget,
} from './routing/navigation';
import { useAuth } from './session/AuthProvider';
import ShellSidebarAccount from './ShellSidebarAccount';
import logo from './assets/mfsl_logo_systm.png';

// One icon wrapper for every navigation level. Keeps a single icon set, viewBox,
// stroke width and rendered size; no per-level overrides.
function NavIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="nav-icon" aria-hidden="true">
      <Icon strokeWidth={1.5} />
    </span>
  );
}

type ShellSidebarProps = {
  collapsed: boolean;
  currentPath: string;
  onToggle: () => void;
  onNavigate: () => void;
};

export default function ShellSidebar({ collapsed, currentPath, onToggle, onNavigate }: ShellSidebarProps) {
  const { can } = useAuth();
  const [expanded, setExpanded] = useState<string[]>([]);
  const asideRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  // Keep the current route visible when the nav list is taller than the sidebar.
  useEffect(() => {
    if (collapsed) return;
    const nav = navRef.current;
    // Resolve the row from the route so the effect re-runs on navigation and
    // both dependencies are real reads.
    const active = currentPath
      ? nav?.querySelector<HTMLElement>(`.shell-nav-item[href="${CSS.escape(currentPath)}"]`)
      : null;
    if (!nav || !active) return;
    const navBox = nav.getBoundingClientRect();
    const box = active.getBoundingClientRect();
    if (box.top < navBox.top || box.bottom > navBox.bottom) {
      nav.scrollTop += box.top - navBox.top - 8;
    }
  }, [collapsed, currentPath]);

  // A group that turns out to have no visible child (because of permissions)
  // is hidden entirely; parent groups themselves carry no permission.
  const visibleChildren = (children: readonly NavTarget[]) =>
    children.filter((child) => isNavTargetVisible(findRoute(child.path), can));

  function isExpanded(label: string) {
    return expanded.includes(label);
  }

  function toggleGroup(label: string) {
    if (collapsed) onToggle();
    setExpanded((current) => current.includes(label)
      ? current.filter((item) => item !== label)
      : [...current, label]);
  }

  function renderTarget(target: NavTarget, nested: boolean) {
    const active = target.path === currentPath;
    const className = nested ? 'shell-subitem' : 'shell-nav-item';

    return (
      <Link
        to={target.path}
        className={`${className}${nested ? '' : ' shell-nav-item--link'}${active ? ' is-active' : ''}`}
        title={target.label}
        aria-current={active ? 'page' : undefined}
        onClick={onNavigate}
      >
        <NavIcon icon={target.icon} />
        {nested
          ? <span className="shell-subitem-label">{target.label}</span>
          : !collapsed && <span className="shell-nav-label">{target.label}</span>}
        {!nested && collapsed && <span className="shell-sr-only">{target.label}</span>}
      </Link>
    );
  }

  return (
    <aside ref={asideRef} className={`shell-sidebar${collapsed ? ' is-collapsed' : ''}`}>
      <div className="shell-sidebar-brand" aria-label="Mafanikio">
        <img src={logo} alt="Mafanikio" />
      </div>
      <div className="shell-sidebar-navigation">
        <button
          type="button"
          className="sidebar-collapse-inline"
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          aria-expanded={!collapsed}
          aria-controls="shell-navigation"
          title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          onClick={onToggle}
        >
          {collapsed
            ? <ChevronRight size={15} aria-hidden="true" />
            : <ChevronLeft size={15} aria-hidden="true" />}
        </button>
        <nav id="shell-navigation" aria-label="Main navigation" ref={navRef}>
          <ul>
            {navigation.map((item) => {
              if (!isNavGroup(item)) {
                if (!isNavTargetVisible(findRoute(item.path), can)) return null;
                return <li key={item.label}>{renderTarget(item, false)}</li>;
              }

              const children = visibleChildren(item.children);
              if (children.length === 0) return null;
              const open = isExpanded(item.label);
              const groupActive = item.children.some((child) => child.path === currentPath);

              return (
                <li key={item.label}>
                  <button
                    type="button"
                    className={`shell-nav-item shell-nav-button${groupActive ? ' is-active' : ''}`}
                    aria-label={item.label}
                    aria-expanded={open}
                    title={item.label}
                    onClick={() => toggleGroup(item.label)}
                  >
                    <NavIcon icon={item.icon} />
                    {!collapsed && <span className="shell-nav-label">{item.label}</span>}
                    {!collapsed && (open
                      ? <ChevronUp className="shell-chevron" size={14} aria-hidden="true" />
                      : <ChevronDown className="shell-chevron" size={14} aria-hidden="true" />)}
                    {collapsed && <span className="shell-sr-only">{item.label}</span>}
                  </button>
                  {!collapsed && open && (
                    <ul className="shell-submenu">
                      {children.map((child) => (
                        <li key={child.path} className="shell-subitem-row">
                          {renderTarget(child, true)}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
      <div className="shell-sidebar-footer">
        <ShellSidebarAccount collapsed={collapsed} />
      </div>
    </aside>
  );
}
