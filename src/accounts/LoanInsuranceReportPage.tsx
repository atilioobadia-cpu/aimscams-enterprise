import ReportPage from './ReportPage';
export default function LoanInsuranceReportPage() {
  return <ReportPage title="Loan Insurance Report" dataEndpoint="/api/reports/loan-insurance" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No loan insurance data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Region",
    "Group",
    "Product Name",
    "Submit",
    "Clear"
  ]} columns={[
    "Member Name",
    "Loan Product",
    "Branch",
    "Loan Amount",
    "Status",
    "Insurance Premium",
    "Reference Number"
  ]}
  columnFields={{
    'Member Name': 'clientName',
    'Loan Product': 'loanProduct',
    'Branch': 'branch',
    'Loan Amount': 'loanAmountMinorUnits',
    'Status': 'status',
    'Insurance Premium': 'insuranceAmountMinorUnits',
    'Reference Number': 'accountNumber',
  }}
  filterFields={{ 'Branch': 'branchId', 'Group': 'groupId', 'Region': 'region', 'Loan Officer': 'loanOfficerId', 'Product Name': 'productId' }}
  />;
}

