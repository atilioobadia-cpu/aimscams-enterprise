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
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Loan Officer",
    "Ledger Name",
    "Account Code",
    "Membership Policy",
    "Income"
  ]}
  columnFields={{
    'Account Number': 'accountNumber',
    'Client Name': 'memberName',
    'Loan Product': 'productName',
    Status: 'status',
    'Loan Amount': 'loanAmount',
    'Outstanding balance': 'balance',
    'Overdue days': 'overdueDays',
    'Created date': 'createdAt',
  }}
  filterFields={{ 'Region': 'region', 'Branch': 'branchId' }}
  />;
}

