import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Banknote, BarChart3, BookOpen, Box, Briefcase, Building2, ChevronDown, ChevronLeft,
  ChevronRight, ChevronUp, CircleCheck, CreditCard, FileText, Grid2X2, Home, Landmark,
  Library, Mail, MessageCircle, Package, PiggyBank, Receipt, RefreshCw, ScrollText,
  Settings, Shield, Upload, UserCog, UsersRound, Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type NavigationItem = {
  label: string;
  icon: LucideIcon;
  href?: string;
  children?: { label: string; icon: LucideIcon }[];
};

const navigation: NavigationItem[] = [
  { label: 'Dashboard', icon: Home, href: '/dashboard' },
  { label: 'Client', icon: UsersRound, href: '/clients' },
  { label: 'Accounts', icon: Briefcase, children: [
    { label: 'Applications', icon: FileText }, { label: 'Loans', icon: Landmark }, { label: 'Savings', icon: PiggyBank },
  ] },
  { label: 'Transactions', icon: Banknote, children: [
    { label: 'Teller', icon: CreditCard }, { label: 'Online', icon: RefreshCw }, { label: 'All', icon: Receipt },
  ] },
  { label: 'Accounting', icon: FileText, children: [
    { label: 'Chart of accounts', icon: Library }, { label: 'Entries', icon: FileText },
    { label: 'Ledger entries', icon: ScrollText }, { label: 'Asset types', icon: Box },
    { label: 'Fixed asset', icon: Building2 }, { label: 'Reports', icon: BarChart3 },
  ] },
  { label: 'Requests', icon: Mail },
  { label: 'Messages', icon: MessageCircle },
  { label: 'Campaigns', icon: Grid2X2, children: [
    { label: 'Run campaign', icon: RefreshCw }, { label: 'Active campaigns', icon: CircleCheck },
  ] },
  { label: 'Reports', icon: BarChart3, children: [
    { label: 'Loan', icon: BarChart3 }, { label: 'Savings', icon: PiggyBank },
    { label: 'Transactions', icon: Banknote }, { label: 'Client', icon: UsersRound },
    { label: 'MSP', icon: Shield }, { label: 'Statement', icon: FileText },
  ] },
  { label: 'Import', icon: Upload, children: [
    { label: 'Member', icon: FileText }, { label: 'Account', icon: Receipt }, { label: 'Transaction', icon: ScrollText },
  ] },
  { label: 'Business account', icon: Briefcase },
  { label: 'Settings', icon: Settings, children: [
    { label: 'General', icon: Settings }, { label: 'Accounting', icon: BookOpen },
    { label: 'Branches', icon: Building2 }, { label: 'Products', icon: Package },
    { label: 'Policies', icon: Shield }, { label: 'Auto debit', icon: RefreshCw },
    { label: 'Users', icon: UserCog }, { label: 'Roles', icon: ScrollText }, { label: 'Services', icon: Wrench },
  ] },
];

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

  function toggleGroup(label: string) {
    if (collapsed) onToggle();
    setExpanded((current) => current.includes(label)
      ? current.filter((item) => item !== label)
      : [...current, label]);
  }

  return (
    <aside ref={asideRef} className={`shell-sidebar${collapsed ? ' is-collapsed' : ''}`}>
      <nav id="shell-navigation" aria-label="Main navigation" ref={navRef}>
        <ul>
          {navigation.map(({ label, icon, href, children }) => {
            const hasChildren = Boolean(children);
            const isExpanded = expanded.includes(label);
            const isActive = Boolean(href) && href === currentPath;
            return (
              <li key={label}>
                {hasChildren ? (
                  <button
                    type="button"
                    className="shell-nav-item shell-nav-button"
                    aria-label={label}
                    aria-expanded={isExpanded}
                    title={label}
                    onClick={() => toggleGroup(label)}
                  >
                    <NavIcon icon={icon} />
                    {!collapsed && <span className="shell-nav-label">{label}</span>}
                    {!collapsed && (isExpanded
                      ? <ChevronUp className="shell-chevron" size={14} aria-hidden="true" />
                      : <ChevronDown className="shell-chevron" size={14} aria-hidden="true" />)}
                    {collapsed && <span className="shell-sr-only">{label}</span>}
                  </button>
                ) : href ? (
                  <a
                    className={`shell-nav-item${isActive ? ' is-active' : ''}`}
                    href={href}
                    title={label}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <NavIcon icon={icon} />
                    {!collapsed && <span className="shell-nav-label">{label}</span>}
                    {collapsed && <span className="shell-sr-only">{label}</span>}
                  </a>
                ) : (
                  <div className="shell-nav-item is-unavailable" title={`${label} — not available`}>
                    <NavIcon icon={icon} />
                    {!collapsed && <span className="shell-nav-label">{label}</span>}
                    {collapsed && <span className="shell-sr-only">{label} — not available</span>}
                  </div>
                )}
                {!collapsed && children && isExpanded && (
                  <ul className="shell-submenu">
                    {children.map(({ label: child, icon: childIcon }) => (
                      <li key={child} className="shell-subitem" title={`${child} — not available`}>
                        <NavIcon icon={childIcon} />
                        <span className="shell-subitem-label">{child}</span>
                        <span className="shell-subitem-status">Unavailable</span>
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
