import ReportPage from './ReportPage';
export default function LoanRepaymentScheduleReportPage() {
  return <ReportPage title="Loan Repayment Schedule Report" filters={[
    "`Account No.` textbox (required, empty in observed state)",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

