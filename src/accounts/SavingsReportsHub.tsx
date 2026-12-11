import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'Saving Beyond Policy Limits Report', route: '/reports/saving/SavingBeyondPolicyLimits' },
  { title: 'Saving Report', route: '/reports/saving/Saving' },
  { title: 'Saving Snapshot Report', route: '/reports/saving/SavingSnapshot' },
];

export default function SavingsReportsHub() {
  return <ReportCategoryHub title="Savings reports" reports={reports} />;
}