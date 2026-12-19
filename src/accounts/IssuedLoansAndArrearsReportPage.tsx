import ReportPage from './ReportPage';
export default function IssuedLoansAndArrearsReportPage() {
  return <ReportPage title="Issued Loans And Arrears Report" dataEndpoint="/api/reports/issued-loans-and-arrears" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No issued loans or arrears data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Region",
    "Loan Officer",
    "Product Name",
    "Group",
    "Submit",
    "Clear"
  ]} columns={[
    "Loan Officer",
    "Account Number",
    "Client Reference ID",
    "Membership Policy",
    "Client Name",
    "Group",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Loan Product",
    "Loan Disbursement Date",
    "Loan Status",
    "Total Principal",
    "Outstanding Principal",
    "Principal In Arrears",
    "Total Interest",
    "Outstanding Interest",
    "Interest In Arrears",
    "Outstanding Charges",
    "Charges In Arrears",
    "Outstanding Penalty",
    "Penalty In Arrears",
    "Total In Arrears"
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

