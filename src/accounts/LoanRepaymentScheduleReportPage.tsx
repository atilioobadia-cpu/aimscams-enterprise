import ReportPage from './ReportPage';
export default function LoanRepaymentScheduleReportPage() {
  return <ReportPage title="Loan Repayment Schedule Report" dataEndpoint="/api/reports/loan-repayment-schedule" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No loan repayment schedule data available for the selected criteria." filters={[
    "`Account No.` textbox (required, empty in observed state)",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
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

