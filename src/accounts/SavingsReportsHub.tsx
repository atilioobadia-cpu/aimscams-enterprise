import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'Saving Beyond Policy Limits Report', route: '/reports/saving/SavingBeyondPolicyLimits', desc: 'Flags savings accounts exceeding configured product or policy limits.' },
  { title: 'Saving Report', route: '/reports/saving/Saving', desc: 'Lists member savings accounts with balances, status, and product details.' },
  { title: 'Saving Snapshot Report', route: '/reports/saving/SavingSnapshot', desc: 'Point-in-time snapshot of savings balances across branches.' },
];

export default function SavingsReportsHub() {
  return <ReportCategoryHub title="Savings Reports" reports={reports} />;
}
