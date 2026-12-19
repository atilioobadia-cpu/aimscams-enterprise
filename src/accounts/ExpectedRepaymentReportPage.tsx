import ReportPage from './ReportPage';
export default function ExpectedRepaymentReportPage() {
  return <ReportPage title="Expected Repayment Report" dataEndpoint="/api/reports/expected-repayment" resultMessage="No expected repayment data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Loan Officer",
    "Product Name",
    "Branch",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Account Number",
    "Client Name",
    "Membership Policy",
    "Phone Number",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Due Date",
    "Principal Balance",
    "Principal Due",
    "Interest Due",
    "Penalty Due",
    "Total Due"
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
  />;
}

