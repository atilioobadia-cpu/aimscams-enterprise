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

        {/* Filter strip */}
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)', flexWrap: 'wrap' }}>
          <label>Branch
            <select><option value="">Main Branch</option></select>
          </label>
          <button type="button" className="button-secondary">Filter by Gender</button>
          <button type="button" className="button-secondary">Filter by Age</button>
          <button type="button" className="button-secondary">Filter by ClientType</button>
          <button type="button" className="button-secondary">Filter by Product</button>
          <button type="button" className="button-secondary">Filter by Date</button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: '0 var(--space-4)' }}>
          {views.map((v) => (
            <button key={v} type="button" className={view === v ? 'button-primary' : 'button-secondary'} onClick={() => setView(v)}>
              {v}
            </button>
          ))}
        </div>

        {/* Overview tab */}
        {view === 'Overview' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-3)', padding: '0 var(--space-4) var(--space-4)' }}>
              {overviewKpis.map((kpi) => (
                <div key={kpi.label} style={{ border: '1px solid #777', padding: 'var(--space-3)', textAlign: 'center' }}>
                  <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-1)' }}>{kpi.label}</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{kpi.value}</div>
                </div>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-3)', padding: '0 var(--space-4) var(--space-4)' }}>
              {overviewCharts.map((chart) => (
                <div key={chart} style={{ border: '1px solid #777', padding: 'var(--space-3)', minHeight: '200px' }}>
                  <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>{chart}</h3>
                  <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', textAlign: 'center', padding: 'var(--space-4)' }}>Chart placeholder</div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Members tab */}
        {view === 'Members' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-3)', padding: '0 var(--space-4) var(--space-4)' }}>
            {membersCharts.map((chart) => (
              <div key={chart} style={{ border: '1px solid #777', padding: 'var(--space-3)', minHeight: '180px' }}>
                <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>{chart}</h3>
                <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', textAlign: 'center', padding: 'var(--space-4)' }}>Chart placeholder</div>
              </div>
            ))}
          </div>
        )}

        {/* Loans tab */}
        {view === 'Loans' && (
          <div style={{ padding: '0 var(--space-4) var(--space-4)' }}>
            {loansCharts.map((chart) => (
              <div key={chart} style={{ border: '1px solid #777', padding: 'var(--space-3)', marginBottom: 'var(--space-3)', minHeight: '180px' }}>
                <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>{chart}</h3>
                <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', textAlign: 'center', padding: 'var(--space-4)' }}>Chart placeholder</div>
              </div>
            ))}

            <div style={{ marginBottom: 'var(--space-3)' }}>
              <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Product(s)</h3>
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

            <div style={{ marginBottom: 'var(--space-3)' }}>
              <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Loan PAR Summary</h3>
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

            <div style={{ marginBottom: 'var(--space-3)' }}>
              <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Loan Loss Ratios</h3>
              <div className="loan-applications-table-wrap">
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

            <div style={{ marginBottom: 'var(--space-3)' }}>
              <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Loan Guarantor Exposure</h3>
              <div style={{ marginBottom: 'var(--space-2)' }}>
                <label>Search guarantor name
                  <input type="search" />
                </label>
              </div>
              <div className="loan-applications-table-wrap">
                <table className="loan-applications-table">
                  <thead>
                    <tr>{guarantorColumns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan={guarantorColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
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