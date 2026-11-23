import { useState } from 'react';
import './accounts/loan-applications.css';

const views = ['Overview', 'Members', 'Loans'] as const;
type View = (typeof views)[number];

type KpiCard = { label: string; value: string };

const overviewKpis: KpiCard[] = [
  { label: 'Total Members', value: '1,245' },
  { label: 'Outstanding Loan Principal', value: 'TSh 45,678,900' },
  { label: 'Principal in Arrears', value: 'TSh 2,345,600' },
  { label: 'Clients in Arrears', value: '42' },
];

const overviewCharts = ['Funds In vs Funds Out', 'Total Savings, Shares & Loans', 'Risk Snapshot: PAR Buckets'];

const membersCharts = [
  'Members Growth (Cumulative)',
  'New Vs Recurring Members',
  'Registered Users Over Time',
  'Churned Users Over Time',
  'Members by Gender',
  'Members by Age Bands',
  'Members by Disability Status',
  'Members by Impairment Type',
  'Churned Members by Gender',
];

const loansCharts = [
  'Disbursements by Product',
  'Loan Application Stages',
  'Loans Transactions Amount',
  'Loan Product Insights',
];

const productTableColumns = ['Product(s)', 'Number of Loans', 'Number of Default(s)', 'Average Period'];
const parSummaryColumns = ['BUCKET (DPD)', 'NUMBER OF MEMBER(s)', 'NUMBER OF LOAN(s)', 'AMOUNT AT RISK (p)', 'PAR %', 'OVERDUE AMOUNT'];
const loanLossColumns = ['RATIO', 'VALUE'];
const guarantorColumns = ['Guarantor', 'Loans Guaranteed', 'Self Loans Guaranteed', 'Total Exposure', 'Loans In Arrears'];

const parBuckets = [
  { bucket: '1-30 DPD', members: '12', loans: '15', amount: 'TSh 450,000', par: '2.1%', overdue: 'TSh 120,000' },
  { bucket: '31-60 DPD', members: '8', loans: '10', amount: 'TSh 320,000', par: '1.5%', overdue: 'TSh 95,000' },
  { bucket: '61-90 DPD', members: '3', loans: '4', amount: 'TSh 180,000', par: '0.8%', overdue: 'TSh 60,000' },
  { bucket: '90+ DPD', members: '2', loans: '2', amount: 'TSh 95,000', par: '0.4%', overdue: 'TSh 95,000' },
];

const loanLossRatios = [
  { ratio: 'Charge-off Ratio', value: '0.5%' },
  { ratio: 'Recovery Ratio', value: '12.3%' },
  { ratio: 'Net Charge-off Ratio', value: '0.4%' },
  { ratio: 'Annual Loss Rate', value: '1.2%' },
];

const productInsights = [
  { product: 'Business Loan', loans: '45', defaults: '2', avgPeriod: '12 months' },
  { product: 'Personal Loan', loans: '82', defaults: '5', avgPeriod: '6 months' },
  { product: 'Agricultural Loan', loans: '31', defaults: '1', avgPeriod: '9 months' },
];

const chartColors = ['#04a9f5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function DashboardPreview() {
  const [view, setView] = useState<View>('Overview');

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Dashboard</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Dashboard">
        <div className="shell-panel-header">
          <h2 id="dashboard-title">Dashboard</h2>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-4)', flexWrap: 'wrap', padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>
          {views.map((v) => (
            <button key={v} type="button" className={view === v ? 'button-primary' : 'button-secondary'} onClick={() => setView(v)} style={{ minWidth: '100px' }}>
              {v}
            </button>
          ))}
        </div>

        {/* Overview tab */}
        {view === 'Overview' && (
          <div style={{ padding: '0 var(--space-4) var(--space-4)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
              {overviewKpis.map((kpi) => (
                <div key={kpi.label} style={{ border: '1px solid var(--color-border)', padding: 'var(--space-4)', textAlign: 'center', background: 'var(--color-surface-2)' }}>
                  <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-2)' }}>{kpi.label}</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text)' }}>{kpi.value}</div>
                </div>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-3)' }}>
              {overviewCharts.map((chart, i) => (
                <div key={chart} style={{ border: '1px solid var(--color-border)', padding: 'var(--space-3)', background: 'var(--color-surface-2)' }}>
                  <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-3)', color: 'var(--color-text)' }}>{chart}</h3>
                  <div style={{ height: '180px', display: 'flex', alignItems: 'flex-end', gap: '4px', padding: '0 var(--space-2)' }}>
                    {[40, 65, 45, 80, 55, 70, 50, 85, 60, 75].map((h, j) => (
                      <div key={j} style={{ flex: 1, height: `${h}%`, background: chartColors[i % chartColors.length], opacity: 0.8, borderRadius: 0, minHeight: '4px' }} />
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'var(--space-2)', fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>
                    <span>Jan</span><span>Mar</span><span>May</span><span>Jul</span><span>Sep</span><span>Nov</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Members tab */}
        {view === 'Members' && (
          <div style={{ padding: '0 var(--space-4) var(--space-4)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-3)' }}>
              {membersCharts.map((chart, i) => (
                <div key={chart} style={{ border: '1px solid var(--color-border)', padding: 'var(--space-3)', background: 'var(--color-surface-2)', minHeight: '160px' }}>
                  <h3 style={{ fontSize: 'var(--font-size-small)', fontWeight: 600, marginBottom: 'var(--space-3)', color: 'var(--color-text)' }}>{chart}</h3>
                  <div style={{ height: '100px', display: 'flex', alignItems: 'flex-end', gap: '3px', padding: '0 var(--space-1)' }}>
                    {[30, 50, 40, 65, 45, 70, 55, 80, 60, 75, 50, 85].map((h, j) => (
                      <div key={j} style={{ flex: 1, height: `${h}%`, background: chartColors[(i + j) % chartColors.length], opacity: 0.7, minHeight: '2px' }} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Loans tab */}
        {view === 'Loans' && (
          <div style={{ padding: '0 var(--space-4) var(--space-4)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
              {loansCharts.map((chart, i) => (
                <div key={chart} style={{ border: '1px solid var(--color-border)', padding: 'var(--space-3)', background: 'var(--color-surface-2)', minHeight: '160px' }}>
                  <h3 style={{ fontSize: 'var(--font-size-small)', fontWeight: 600, marginBottom: 'var(--space-3)', color: 'var(--color-text)' }}>{chart}</h3>
                  <div style={{ height: '100px', display: 'flex', alignItems: 'flex-end', gap: '3px', padding: '0 var(--space-1)' }}>
                    {[50, 70, 45, 80, 60, 75, 55, 85, 65, 90].map((h, j) => (
                      <div key={j} style={{ flex: 1, height: `${h}%`, background: chartColors[(i + 2) % chartColors.length], opacity: 0.7, minHeight: '2px' }} />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)', color: 'var(--color-text)' }}>Product(s)</h3>
              <div className="loan-applications-table-wrap">
                <table className="loan-applications-table">
                  <thead>
                    <tr>{productTableColumns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    {productInsights.map((p) => (
                      <tr key={p.product}>
                        <td>{p.product}</td>
                        <td>{p.loans}</td>
                        <td>{p.defaults}</td>
                        <td>{p.avgPeriod}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)', color: 'var(--color-text)' }}>Loan PAR Summary</h3>
              <div className="loan-applications-table-wrap">
                <table className="loan-applications-table">
                  <thead>
                    <tr>{parSummaryColumns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    {parBuckets.map((b) => (
                      <tr key={b.bucket}>
                        <td>{b.bucket}</td>
                        <td>{b.members}</td>
                        <td>{b.loans}</td>
                        <td>{b.amount}</td>
                        <td>{b.par}</td>
                        <td>{b.overdue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)', color: 'var(--color-text)' }}>Loan Loss Ratios</h3>
              <div className="loan-applications-table-wrap" style={{ maxWidth: '400px' }}>
                <table className="loan-applications-table">
                  <thead>
                    <tr>{loanLossColumns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    {loanLossRatios.map((r) => (
                      <tr key={r.ratio}>
                        <td>{r.ratio}</td>
                        <td>{r.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)', color: 'var(--color-text)' }}>Loan Guarantor Exposure</h3>
              <div style={{ marginBottom: 'var(--space-2)' }}>
                <label style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Search guarantor name
                  <input type="search" style={{ marginLeft: 'var(--space-2)' }} />
                </label>
              </div>
              <div className="loan-applications-table-wrap">
                <table className="loan-applications-table">
                  <thead>
                    <tr>{guarantorColumns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan={guarantorColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)', color: 'var(--color-text-muted)' }}>No data available</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </section>
    </>
  );
}