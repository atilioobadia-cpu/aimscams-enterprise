import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { findRoute } from './routing/routes';
import { Link } from './routing/router';
import { isNavGroup, isNavTargetVisible, navigation, type NavItem, type NavTarget } from './routing/navigation';
import { useAuth } from './session/AuthProvider';
import ShellSidebarAccount from './ShellSidebarAccount';
import logo from './assets/mfsl_logo_systm.png';

function NavIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon className="shell-nav-icon" strokeWidth={1.7} aria-hidden="true" />;
}

type ShellSidebarProps = {
  collapsed: boolean;
  currentPath: string;
  searchValue: string;
  onToggle: () => void;
  onNavigate: () => void;
};

export default function ShellSidebar({ collapsed, currentPath, searchValue, onToggle, onNavigate }: ShellSidebarProps) {
  const { can } = useAuth();
  const navRef = useRef<HTMLElement>(null);
  const visibleItems = useMemo(() => navigation.filter((item) => {
    if (!isNavGroup(item)) return isNavTargetVisible(findRoute(item.path), can);
    return item.children.some((child) => isNavTargetVisible(findRoute(child.path), can));
  }), [can]);
  const routeGroup = visibleItems.find((item) => isNavGroup(item) && item.children.some((child) => child.path === currentPath));
  const [expanded, setExpanded] = useState<string[]>(() => routeGroup ? [routeGroup.label] : []);

  const routeGroupLabel = routeGroup?.label;
  useEffect(() => {
    if (routeGroupLabel) {
      setExpanded((current) => current.includes(routeGroupLabel) ? current : [...current, routeGroupLabel]);
    }
  }, [routeGroupLabel]);

  useEffect(() => {
    void collapsed;
    void currentPath;
    void expanded;
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    const navBox = nav.getBoundingClientRect();
    const box = active.getBoundingClientRect();
    if (box.top < navBox.top || box.bottom > navBox.bottom) nav.scrollTop += box.top - navBox.top - 8;
  }, [collapsed, currentPath, expanded]);

  const normalizedQuery = searchValue.trim().toLocaleLowerCase();
  const filteredItems: NavItem[] = [];
  for (const item of visibleItems) {
    if (!isNavGroup(item)) {
      if (item.label.toLocaleLowerCase().includes(normalizedQuery)) filteredItems.push(item);
      continue;
    }
    const children = item.children.filter((child) => isNavTargetVisible(findRoute(child.path), can));
    const matchingChildren = normalizedQuery
      ? children.filter((child) => child.label.toLocaleLowerCase().includes(normalizedQuery))
      : children;
    const groupMatches = item.label.toLocaleLowerCase().includes(normalizedQuery);
    if (normalizedQuery && !groupMatches && matchingChildren.length === 0) continue;
    filteredItems.push({ ...item, children: normalizedQuery && groupMatches ? children : matchingChildren });
  }

  function toggleGroup(label: string) {
    if (collapsed) onToggle();
    setExpanded((current) => current.includes(label)
      ? current.filter((item) => item !== label)
      : [...current, label]);
  }

  function renderTarget(target: NavTarget) {
    const active = target.path === currentPath;
    return (
      <Link
        to={target.path}
        className={`shell-nav-item shell-subitem${active ? ' is-active' : ''}`}
        title={target.label}
        aria-current={active ? 'page' : undefined}
        onClick={onNavigate}
      >
        <NavIcon icon={target.icon} />
        {!collapsed && <span className="shell-nav-label">{target.label}</span>}
        {collapsed && <span className="shell-sr-only">{target.label}</span>}
      </Link>
    );
  }

  return (
    <aside className={`shell-sidebar${collapsed ? ' is-collapsed' : ''}`}>
      <div className="shell-sidebar-brand">
        <img src={logo} alt="Mafanikio" />
      </div>

      <nav id="shell-navigation" aria-label="Main navigation" ref={navRef}>
        <ul className="shell-nav-list">
          {filteredItems.map((item) => {
            if (!isNavGroup(item)) {
              return <li key={item.path}>{renderTarget(item)}</li>;
            }
            const open = expanded.includes(item.label) || Boolean(normalizedQuery);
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
                  {!collapsed && <ChevronDown className={`shell-chevron${open ? ' is-open' : ''}`} size={15} aria-hidden="true" />}
                  {collapsed && <span className="shell-sr-only">{item.label}</span>}
                </button>
                <div
                  className={`shell-submenu-motion${!collapsed && open ? ' is-open' : ''}`}
                  aria-hidden={!open || collapsed}
                  inert={!open || collapsed}
                >
                  <div className="shell-submenu-motion-inner">
                    <ul className="shell-submenu">
                      {item.children.map((child) => <li key={child.path}>{renderTarget(child)}</li>)}
                    </ul>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {filteredItems.length === 0 && !collapsed && <p className="shell-nav-empty">No matching navigation items.</p>}
      </nav>
      <div className="shell-sidebar-footer"><ShellSidebarAccount collapsed={collapsed} /></div>
    </aside>
  );
}
