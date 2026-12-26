import {
  ArrowRight,
  ArrowUpFromLine,
  BadgeDollarSign,
  Banknote,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChartNoAxesColumn,
  ChartNoAxesCombined,
  CircleDollarSign,
  ClipboardList,
  Clock3,
  FileCheck,
  FileClock,
  FileSpreadsheet,
  FileText,
  FileX,
  Percent,
  PieChart,
  Receipt,
  ReceiptText,
  ScrollText,
  Shield,
  ShieldCheck,
  TrendingUp,
  TriangleAlert,
  Undo2,
  UserCheck,
  UserRoundMinus,
  Users,
  Wallet,
  PiggyBank,
  type LucideIcon,
} from 'lucide-react';
import '../accounts/loan-applications.css';
import '../accounts/teller.css';

interface ReportItem {
  title: string;
  route: string;
}

interface ReportCategoryHubProps {
  title: string;
  reports: ReportItem[];
}

const iconMap: Record<string, LucideIcon> = {
  'Accrued Installments Report': CalendarRange,
  'Accrued Interest Report': Percent,
  'Active Loan Report': TrendingUp,
  'All Loan Report': FileSpreadsheet,
  'Deferred Interest Report': Clock3,
  'Expected Loan Repayments Report': CalendarClock,
  'Expected Payment By Date Report': CalendarDays,
  'Expected Repayment Report': CalendarCheck,
  'Fee Status Report': Receipt,
  'Guarantors Report': Users,
  'Issued Loans And Arrears Report': ChartNoAxesCombined,
  'Loan Aging Report': BarChart3,
  'Loan Arrears Report': TriangleAlert,
  'Loan Disbursement Report': ArrowUpFromLine,
  'Loan Insurance Report': ShieldCheck,
  'Loan Officer Income Report': BadgeDollarSign,
  'Loan Outstanding Report': Wallet,
  'Loan Repayment Report': CircleDollarSign,
  'Loan Repayment Schedule Report': ClipboardList,
  'Member Churn Report': UserRoundMinus,
  'Paid Off Loans Report': FileCheck,
  'Pending Loan Applications': FileClock,
  'Portfolio Risk Report': PieChart,
  'Risk Classification Of Assets': Shield,
  'Summarized Portfolio At Risk Report': ChartNoAxesColumn,
  'Transaction Report': ReceiptText,
  'Written Off Loan Report': FileX,
  'Saving Beyond Policy Limits Report': Shield,
  'Saving Report': PiggyBank,
  'Saving Snapshot Report': ChartNoAxesCombined,
  'Daily Transaction Report': CalendarDays,
  'Expense Report': Banknote,
  'Fees Income Report': BadgeDollarSign,
  'Reversed Transaction Report': Undo2,
  'Client List Report': Users,
  'Member Verification Report': UserCheck,
  'Account Statement Report': BookOpen,
  'Member Statement Report': ScrollText,
};

export default function ReportCategoryHub({ title, reports }: ReportCategoryHubProps) {
  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>{title}</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label={title}>
        <nav className="report-category-list" aria-label={title}>
          {reports.map((r) => {
            const Icon = iconMap[r.title] || FileText;
            return (
              <a key={r.title} href={r.route} className="report-category-link">
                <span className="report-category-icon"><Icon size={16} aria-hidden="true" /></span>
                <span className="report-category-copy"><strong>{r.title}</strong></span>
                <ArrowRight className="report-category-arrow" size={18} aria-hidden="true" />
              </a>
            );
          })}
        </nav>
      </section>
    </>
  );
}
