import ReportPage from './ReportPage';
import { derivedOutstandingBalance, isActiveLoanStatus } from './loanReportFields';

export default function ActiveLoanReportPage() {
  return <ReportPage
    title="Active Loan Report"
    dataEndpoint="/api/access/loan-accounts" filterOptionsEndpoint="/api/reports/loan-filter-options"
    filters={["Status", "Product name"]}
    columns={["Account number", "Client name", "Product name", "Status", "Tenure", "Tenure unit", "Loan amount", "Current balance", "Overdue days", "Created date"]}
    columnFields={{
      'Account number': 'accountNumber',
      'Client name': 'memberName',
      'Product name': 'productName',
      Status: 'status',
      Tenure: 'tenure',
      'Tenure unit': 'tenureUnit',
      'Loan amount': 'loanAmount',
      'Current balance': 'balance',
      'Overdue days': 'overdueDays',
      'Created date': 'createdAt',
    }}
    filterFields={{ Status: 'status', 'Product name': 'productName' }}
    recordPredicate={isActiveLoanStatus}
    derivedFields={{ balance: derivedOutstandingBalance }}
    majorMoneyFields={['loanAmount', 'balance']}
    resultMessage="No active loans found."
  />;
}
