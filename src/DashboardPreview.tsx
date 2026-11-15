import { useState } from 'react';
import logo from './assets/mfsl_logo.png';
import './dashboard-preview.css';

const navigation = [
  ['Dashboard', '▦'],
  ['Client', '♙'],
  ['Accounts', '▣'],
  ['Transactions', '⇄'],
  ['Accounting', '▤'],
  ['Requests', '✉'],
  ['Messages', '◌'],
  ['Campaigns', '◈'],
  ['Reports', '▥'],
  ['Import', '⇧'],
  ['Business account', '▱'],
  ['Settings', '⚙'],
] as const;

const views = ['Overview', 'Members', 'Loans'] as const;
type View = (typeof views)[number];

export default function DashboardPreview() {
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 600px)').matches);
  const [view, setView] = useState<View>('Overview');

  return (
    <div className="shell-preview">
      <header className="shell-header">
        <img src={logo} alt="MFSL" />
        <div className="shell-brand">
          <strong>AIMSCAMS Enterprise</strong>
          <span>Application shell preview</span>
        </div>
        <a href="/access">Staff sign in</a>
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
              {collapsed ? '›' : '‹'}
            </button>
          </div>
          <nav id="shell-navigation" aria-label="Main navigation">
            {navigation.map(([label, icon], index) => (
              <div key={label} className={`shell-nav-item${index === 0 ? ' is-active' : ''}`} title={index === 0 ? label : `${label} — not available`}>
                <span className="shell-nav-icon" aria-hidden="true">{icon}</span>
                {!collapsed && <span>{label}</span>}
                {!collapsed && index !== 0 && <span className="shell-nav-status">Not available</span>}
                {collapsed && <span className="shell-sr-only">{label}{index !== 0 ? ' — not available' : ''}</span>}
              </div>
            ))}
          </nav>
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
            <div className="shell-empty">
              <div className="shell-empty-icon" aria-hidden="true">▥</div>
              <h3>{view} data is unavailable</h3>
              <p>This preview does not display live figures. Dashboard data will be available when secure, authorized reporting is connected.</p>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
