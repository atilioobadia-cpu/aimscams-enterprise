import ReportPage from './ReportPage';
export default function MemberVerificationReportPage() {
  return <ReportPage title="Member Verification Report" filters={[
    "Submit",
    "Clear"
  ]} columns={[
    "Member Name",
    "Member Id",
    "Verification Status",
    "Date Verified",
    "Verified By",
    "Reference Id",
    "Source Of Initiation"
  ]} />;
}

