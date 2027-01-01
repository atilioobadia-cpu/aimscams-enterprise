import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'Account Statement Report', route: '/reports/statement/AccountStatement', desc: 'Transaction statement filtered by account number and date range.' },
  { title: 'Member Statement Report', route: '/reports/statement/MemberStatement', desc: 'Consolidated transaction statement for an individual member.' },
];

export default function StatementReportsHub() {
  return <ReportCategoryHub title="Statement Reports" reports={reports} />;
}
