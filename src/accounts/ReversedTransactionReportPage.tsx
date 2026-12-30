import ReportPage from './ReportPage';
export default function ReversedTransactionReportPage() {
  return <ReportPage title="Reversed Transaction Report" dataEndpoint="/api/reports/transaction?type=Reversal" filterOptionsEndpoint="/api/reports/transaction-filter-options" dateField="transactionDate" resultMessage="No reversed transaction data available for the selected criteria." filters={[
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
    Region: 'region',
    Branch: 'branch',
    'Transaction Number': 'transactionNumber',
    Type: 'type',
    'Transaction Date': 'transactionDate',
    'Transaction Time': 'transactionTime',
    Amount: 'amountMinorUnits',
    'Transaction Reference Code': 'transactionReferenceCode',
    'Member Id': 'memberId',
    'Client Name': 'clientName',
    Group: 'group',
  }}
  filterFields={{ Branch: 'branch', Group: 'group', Region: 'region', 'Reversal User': 'reversalUser' }}
  />;
}

