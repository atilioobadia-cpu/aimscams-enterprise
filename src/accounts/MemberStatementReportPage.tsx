import ReportPage from './ReportPage';
export default function MemberStatementReportPage() {
  return <ReportPage title="Member Statement Report" dataEndpoint="/api/clients" resultMessage="No member statement data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "`Member Id` textbox (required, empty in observed state)",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

