import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import ShellHeader from './ShellHeader';
import ShellSidebar from './ShellSidebar';
import './dashboard-preview.css';

// Navigation now lives in ShellSidebar.

// Navigation now lives in ShellSidebar.

const views = ['Overview', 'Members', 'Loans'] as const;
type View = (typeof views)[number];
type MemberSummary =
  | { kind: 'loading' }
  | { kind: 'ready'; total: string; active: string }
  | { kind: 'error'; message: string };

function parseMemberSummary(value: unknown): MemberSummary {
  if (typeof value !== 'object' || value === null || !('totalMembers' in value) || !('activeMembers' in value)) {
    return { kind: 'error', message: 'Member data could not be read.' };
  }
  const { totalMembers, activeMembers } = value;
  if (typeof totalMembers !== 'string' || typeof activeMembers !== 'string' ||
      !/^(0|[1-9]\d*)$/.test(totalMembers) || !/^(0|[1-9]\d*)$/.test(activeMembers) ||
      BigInt(activeMembers) > BigInt(totalMembers)) {
    return { kind: 'error', message: 'Member data could not be read.' };
  }
  return { kind: 'ready', total: totalMembers, active: activeMembers };
}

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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.matchMedia('(max-width: 600px)').matches);
  const [view, setView] = useState<View>('Overview');
  const [members, setMembers] = useState<MemberSummary>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    async function loadMembers() {
      try {
        const response = await fetch('/api/dashboard/members', { credentials: 'include', signal: controller.signal });
        if (!response.ok) {
          setMembers({ kind: 'error', message: response.status === 401 ? 'Sign in to view member data.' :
            response.status === 403 ? 'You do not have access to member data.' : 'Member data could not be loaded.' });
          return;
        }
        const result: unknown = await response.json();
        setMembers(parseMemberSummary(result));
      } catch {
        if (!controller.signal.aborted) setMembers({ kind: 'error', message: 'Member data could not be loaded.' });
      }
    }
    void loadMembers();
    return () => controller.abort();
  }, []);

  // Navigation expansion is now owned by ShellSidebar.

  return (
    <div className="shell-preview">
      <ShellHeader />
      <div className="shell-layout">
        <ShellSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((current) => !current)} />
        <main className="shell-main">
          <div className="shell-breadcrumb"><a href="/">Home</a> <span>›</span> Dashboard</div>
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
                <strong>{members.kind === 'error' ? 'Reporting is not connected' : `${view} reporting is incomplete`}</strong>
                <p>{view} data is unavailable.</p>
                <p>Some dashboard reporting is not connected yet.</p>
                {view !== 'Loans' && members.kind === 'error' && <p role="status">{members.message}</p>}
                {view !== 'Loans' && members.kind === 'ready' && members.total === '0' && <p role="status">No member data.</p>}
              </div>
              {view !== 'Overview' && members.kind !== 'error' && (
                <div className="dashboard-filters">
                  {['Branch', 'Gender', 'Age', 'Client type', 'Product', 'Date'].map((filter) => (
                    <button type="button" key={filter} disabled title="Reporting is not connected">{filter} <ChevronDown size={14} aria-hidden="true" /></button>
                  ))}
                </div>
              )}
              <div className="dashboard-metrics">
                {dashboardContent[view].metrics.map((label) => (
                  <div className="dashboard-metric" key={label}>
                    <span>{label}</span>
                    <strong>{members.kind === 'ready' && (label === 'Total members' || label === 'Active members') ? (members.total === '0' ? 'No data' : label === 'Total members' ? members.total : members.active) : 'Unavailable'}</strong>
                  </div>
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
