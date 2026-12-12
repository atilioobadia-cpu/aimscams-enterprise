import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'Account Statement Report', route: '/reports/statement/AccountStatement' },
  { title: 'Member Statement Report', route: '/reports/statement/MemberStatement' },
];

export default function StatementReportsHub() {
  return <ReportCategoryHub title="Statement reports" reports={reports} />;
}