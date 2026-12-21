import ReportPage from './ReportPage';

export default function ExpectedLoanRepaymentsReportPage() {
  return <ReportPage
    title="Expected Loan Repayments Report"
    dataEndpoint="/api/reports/expected-loan-repayments"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    dateField="dueDate"
    resultMessage="No expected loan repayments data available."
    filters={["Date range", "Start date", "End date", "Branch", "Loan officer", "Product name", "Submit", "Clear"]}
    columns={[
      "Loan number",
      "Account number",
      "Client name",
      "Branch",
      "Loan officer",
      "Loan product",
      "Due date",
      "Principal due",
      "Interest due",
      "Total due",
    ]}
    columnFields={{
      "Loan number": "loanNumber",
      "Account number": "accountNumber",
      "Client name": "clientName",
      Branch: "branch",
      "Loan officer": "loanOfficer",
      "Loan product": "loanProduct",
      "Due date": "dueDate",
      "Principal due": "principalDueMinorUnits",
      "Interest due": "interestDueMinorUnits",
      "Total due": "totalDueMinorUnits",
    }}
    filterFields={{ Branch: "branchId", "Loan officer": "loanOfficerId", "Product name": "productId" }}
  />;
}
