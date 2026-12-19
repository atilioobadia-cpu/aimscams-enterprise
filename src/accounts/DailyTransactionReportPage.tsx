import ReportPage from './ReportPage';
export default function DailyTransactionReportPage() {
  return <ReportPage title="Daily Transaction Report" dataEndpoint="/api/transactions" resultMessage="No daily transaction data available for the selected criteria." filters={[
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
  ]} 
  columnFields={{
    'Transaction Number': 'number',
    'Type': 'type',
    'Transaction Amount': 'amountMinorUnits',
    'Transaction Date': 'valueDate',
  }}
  filterFields={{ Branch: 'branchId', Group: 'groupId', Region: 'region' }}
  />;
}

