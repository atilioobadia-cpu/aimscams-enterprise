import { FileText, BarChart3, TrendingUp, DollarSign, BookOpen, Calculator, PieChart, Receipt, Wallet, ClipboardList, Users, UserCheck, Shield, FileSpreadsheet } from 'lucide-react';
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

const iconMap: Record<string, React.ComponentType<{ size?: number }>> = {
  'Accrued Installments Report': Calculator,
  'Accrued Interest Report': Calculator,
  'Active Loan Report': TrendingUp,
  'All Loan Report': FileSpreadsheet,
  'Deferred Interest Report': Calculator,
  'Expected Loan Repayments Report': DollarSign,
  'Expected Payment By Date Report': DollarSign,
  'Expected Repayment Report': DollarSign,
  'Fee Status Report': Receipt,
  'Guarantors Report': Users,
  'Issued Loans And Arrears Report': TrendingUp,
  'Loan Aging Report': BarChart3,
  'Loan Arrears Report': TrendingUp,
  'Loan Disbursement Report': DollarSign,
  'Loan Insurance Report': Shield,
  'Loan Officer Income Report': DollarSign,
  'Loan Outstanding Report': BarChart3,
  'Loan Repayment Report': Receipt,
  'Loan Repayment Schedule Report': ClipboardList,
  'Paid Off Loans Report': FileSpreadsheet,
  'Pending Loan Applications': ClipboardList,
  'Portfolio Risk Report': PieChart,
  'Risk Classification Of Assets': Shield,
  'Summarized Portfolio At Risk Report': PieChart,
  'Transaction Report': Receipt,
  'Written Off Loan Report': FileSpreadsheet,
  'Saving Beyond Policy Limits Report': Shield,
  'Saving Report': Wallet,
  'Saving Snapshot Report': Wallet,
  'Daily Transaction Report': Receipt,
  'Expense Report': DollarSign,
  'Fees Income Report': DollarSign,
  'Reversed Transaction Report': Undo2Icon,
  'Client List Report': Users,
  'Member Verification Report': UserCheck,
  'Account Statement Report': BookOpen,
  'Member Statement Report': BookOpen,
};

function Undo2Icon({ size }: { size?: number }) {
  return <span style={{ fontSize: size }}>↩</span>;
}

export default function ReportCategoryHub({ title, reports }: ReportCategoryHubProps) {
  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>{title}</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label={title}>
        <div className="shell-panel-header">
          <h2 id="report-hub-title">{title}</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-3)', padding: 'var(--space-4)' }}>
          {reports.map((r) => {
            const Icon = iconMap[r.title] || FileText;
            return (
              <div key={r.title} onClick={() => { window.location.href = r.route; }} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', minHeight: '64px', padding: 'var(--space-3)', border: '1px solid #333', background: '#000', color: '#fff', cursor: 'pointer', fontSize: 'var(--font-size-base)' }}>
                <Icon size={24} />
                <span style={{ fontWeight: 600, color: '#fff' }}>{r.title}</span>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}