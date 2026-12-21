import ReportPage from './ReportPage';
import { derivedOutstandingBalance } from './loanReportFields';

const hasOutstandingBalance = (record: Record<string, unknown>) =>
  Number(derivedOutstandingBalance(record) ?? record.balance ?? 0) > 0;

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
    derivedFields={{ balance: derivedOutstandingBalance }}
    majorMoneyFields={['loanAmount', 'balance']}
    resultMessage="No outstanding loans found."
  />;
}
