import { useCallback, useEffect, useState } from 'react';
import { apiGet, isApiError } from './api/client';
import { Link } from './routing/router';

const views = ['Overview', 'Members', 'Loans'] as const;
type View = (typeof views)[number];
type MemberSummary =
  | { kind: 'loading' }
  | { kind: 'ready'; total: string; active: string; newMembers: string }
  | { kind: 'error'; message: string };

type SyntheticSeries = {
  label: string;
  value: string;
  percent: number;
};

type DashboardPanel = {
  title: string;
  series: readonly SyntheticSeries[];
};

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

const filterOptions: Record<string, readonly string[]> = {
  Branch: ['All branches', 'Branch 01', 'Branch 02'],
  Gender: ['All genders', 'Female', 'Male'],
  Age: ['All ages', '18–35', '36–60', '60+'],
  'Client type': ['All types', 'Individual', 'Group'],
  Product: ['All products', 'Loan', 'Savings'],
  Date: ['All dates', 'This month', 'Last 30 days', 'This year'],
};

const connectedMetrics = new Set(['Total members', 'Active members', 'New members this month']);

const dashboardContent: Record<View, {
  metrics: readonly { label: string; synthetic: string }[];
  panels: readonly DashboardPanel[];
}> = {
  Overview: {
    metrics: [
      { label: 'Total members', synthetic: '—' },
      { label: 'Outstanding loan principal', synthetic: '12,480,000' },
      { label: 'Principal in arrears', synthetic: '640,000' },
      { label: 'Clients in arrears', synthetic: '18' },
    ],
    panels: [
      {
        title: 'Funds',
        series: [
          { label: 'Savings deposits', value: '8,200,000', percent: 72 },
          { label: 'Share capital', value: '1,450,000', percent: 30 },
          { label: 'Loan principal', value: '12,480,000', percent: 100 },
        ],
      },
      {
        title: 'Savings, shares and loans',
        series: [
          { label: 'Savings accounts', value: '412', percent: 82 },
          { label: 'Loan accounts', value: '168', percent: 44 },
          { label: 'Active members', value: '386', percent: 76 },
        ],
      },
      {
        title: 'Portfolio at risk',
        series: [
          { label: 'Low risk', value: '142', percent: 84 },
          { label: 'Watch list', value: '21', percent: 24 },
          { label: 'High risk', value: '5', percent: 8 },
        ],
      },
    ],
  },
  Members: {
    metrics: [
      { label: 'Active members', synthetic: '—' },
      { label: 'New members this month', synthetic: '—' },
      { label: 'Growth rate', synthetic: '4.2%' },
      { label: 'Churn rate', synthetic: '1.1%' },
      { label: 'Active youth members', synthetic: '126' },
      { label: 'Inactive over 90 days', synthetic: '24' },
      { label: 'Average savings', synthetic: '196,000' },
      { label: 'With active loans', synthetic: '168' },
    ],
    panels: [
      {
        title: 'Members growth (cumulative)',
        series: [
          { label: 'January', value: '310', percent: 62 },
          { label: 'February', value: '342', percent: 68 },
          { label: 'March', value: '386', percent: 77 },
        ],
      },
      {
        title: 'New vs recurring members',
        series: [
          { label: 'New', value: '27', percent: 28 },
          { label: 'Recurring', value: '69', percent: 72 },
        ],
      },
      {
        title: 'Registered users over time',
        series: [
          { label: 'Q1', value: '88', percent: 44 },
          { label: 'Q2', value: '121', percent: 61 },
          { label: 'Q3', value: '154', percent: 77 },
        ],
      },
      {
        title: 'Churned users over time',
        series: [
          { label: 'Q1', value: '6', percent: 20 },
          { label: 'Q2', value: '4', percent: 13 },
          { label: 'Q3', value: '3', percent: 10 },
        ],
      },
      {
        title: 'Churned members by gender',
        series: [
          { label: 'Female', value: '7', percent: 35 },
          { label: 'Male', value: '6', percent: 30 },
        ],
      },
    ],
  },
  Loans: {
    metrics: [
      { label: 'Loans disbursed', synthetic: '42' },
      { label: 'Amount disbursed', synthetic: '3,180,000' },
      { label: 'Total defaults', synthetic: '3' },
    ],
    panels: [
      {
        title: 'Disbursements by product',
        series: [
          { label: 'Emergency loan', value: '1,240,000', percent: 68 },
          { label: 'Business loan', value: '860,000', percent: 48 },
          { label: 'School fee loan', value: '420,000', percent: 24 },
        ],
      },
      {
        title: 'Loan application stages',
        series: [
          { label: 'Submitted', value: '18', percent: 60 },
          { label: 'Approved', value: '12', percent: 40 },
          { label: 'Disbursed', value: '9', percent: 30 },
        ],
      },
      {
        title: 'Loans transactions amount',
        series: [
          { label: 'Repayments', value: '2,460,000', percent: 82 },
          { label: 'Disbursements', value: '3,180,000', percent: 100 },
        ],
      },
      {
        title: 'Loan product insights',
        series: [
          { label: 'Active products', value: '6', percent: 75 },
          { label: 'Products with arrears', value: '2', percent: 25 },
        ],
      },
      {
        title: 'Loan portfolio at risk summary',
        series: [
          { label: 'Current', value: '152', percent: 90 },
          { label: '1–30 days', value: '11', percent: 18 },
          { label: '31+ days', value: '5', percent: 8 },
        ],
      },
      {
        title: 'Loan loss ratios',
        series: [
          { label: 'Provision coverage', value: '118%', percent: 100 },
          { label: 'Net charge-off', value: '0.8%', percent: 12 },
        ],
      },
      {
        title: 'Loan guarantor exposure',
        series: [
          { label: 'Group guarantees', value: '64', percent: 64 },
          { label: 'Individual guarantees', value: '36', percent: 36 },
        ],
      },
    ],
  },
};

export default function DashboardPreview() {
  const [view, setView] = useState<View>('Overview');
  const [members, setMembers] = useState<MemberSummary>({ kind: 'loading' });
  const [filters, setFilters] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.keys(filterOptions).map((key) => [key, filterOptions[key][0]])));

  const loadMembers = useCallback(async (signal?: AbortSignal) => {
    try {
      const result = await apiGet<unknown>('/api/dashboard/members', signal);
      if (!signal?.aborted) setMembers(parseMemberSummary(result));
    } catch (error) {
      if (signal?.aborted) return;
      const status = isApiError(error) ? error.status : null;
      setMembers({
        kind: 'error',
        message: status === 401 ? 'Sign in to view member data.'
          : status === 403 ? 'You do not have access to member data.'
          : 'Member data could not be loaded.',
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadMembers(controller.signal);
    return () => controller.abort();
  }, [loadMembers]);

  const filterSummary = Object.entries(filters)
    .filter(([key, value]) => value !== filterOptions[key][0])
    .map(([key, value]) => `${key}: ${value}`)
    .join(' · ') || 'All filters';

  return (
    <>
      <nav className="shell-breadcrumb" aria-label="Breadcrumb">
        <Link to="/dashboard">Home</Link>
        <span aria-hidden="true">&gt;</span>
        <span className="shell-breadcrumb-current">Dashboard</span>
      </nav>
      <div className="shell-heading">
        <div>
          <p>Workspace</p>
          <h1>Dashboard</h1>
        </div>
        <span className="ui-data-source">Member totals connected · synthetic preview</span>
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
            <strong>Member totals are connected.</strong>
            <p>Other figures, filters and panels are synthetic development data for layout review.</p>
            {members.kind === 'error' && <p role="status">{members.message}</p>}
            {members.kind === 'ready' && members.total === '0' && <p role="status">No member data.</p>}
          </div>
          {view !== 'Overview' && (
            <fieldset className="dashboard-filters">
              <legend className="visually-hidden">Synthetic dashboard filters</legend>
              {Object.keys(filterOptions).map((key) => (
                <label key={key} className="ui-field dashboard-filter">
                  <span>{key}</span>
                  <select
                    className="input"
                    value={filters[key]}
                    onChange={(event) => setFilters((current) => ({ ...current, [key]: event.target.value }))}
                  >
                    {filterOptions[key].map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </label>
              ))}
            </fieldset>
          )}
          <div className="dashboard-metrics">
            {dashboardContent[view].metrics.map(({ label, synthetic }) => {
              const connected = connectedMetrics.has(label);
              const connectedValue = members.kind === 'ready'
                ? label === 'Total members' ? members.total : label === 'Active members' ? members.active : members.newMembers
                : '—';
              return (
                <div className="dashboard-metric" key={label}>
                  <span>{label}</span>
                  <strong>{connected ? connectedValue : synthetic}</strong>
                  <small>{connected ? 'Connected' : 'Synthetic'}</small>
                </div>
              );
            })}
          </div>
          <div className="dashboard-panels">
            {dashboardContent[view].panels.map((panel) => (
              <section className="dashboard-data-panel" key={panel.title}>
                <h3>{panel.title}</h3>
                <div className="dashboard-panel-body">
                  <p className="dashboard-panel-note">Synthetic development data · {filterSummary}</p>
                  <dl className="dashboard-panel-rows">
                    {panel.series.map((item) => (
                      <div className="dashboard-panel-row" key={item.label}>
                        <dt>{item.label}</dt>
                        <dd>
                          <span className="dashboard-panel-value">{item.value}</span>
                          <span className="dashboard-panel-bar" aria-hidden="true">
                            <span style={{ width: `${item.percent}%` }} />
                          </span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </section>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
