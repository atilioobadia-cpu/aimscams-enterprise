import ReportPage from './ReportPage';
export default function AccountStatementReportPage() {
  return <ReportPage title="Account Statement Report" dataEndpoint="/api/reports/transaction" filterOptionsEndpoint="/api/reports/transaction-filter-options" dateField="transactionDate" resultMessage="No account statement data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Account",
    "Submit",
    "Clear"
  ]} columns={[
    "Transaction Number",
    "Type",
    "Transaction Amount",
    "DR/CR",
    "Transaction Date",
    "Transaction Time",
    "Account Number",
    "Client Name",
    "Branch",
    "Region",
    "Comment",
    "Transaction Reference Code"
  ]}
  columnFields={{
    'Transaction Number': 'transactionNumber',
    Type: 'type',
    'Transaction Amount': 'amountMinorUnits',
    'DR/CR': 'drCr',
    'Transaction Date': 'transactionDate',
    'Transaction Time': 'transactionTime',
    'Account Number': 'accountNumber',
    'Client Name': 'clientName',
    Branch: 'branch',
    Region: 'region',
    Comment: 'comment',
    'Transaction Reference Code': 'transactionReferenceCode',
  }}
  filterFields={{ Account: 'accountNumber', Branch: 'branch', Region: 'region' }}
  />;
}

