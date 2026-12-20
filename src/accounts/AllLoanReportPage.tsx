import ReportPage from './ReportPage';
import { derivedOutstandingBalance } from './loanReportFields';

export default function AllLoanReportPage() {
  return <ReportPage
    title="All Loan Report"
    showTotals
    dataEndpoint="/api/access/loan-accounts" filterOptionsEndpoint="/api/reports/loan-filter-options"
    filters={["Status", "Product name", "Submit", "Clear"]}
    columns={[
      "Account number",
      "Client name",
      "Product name",
      "Status",
      "Tenure",
      "Tenure unit",
      "Loan amount",
      "Outstanding balance",
      "Overdue days",
      "Created date",
    ]}
    columnFields={{
      "Account number": "accountNumber",
      "Client name": "memberName",
      "Product name": "productName",
      Status: "status",
      Tenure: "tenure",
      "Tenure unit": "tenureUnit",
      "Loan amount": "loanAmount",
      "Outstanding balance": "balance",
      "Overdue days": "overdueDays",
      "Created date": "createdAt",
    }}
    filterFields={{ Status: "status", "Product name": "productName" }}
    derivedFields={{ balance: derivedOutstandingBalance }}
    majorMoneyFields={['loanAmount', 'balance']}
  />;
}
