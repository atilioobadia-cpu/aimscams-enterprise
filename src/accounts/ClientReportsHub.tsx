import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'Client List Report', route: '/reports/client/ClientList', desc: 'Directory of registered clients with branch, status, and contact details.' },
  { title: 'Member Verification Report', route: '/reports/client/MemberVerification', desc: 'Tracks KYC verification status and profile completeness by member.' },
];

export default function ClientReportsHub() {
  return <ReportCategoryHub title="Client Reports" reports={reports} />;
}
