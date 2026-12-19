import ReportPage from './ReportPage';
export default function LoanRepaymentReportPage() {
  return <ReportPage title="Loan Repayment Report" dataEndpoint="/api/reports/loan-repayment" filterOptionsEndpoint="/api/reports/loan-filter-options" dateField="createdAt" resultMessage="No loan repayment data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Group",
    "Loan Officer",
    "Product Name",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Transaction Number",
    "Repayment Date",
    "Account Number",
    "Client Name",
    "Group",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Loan Product",
    "Loan Officer",
    "Payment Method",
    "Member Type",
    "Membership Policy",
    "Tenure Type",
    "Tenure",
    "Principal Amount Repaid",
    "Interest Amount Repaid",
    "Charges",
    "Total Amount Repaid"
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

