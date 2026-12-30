import ReportPage from './ReportPage';
export default function ExpenseReportPage() {
  return <ReportPage title="Expense Report" dataEndpoint="/api/reports/transaction?category=Business Account Invoice" filterOptionsEndpoint="/api/reports/transaction-filter-options" dateField="transactionDate" resultMessage="No expense data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Client Name",
    "Client Reference ID",
    "National ID Number",
    "Transaction ID",
    "Branch",
    "Region Name",
    "Expense Name",
    "TransactionNumber",
    "Type",
    "Amount",
    "Credit",
    "Debit",
    "Payment Date",
    "Comment",
    "Cheque Number",
    "Receipt Number",
    "Transaction Reference Code"
  ]} 
  columnFields={{
    'Client Name': 'clientName',
    'Transaction ID': 'transactionNumber',
    Branch: 'branch',
    'Region Name': 'region',
    'TransactionNumber': 'transactionNumber',
    Type: 'type',
    Amount: 'amountMinorUnits',
    'Payment Date': 'transactionDate',
    Comment: 'comment',
    'Transaction Reference Code': 'transactionReferenceCode',
  }}
  filterFields={{ Branch: 'branch', Region: 'region' }}
  />;
}

