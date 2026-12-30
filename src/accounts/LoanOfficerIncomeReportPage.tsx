import ReportPage from './ReportPage';
export default function LoanOfficerIncomeReportPage() {
  return <ReportPage title="Loan Officer Income Report" dataEndpoint="/api/reports/loan-officer-income" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No loan officer income data available for the selected criteria." filters={[
    "Loan Officer",
    "Product Name",
    "Branch",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Loan Officer",
    "Branch",
    "Total Loan Amount",
    "Total Interest",
    "Total Fees",
    "Total Income",
    "Loan Count"
  ]}
  columnFields={{
    'Loan Officer': 'loanOfficer',
    'Branch': 'branch',
    'Total Loan Amount': 'totalLoanAmountMinorUnits',
    'Total Interest': 'totalInterestMinorUnits',
    'Total Fees': 'totalFeesMinorUnits',
    'Total Income': 'totalIncomeMinorUnits',
    'Loan Count': 'loanCount',
  }}
  filterFields={{ 'Loan Officer': 'loanOfficerId', 'Product Name': 'productId', 'Branch': 'branchId', 'Region': 'region' }}
  />;
}

