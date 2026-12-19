import ReportPage from './ReportPage';
const hasOutstandingBalance = (record: Record<string, unknown>) => Number(record.balance) > 0;

export default function LoanOutstandingReportPage() {
  return <ReportPage
    title="Loan Outstanding Report"
    dataEndpoint="/api/access/loan-accounts" filterOptionsEndpoint="/api/reports/loan-filter-options"
    filters={["Status", "Product name"]}
    columns={["Account number", "Client name", "Product name", "Status", "Loan amount", "Outstanding balance", "Overdue days", "Created date"]}
    columnFields={{
      'Account number': 'accountNumber',
      'Client name': 'memberName',
      'Product name': 'productName',
      Status: 'status',
      'Loan amount': 'loanAmount',
      'Outstanding balance': 'balance',
      'Overdue days': 'overdueDays',
      'Created date': 'createdAt',
    }}
    filterFields={{ Status: 'status', 'Product name': 'productName' }}
    recordPredicate={hasOutstandingBalance}
    resultMessage="This report filters saved loan accounts to positive current balances. Repayment, interest, and charge breakdowns are not stored on the current loan-account model."
  />;
}

