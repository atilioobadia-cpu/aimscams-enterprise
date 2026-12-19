import ReportPage from './ReportPage';
export default function FeesIncomeReportPage() {
  return <ReportPage title="Fees Income Report" dataEndpoint="/api/transactions" resultMessage="No fees income data available for the selected criteria." filters={[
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
    'Type': 'type',
    'Fee Amount': 'feeMinorUnits',
  }}
  filterFields={{ Branch: 'branchId', Region: 'region' }}
  />;
}

