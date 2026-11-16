import { useCallback, useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import ShellLayout from './ShellLayout';

const views = ['Overview', 'Members', 'Loans'] as const;
type View = (typeof views)[number];
type MemberSummary =
  | { kind: 'loading' }
  | { kind: 'ready'; total: string; active: string; newMembers: string }
  | { kind: 'error'; message: string };

function parseMemberSummary(value: unknown): MemberSummary {
  if (typeof value !== 'object' || value === null || !('totalMembers' in value) || !('activeMembers' in value)) {
    return { kind: 'error', message: 'Member data could not be read.' };
  }
  const { totalMembers, activeMembers } = value;
  const newMembersThisMonth = 'newMembersThisMonth' in value ? (value as { newMembersThisMonth: unknown }).newMembersThisMonth : '0';
  if (typeof totalMembers !== 'string' || typeof activeMembers !== 'string' || typeof newMembersThisMonth !== 'string' ||
      !/^(0|[1-9]\d*)$/.test(totalMembers) || !/^(0|[1-9]\d*)$/.test(activeMembers) || !/^(0|[1-9]\d*)$/.test(newMembersThisMonth) ||
      BigInt(activeMembers) > BigInt(totalMembers)) {
    return { kind: 'error', message: 'Member data could not be read.' };
  }
  return { kind: 'ready', total: totalMembers, active: activeMembers, newMembers: newMembersThisMonth };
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
  const [view, setView] = useState<View>('Overview');
  const [members, setMembers] = useState<MemberSummary>({ kind: 'loading' });

  const loadMembers = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch('/api/dashboard/members', { credentials: 'include', signal });
      if (signal?.aborted) return;
      if (!response.ok) {
        setMembers({ kind: 'error', message: response.status === 401 ? 'Sign in to view member data.' :
          response.status === 403 ? 'You do not have access to member data.' : 'Member data could not be loaded.' });
        return;
      }
      const result: unknown = await response.json();
      if (!signal?.aborted) setMembers(parseMemberSummary(result));
    } catch {
      if (!signal?.aborted) setMembers({ kind: 'error', message: 'Member data could not be loaded.' });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadMembers(controller.signal);
    return () => controller.abort();
  }, [loadMembers]);

  return (
    <ShellLayout currentPath="/dashboard">
      <nav className="shell-breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a>
        <span aria-hidden="true">&gt;</span>
        <span className="shell-breadcrumb-current">Dashboard</span>
      </nav>
      <div className="shell-heading">
        <div>
          <p>Workspace</p>
          <h1>Dashboard</h1>
        </div>
        <span>Not connected</span>
      </div>
      <section className="shell-panel" aria-labelledby="dashboard-title">
        <div className="shell-panel-header">
          <h2 id="dashboard-title">Dashboard</h2>
          <div className="panel-actions">
            <button type="button" className="panel-action" onClick={() => void loadMembers()}>
              Refresh
            </button>
          </div>
        </div>
        <div className="shell-tabs">
          {views.map((item) => (
            <button key={item} type="button" aria-pressed={view === item} onClick={() => setView(item)}>{item}</button>
          ))}
        </div>
        <div className="dashboard-content">
          <div className="dashboard-notice">
            <strong>Reporting is not connected</strong>
            <p>Only member totals are connected. Charts, filters and other metrics are not available yet.</p>
            {view === 'Loans' && <p>Loans data is unavailable.</p>}
            {view !== 'Loans' && members.kind === 'error' && <p role="status">{members.message}</p>}
            {view !== 'Loans' && members.kind === 'ready' && members.total === '0' && <p role="status">No member data.</p>}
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
              <div className="dashboard-metric" key={label}>
                <span>{label}</span>
                <strong>{members.kind === 'ready' && (label === 'Total members' || label === 'Active members' || label === 'New members this month') ? (label === 'Total members' ? members.total : label === 'Active members' ? members.active : members.newMembers) : 'Unavailable'}</strong>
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
    </ShellLayout>
  );
}
