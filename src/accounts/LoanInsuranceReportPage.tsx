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
    "Disbursement Date",
    "Membership Policy",
    "Group",
    "Reference Id",
    "Loan Product",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Loan Amount",
    "Status",
    "Tenure Type",
    "Tenure",
    "Insurance Premium",
    "Reference Number",
    "Service Provider"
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

