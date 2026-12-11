import ReportPage from './ReportPage';
export default function ReversedTransactionReportPage() {
  return <ReportPage title="Reversed Transaction Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "Reversal User",
    "Branch",
    "Group",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Region",
    "Branch",
    "Transaction Number",
    "Type",
    "Transaction Date",
    "Transaction Time",
    "Reversal Date",
    "Reversal Time",
    "Amount",
    "Cheque Number",
    "Receipt Number",
    "Transaction Reference Code",
    "Reversal User",
    "Member Id",
    "Client Name",
    "Group"
  ]} />;
}

