import ReportPage from './ReportPage';
export default function AccountStatementReportPage() {
  return <ReportPage title="Account Statement Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "`Account` textbox (required, empty in observed state)",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

