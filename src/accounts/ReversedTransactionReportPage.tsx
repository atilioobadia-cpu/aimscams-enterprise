import ReportPage from './ReportPage';
export default function ReversedTransactionReportPage() {
  return <ReportPage title="Reversed Transaction Report" dataEndpoint="/api/transactions?status=REVERSED" resultMessage="No reversed transaction data available for the selected criteria." filters={[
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
  ]} 
  columnFields={{
    'Transaction Number': 'number',
    'Type': 'type',
    'Transaction Date': 'valueDate',
    'Amount': 'amountMinorUnits',
  }}
  filterFields={{ Branch: 'branchId', Group: 'groupId', Region: 'region' }}
  />;
}

