import ReportPage from './ReportPage';
export default function ExpenseReportPage() {
  return <ReportPage title="Expense Report" dataEndpoint="/api/transactions" resultMessage="No expense data available for the selected criteria." filters={[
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
    'TransactionNumber': 'number',
    'Type': 'type',
    'Amount': 'amountMinorUnits',
  }}
  filterFields={{ Branch: 'branchId', Region: 'region' }}
  />;
}

