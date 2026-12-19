import ReportPage from './ReportPage';
export default function ExpectedLoanRepaymentsReportPage() {
  return <ReportPage title="Expected Loan Repayments Report" dataEndpoint="/api/reports/expected-loan-repayments" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No expected loan repayments data available for the selected criteria." filters={[
    "End Date",
    "Loan Officer",
    "Product Name",
    "Branch",
    "Group",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Loan Number",
    "Account Number",
    "Client Name",
    "Tenure",
    "Tenure Type",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Group",
    "Loan Officer",
    "Loan Product",
    "Member Type",
    "Membership Policy",
    "Principal Amount",
    "Interest Amount",
    "Due Interest Amount",
    "Expected Charges",
    "Total Expected Principal Amount",
    "Total Expected Accrued Interest Amount",
    "Total Repayment Amount"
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
  filterFields={{ 'Branch': 'branchId', 'Group': 'groupId', 'Region': 'region', 'Loan Officer': 'loanOfficerId', 'Product Name': 'productId' }}
  />;
}

