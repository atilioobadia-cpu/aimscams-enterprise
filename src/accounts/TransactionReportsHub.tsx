import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'Daily Transaction Report', route: '/reports/transaction/DailyTransaction' },
  { title: 'Expense Report', route: '/reports/transaction/Expense' },
  { title: 'Fees Income Report', route: '/reports/transaction/FeesIncome' },
  { title: 'Reversed Transaction Report', route: '/reports/transaction/ReversedTransaction' },
];

export default function TransactionReportsHub() {
  return <ReportCategoryHub title="Transaction reports" reports={reports} />;
}