import ReportPage from './ReportPage';
export default function FeesIncomeReportPage() {
  return <ReportPage title="Fees Income Report" dataEndpoint="/api/reports/transaction?feeOnly=true" filterOptionsEndpoint="/api/reports/transaction-filter-options" dateField="transactionDate" resultMessage="No fees income data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Fee Name",
    "Region",
    "Loan Officer",
    "Submit",
    "Clear"
  ]} columns={[
    "Client Name",
    "Client Reference ID",
    "National ID Number",
    "Transaction ID",
    "Branch",
    "Loan Officer",
    "Fee Name",
    "Fee Amount",
    "Type",
    "Credit",
    "Debit",
    "Payment Date",
    "Region Name",
    "Cheque Number",
    "Receipt Number",
    "Transaction Reference Code"
  ]} 
  columnFields={{
    'Client Name': 'clientName',
    Branch: 'branch',
    'Loan Officer': 'loanOfficer',
    'Fee Name': 'origin',
    'Fee Amount': 'amountMinorUnits',
    Type: 'type',
    'Payment Date': 'transactionDate',
    'Region Name': 'region',
    'Transaction Reference Code': 'transactionReferenceCode',
  }}
  filterFields={{ Branch: 'branch', Region: 'region', 'Fee Name': 'origin', 'Loan Officer': 'loanOfficer' }}
  />;
}

