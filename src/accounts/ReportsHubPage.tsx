import { FileText, BarChart3, TrendingUp, DollarSign, BookOpen, Calculator, Building2, Wallet, ClipboardList, Users, Scale, Percent, ArrowRight } from 'lucide-react';
import '../accounts/loan-applications.css';
import '../accounts/teller.css';

const reportIcons: Record<string, React.ComponentType<{ size?: number }>> = {
  'Trial Balance Report': BarChart3,
  'Comprehensive Trial Balance': BarChart3,
  'Income Statement Report': TrendingUp,
  'Ledger Statement Report': BookOpen,
  'Financial Position Report': DollarSign,
  'Monthly Trial Balance': Calculator,
  'Notes of Account': FileText,
  'Cash Flow Statement': Wallet,
  'Assets': Building2,
  'Cash Book': Wallet,
  'Journal Book': ClipboardList,
  "Owner's-Equity": Users,
  'General Ledger Book': BookOpen,
  'Reconciliation': Scale,
  'Inter-Branch Reconciliation': Scale,
  'Teller Reconciliation': Scale,
  'Corporate Tax Statement': Percent,
};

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
  { title: 'Inter-Branch Reconciliation', desc: 'Branch-owned transactions with source branches and totals.', route: '/accounting/reports/InterBranchReconciliation' },
  { title: 'Teller Reconciliation', desc: 'Cash in, cash out, and net cash by teller.', route: '/accounting/reports/TellerReconciliation' },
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
        <div className="accounting-report-grid">
          {reports.map((r) => {
            const Icon = reportIcons[r.title] || FileText;
            return (
              <a key={r.title} href={r.route} className="accounting-report-card">
                <span className="accounting-report-icon"><Icon size={19} aria-hidden="true" /></span>
                <span className="accounting-report-copy"><strong>{r.title}</strong><small>{r.desc}</small></span>
                <ArrowRight className="accounting-report-arrow" size={17} aria-hidden="true" />
              </a>
            );
          })}
        </div>
      </section>
    </>
  );
}
