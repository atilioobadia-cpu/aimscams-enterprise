import ReportPage from './ReportPage';
export default function MemberChurnReportPage() {
  return <ReportPage title="Member Churn Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Submit",
    "Clear"
  ]} columns={[
    "Total Members",
    "Active Members",
    "Exited Members",
    "New Members In Period"
  ]} dataEndpoint="/api/reports/member-churn" />;
}
