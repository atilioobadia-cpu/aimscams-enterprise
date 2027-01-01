import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'Daily Transaction Report', route: '/reports/transaction/DailyTransaction', desc: 'Lists daily posted transactions across tellers, branches, and accounts.' },
  { title: 'Expense Report', route: '/reports/transaction/Expense', desc: 'Summarizes posted operating and institutional expense transactions.' },
  { title: 'Fees Income Report', route: '/reports/transaction/FeesIncome', desc: 'Tracks fee and commission income collected from transactions.' },
  { title: 'Reversed Transaction Report', route: '/reports/transaction/ReversedTransaction', desc: 'Audits transactions that were reversed with reference details.' },
];

export default function TransactionReportsHub() {
  return <ReportCategoryHub title="Transaction Reports" reports={reports} />;
}
