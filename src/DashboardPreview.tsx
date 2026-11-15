import { useState } from 'react';
import {
  Banknote, BarChart3, BookOpen, Box, Briefcase, Building2, ChevronDown, ChevronLeft,
  ChevronRight, ChevronUp, CircleCheck, CreditCard, FileText, Grid2X2, Home, Landmark,
  Library, Mail, MessageCircle, Package, PiggyBank, Receipt, RefreshCw, ScrollText,
  Settings, Shield, Upload, UserCog, UsersRound, Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import logo from './assets/mfsl_logo.png';
import './dashboard-preview.css';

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

const views = ['Overview', 'Members', 'Loans'] as const;
type View = (typeof views)[number];

const dashboardContent: Record<View, { metrics: string[]; panels: string[] }> = {
  Overview: {
    metrics: ['Total members', 'Outstanding loan principal', 'Principal in arrears', 'Clients in arrears'],
    panels: ['Funds', 'Savings, shares and loans', 'Portfolio at risk'],
  },
  Members: {
    metrics: ['Active members', 'New members this month', 'Growth rate', 'Churn rate', 'Active youth members', 'Inactive over 90 days', 'Average savings', 'With active loans'],
    panels: ['Members growth (cumulative)', 'New vs recurring members', 'Registered users over time', 'Churned users over time', 'Churned members by gender'],
  },
  Loans: {
    metrics: ['Loans disbursed', 'Amount disbursed', 'Total defaults'],
    panels: ['Disbursements by product', 'Loan application stages', 'Loans transactions amount', 'Loan product insights', 'Loan portfolio at risk summary', 'Loan loss ratios', 'Loan guarantor exposure'],
  },
};

export default function DashboardPreview() {
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 600px)').matches);
  const [view, setView] = useState<View>('Overview');
  const [expanded, setExpanded] = useState<string[]>([]);

  function toggleGroup(label: string) {
    if (collapsed) setCollapsed(false);
    setExpanded((current) => current.includes(label) ? current.filter((item) => item !== label) : [...current, label]);
  }

  return (
    <div className="shell-preview">
      <header className="shell-header">
        <img src={logo} alt="MFSL" />
        <div className="shell-brand">
          <strong>AIMSCAMS Enterprise</strong>
          <span>Application shell preview</span>
        </div>
        <div className="shell-header-controls">
          <span className="shell-language">
            <svg width="30" height="20" viewBox="0 0 30 20" role="img" aria-label="Tanzania">
              <rect width="30" height="20" fill="#00a3dd" />
              <path d="M0 0H30L0 20Z" fill="#1eb53a" />
              <path d="M-2 21.33L32 -1.33" stroke="#fcd116" strokeWidth="8" />
              <path d="M-2 21.33L32 -1.33" stroke="#000" strokeWidth="5.4" />
            </svg>
            English
          </span>
          <span className="shell-branch"><Building2 size={16} aria-hidden="true" /><span>Branch<br /><small>Not connected</small></span></span>
          <a href="/access"><span className="shell-avatar"><UserCog size={17} aria-hidden="true" /></span> Staff sign in</a>
        </div>
      </header>
      <div className="shell-layout">
        <aside className={`shell-sidebar${collapsed ? ' is-collapsed' : ''}`}>
          <div className="shell-sidebar-title">
            {!collapsed && <span>Navigation</span>}
            <button
              type="button"
              aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
              aria-expanded={!collapsed}
              aria-controls="shell-navigation"
              onClick={() => setCollapsed((previous) => !previous)}
            >
              {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>
          <nav id="shell-navigation" aria-label="Main navigation">
            {navigation.map(({ label, icon: Icon, href, children }) => (
              <div key={label}>
                {children ? (
                  <button className="shell-nav-item shell-nav-button" type="button" aria-label={label}
                    aria-expanded={expanded.includes(label)} onClick={() => toggleGroup(label)} title={label}>
                    <Icon className="shell-nav-icon" size={16} strokeWidth={1.8} aria-hidden="true" />
                    {!collapsed && <><span>{label}</span>{expanded.includes(label) ? <ChevronUp className="shell-chevron" size={14} /> : <ChevronDown className="shell-chevron" size={14} />}</>}
                  </button>
                ) : href ? (
                  <a className={`shell-nav-item${label === 'Dashboard' ? ' is-active' : ''}`} href={href} aria-label={label === 'Client' ? 'Client preview' : label} title={label}>
                    <Icon className="shell-nav-icon" size={16} strokeWidth={1.8} aria-hidden="true" />
                    {!collapsed && <span>{label}</span>}
                  </a>
                ) : (
                  <div className="shell-nav-item is-unavailable" title={`${label} — not available`}>
                    <Icon className="shell-nav-icon" size={16} strokeWidth={1.8} aria-hidden="true" />
                    {!collapsed && <span>{label}</span>}
                    <span className="shell-sr-only">{collapsed ? `${label} — not available` : ' — not available'}</span>
                  </div>
                )}
                {!collapsed && children && expanded.includes(label) && (
                  <ul className="shell-submenu">
                    {children.map(({ label: child, icon: ChildIcon }) => (
                      <li key={child} className="shell-subitem" title="Not available">
                        <ChildIcon size={15} strokeWidth={1.8} aria-hidden="true" />
                        <span>{child}</span><span className="shell-subitem-status">Unavailable</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </nav>
          <div className="shell-sidebar-footer">{collapsed ? 'A' : 'AIMSCAMS Enterprise'}</div>
        </aside>
        <main className="shell-main">
          <div className="shell-breadcrumb">Home <span>›</span> Dashboard</div>
          <div className="shell-heading">
            <div><p>Workspace preview</p><h1>Dashboard</h1></div>
            <span>Not connected</span>
          </div>
          <section className="shell-panel" aria-labelledby="dashboard-title">
            <div className="shell-panel-header"><h2 id="dashboard-title">Dashboard</h2></div>
            <div className="shell-tabs">
              {views.map((item) => (
                <button key={item} type="button" aria-pressed={view === item} onClick={() => setView(item)}>{item}</button>
              ))}
            </div>
            <div className="dashboard-content">
              <div className="dashboard-notice">
                <strong>{view} data is unavailable</strong>
                <p>This preview does not display live figures. Secure, authorized reporting is not connected yet.</p>
              </div>
              {view !== 'Overview' && (
                <div className="dashboard-filters">
                  {['Branch', 'Gender', 'Age', 'Client type', 'Product', 'Date'].map((filter) => (
                    <button type="button" key={filter} disabled title="Reporting is not connected">{filter} <ChevronDown size={14} aria-hidden="true" /></button>
                  ))}
                </div>
              )}
              <div className="dashboard-metrics">
                {dashboardContent[view].metrics.map((label) => (
                  <div className="dashboard-metric" key={label}><span>{label}</span><strong>Unavailable</strong></div>
                ))}
              </div>
              <div className="dashboard-panels">
                {dashboardContent[view].panels.map((title) => (
                  <section className="dashboard-data-panel" key={title}>
                    <h3>{title}</h3><p>Data unavailable</p>
                  </section>
                ))}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
