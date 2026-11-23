import ReportPage from './ReportPage';
const hasOverdueDays = (record: Record<string, unknown>) => Number(record.overdueDays) > 0;

export default function LoanArrearsReportPage() {
  return <ReportPage
    title="Loan Arrears Report"
    dataEndpoint="/api/access/loan-accounts"
    filters={["Status", "Product name"]}
    columns={["Account number", "Client name", "Product name", "Status", "Loan amount", "Current balance", "Days overdue"]}
    columnFields={{
      'Account number': 'accountNumber',
      'Client name': 'memberName',
      'Product name': 'productName',
      Status: 'status',
      'Loan amount': 'loanAmount',
      'Current balance': 'balance',
      'Days overdue': 'overdueDays',
    }}
    filterFields={{ Status: 'status', 'Product name': 'productName' }}
    recordPredicate={hasOverdueDays}
    resultMessage="This report filters saved loan accounts to those with persisted overdue days. Arrears amounts and repayment schedules are not stored on the current loan-account model."
  />;
}

