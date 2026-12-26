import { ArrowLeftRight, ArrowRight, Banknote, BarChart3, BookOpen, Building2, CalendarRange, ChartNoAxesCombined, CircleCheck, ClipboardList, FileText, FolderTree, Landmark, Library, Percent, PieChart, Scale, TrendingUp, Wallet, type LucideIcon } from 'lucide-react';
import '../accounts/loan-applications.css';
import '../accounts/teller.css';

const reportIcons: Record<string, LucideIcon> = {
  'Trial Balance Report': BarChart3,
  'Comprehensive Trial Balance': ChartNoAxesCombined,
  'Income Statement Report': TrendingUp,
  'Ledger Statement Report': BookOpen,
  'Financial Position Report': Landmark,
  'Monthly Trial Balance': CalendarRange,
  'Notes of Account': FileText,
  'Group Ledger Statement': FolderTree,
  'Cash Flow Statement': Wallet,
  'Assets': Building2,
  'Cash Book': Banknote,
  'Journal Book': ClipboardList,
  "Owner's-Equity": PieChart,
  'General Ledger Book': Library,
  'Reconciliation': Scale,
  'Inter-Branch Reconciliation': ArrowLeftRight,
  'Teller Reconciliation': CircleCheck,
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
  { title: 'Group Ledger Statement', desc: 'Group ledger statement report.', route: '/accounting/reports/GroupLedgerStatement' },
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
        <nav className="report-category-list" aria-label="Accounting reports">
          {reports.map((r) => {
            const Icon = reportIcons[r.title] || FileText;
            return (
              <a key={r.title} href={r.route} className="report-category-link" aria-label={`${r.title}. ${r.desc}`}>
                <span className="report-category-icon"><Icon size={16} aria-hidden="true" /></span>
                <span className="report-category-copy"><strong>{r.title}</strong><small>{r.desc}</small></span>
                <ArrowRight className="report-category-arrow" size={18} aria-hidden="true" />
              </a>
            );
          })}
        </nav>
      </section>
    </>
  );
}
