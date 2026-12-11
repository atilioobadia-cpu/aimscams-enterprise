import ReportPage from './ReportPage';
export default function DailyTransactionReportPage() {
  return <ReportPage title="Daily Transaction Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "Group",
    "Region",
    "Branch",
    "Submit",
    "Clear"
  ]} columns={[
    "Region",
    "Branch",
    "Member Id",
    "Teller Name",
    "Client Name",
    "Group",
    "Account Number",
    "Account Type",
    "Product Name",
    "Origin",
    "Comment",
    "Transaction Number",
    "Type",
    "Transaction Amount",
    "DR/CR",
    "Transaction Date",
    "Transaction Time",
    "Cheque Number",
    "Receipt Number",
    "Transaction Reference Code",
    "Phone Number",
    "External ID"
  ]} />;
}

