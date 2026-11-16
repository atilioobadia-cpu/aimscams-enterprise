import { useState } from 'react';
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

type ShellSidebarProps = {
  collapsed: boolean;
  onToggle: () => void;
};

export default function ShellSidebar({ collapsed, onToggle }: ShellSidebarProps) {
  const [expanded, setExpanded] = useState<string[]>([]);

  function toggleGroup(label: string) {
    if (collapsed) onToggle();
    setExpanded((current) => current.includes(label)
      ? current.filter((item) => item !== label)
      : [...current, label]);
  }

  return (
    <aside className={`shell-sidebar${collapsed ? ' is-collapsed' : ''}`}>
      <div className="shell-sidebar-title">
        {!collapsed && <span>Navigation</span>}
        <button
          type="button"
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          aria-expanded={!collapsed}
          aria-controls="shell-navigation"
          onClick={onToggle}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
      <nav id="shell-navigation" aria-label="Main navigation">
        <ul>
          {navigation.map(({ label, icon: Icon, href, children }) => {
            const hasChildren = Boolean(children);
            const isExpanded = expanded.includes(label);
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
                    <Icon className="shell-nav-icon" size={16} strokeWidth={1.8} aria-hidden="true" />
                    {!collapsed && (
                      <>
                        <span>{label}</span>
                        {isExpanded ? <ChevronUp className="shell-chevron" size={14} /> : <ChevronDown className="shell-chevron" size={14} />}
                      </>
                    )}
                    {collapsed && <span className="shell-sr-only">{label}</span>}
                  </button>
                ) : href ? (
                  <a
                    className={`shell-nav-item${label === 'Dashboard' ? ' is-active' : ''}`}
                    href={href}
                    title={label}
                    aria-current={label === 'Dashboard' ? 'page' : undefined}
                  >
                    <Icon className="shell-nav-icon" size={16} strokeWidth={1.8} aria-hidden="true" />
                    {!collapsed && <span>{label}</span>}
                    {collapsed && <span className="shell-sr-only">{label}</span>}
                  </a>
                ) : (
                  <div className="shell-nav-item is-unavailable" title={`${label} — not available`}>
                    <Icon className="shell-nav-icon" size={16} strokeWidth={1.8} aria-hidden="true" />
                    {!collapsed && <span>{label}</span>}
                    {collapsed && <span className="shell-sr-only">{label} — not available</span>}
                  </div>
                )}
                {!collapsed && children && isExpanded && (
                  <ul className="shell-submenu">
                    {children.map(({ label: child, icon: ChildIcon }) => (
                      <li key={child} className="shell-subitem" title="Not available">
                        <ChildIcon size={15} strokeWidth={1.8} aria-hidden="true" />
                        <span>{child}</span>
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
    </aside>
  );
}