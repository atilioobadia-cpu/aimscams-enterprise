import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'Client List Report', route: '/reports/client/ClientList' },
  { title: 'Member Verification Report', route: '/reports/client/MemberVerification' },
];

export default function ClientReportsHub() {
  return <ReportCategoryHub title="Client reports" reports={reports} />;
}