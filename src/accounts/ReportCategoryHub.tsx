import {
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
  Info,
  Percent,
  PieChart,
  PiggyBank,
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
  type LucideIcon,
} from 'lucide-react';
import '../accounts/loan-applications.css';
import './reports.css';

export interface ReportItem {
  title: string;
  route: string;
  desc?: string;
}

interface ReportCategoryHubProps {
  title: string;
  reports: ReportItem[];
  defaultIcon?: LucideIcon;
}

const iconMap: Record<string, LucideIcon> = {
  'Accrued Installments Report': CalendarRange,
  'Accrued Interest Report': Percent,
  'Active Loan Report': TrendingUp,
  'All Loan Report': FileSpreadsheet,
  'Credit Reference Bureau Export': ShieldCheck,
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

export default function ReportCategoryHub({ title, reports, defaultIcon }: ReportCategoryHubProps) {
  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <BarChart3 className="loans-title-icon" size={22} aria-hidden="true" />
            {title}
          </h1>
        </div>
      </div>
      <nav className="accounting-reports-grid" aria-label={title}>
        {reports.map((report) => {
          const Icon = iconMap[report.title] || defaultIcon || FileText;
          const desc = report.desc ?? report.title;
          return (
            <a
              key={report.title}
              href={report.route}
              className="accounting-report-card"
              aria-label={report.desc ? `${report.title}. ${report.desc}` : report.title}
              title={desc}
            >
              <span className="accounting-report-card-main">
                <span className="accounting-report-card-icon" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <strong className="accounting-report-card-title">{report.title}</strong>
              </span>
              <span className="accounting-report-info" aria-hidden="true">
                <Info size={16} />
              </span>
            </a>
          );
        })}
      </nav>
    </>
  );
}
