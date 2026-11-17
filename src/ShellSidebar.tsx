import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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

// One icon wrapper for every navigation level. Keeps a single icon set, viewBox,
// stroke width and rendered size; no per-level overrides.
function NavIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="nav-icon" aria-hidden="true">
      <Icon strokeWidth={2} />
    </span>
  );
}

type ShellSidebarProps = {
  collapsed: boolean;
  currentPath: string;
  onToggle: () => void;
};

export default function ShellSidebar({ collapsed, currentPath, onToggle }: ShellSidebarProps) {
  const { can } = useAuth();
  const [expanded, setExpanded] = useState<string[]>([]);
  const asideRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [edge, setEdge] = useState(0);

  // Track the sidebar's actual right edge so the floating collapse bubble stays
  // centred on it when the sidebar animates, collapses or the viewport resizes.
  useLayoutEffect(() => {
    const element = asideRef.current;
    if (!element) return;
    const update = () => setEdge(element.getBoundingClientRect().right);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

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
    const route = findRoute(target.path);
    const active = target.path === currentPath;
    const ready = route?.status === 'ready';
    const className = nested ? 'shell-subitem' : 'shell-nav-item';

    if (ready) {
      return (
        <Link
          to={target.path}
          className={`${className}${nested ? '' : ' shell-nav-item--link'}${active ? ' is-active' : ''}`}
          title={target.label}
          aria-current={active ? 'page' : undefined}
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
      <div className={`${className} is-unavailable`} title={`${target.label} — not available`}>
        <NavIcon icon={target.icon} />
        {nested ? (
          <>
            <span className="shell-subitem-label">{target.label}</span>
            <span className="shell-subitem-status">Unavailable</span>
          </>
        ) : (
          <>
            {!collapsed && <span className="shell-nav-label">{target.label}</span>}
            {collapsed && <span className="shell-sr-only">{target.label} — not available</span>}
          </>
        )}
      </div>
    );
  }

  return (
    <aside ref={asideRef} className={`shell-sidebar${collapsed ? ' is-collapsed' : ''}`}>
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
      <div className="shell-sidebar-footer">{collapsed ? 'A' : 'AIMSCAMS Enterprise'}</div>
      <button
        type="button"
        className="sidebar-collapse"
        style={{ left: `${edge}px` }}
        aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
        aria-expanded={!collapsed}
        aria-controls="shell-navigation"
        title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
        onClick={onToggle}
      >
        {collapsed
          ? <ChevronRight size={16} aria-hidden="true" />
          : <ChevronLeft size={16} aria-hidden="true" />}
      </button>
    </aside>
  );
}
