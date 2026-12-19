import ReportPage from './ReportPage';
export default function ExpectedPaymentByDateReportPage() {
  return <ReportPage title="Expected Payment By Date Report" dataEndpoint="/api/reports/expected-payment-by-date" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No expected payment data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Loan Officer",
    "Product Name",
    "Branch",
    "Group",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Region",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Loan Officer",
    "Member Id",
    "Membership Policy",
    "Client Name",
    "Reference ID",
    "Phone Number",
    "National ID Number",
    "Loan Product",
    "Loan Account Number",
    "Group",
    "Due Date",
    "Installment Number",
    "Principal Due",
    "Interest Due",
    "Fee Due",
    "Total Due",
    "Total Overdue"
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

