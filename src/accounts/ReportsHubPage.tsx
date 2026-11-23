import '../accounts/loan-applications.css';

const reports = [
  { title: 'Trial Balance Report', desc: 'Summarizes the credit and debit balance of each account in your chart of accounts at a specific point in time.', route: '/accounting/reports/TrialBalanceReport' },
  { title: 'Comprehensive Trial Balance', desc: 'Comprehensive trial balance report.', route: '/accounting/reports/ComprehensiveTrialBalance' },
  { title: 'Income Statement Report', desc: 'Income statement report.', route: '/accounting/reports/IncomeStatement' },
  { title: 'Ledger Statement Report', desc: 'Ledger statement report.', route: '/accounting/reports/LedgerStatement' },
  { title: 'Financial Position Report', desc: 'Financial position report.', route: '/accounting/reports/FinancialPosition' },
  { title: 'Monthly Trial Balance', desc: 'Monthly trial balance report.', route: '/accounting/reports/MonthlyTrialBalance' },
  { title: 'Notes of Account', desc: 'Notes of account report.', route: '/accounting/reports/NotesOfAccount' },
  { title: 'Cash Flow Statement', desc: 'Cash flow statement report.', route: '/accounting/reports/CashFlowStatement' },
  { title: 'Assets', desc: 'Assets report.', route: '/accounting/reports/Assets' },
  { title: 'Cash Book', desc: 'Cash book report.', route: '/accounting/reports/CashBook' },
  { title: 'Journal Book', desc: 'Journal book report.', route: '/accounting/reports/JournalBook' },
  { title: "Owner's-Equity", desc: "Owner's equity report.", route: '/accounting/reports/OwnersEquity' },
  { title: 'General Ledger Book', desc: 'General ledger book report.', route: '/accounting/reports/GeneralLedgerBook' },
  { title: 'Reconciliation', desc: 'Reconciliation report.', route: '/accounting/reports/Reconciliation' },
  { title: 'Corporate Tax Statement', desc: 'Corporate tax statement report.', route: '/accounting/reports/CorporateTaxStatement' },
];

export default function ReportsHubPage() {
  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Accounting reports</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Accounting reports">
        <div className="shell-panel-header">
          <h2 id="reports-title">Accounting Reports</h2>
        </div>
        <div style={{ padding: 'var(--space-3) var(--space-4)' }}>
          {reports.map((r) => (
            <div key={r.title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'var(--space-2) 0', borderBottom: '1px solid var(--color-border)' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: 'var(--font-size-base)', fontWeight: 600 }}>{r.title}</h4>
                <p style={{ margin: 0, fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>{r.desc}</p>
              </div>
              <button type="button" className="button-secondary" onClick={() => { window.location.href = r.route; }}>Open</button>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}