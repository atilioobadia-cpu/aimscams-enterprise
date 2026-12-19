import ReportPage from './ReportPage';

export default function ExpectedPaymentByDateReportPage() {
  return <ReportPage
    title="Expected Payment By Date Report"
    dataEndpoint="/api/reports/expected-payment-by-date"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    dateField="dueDate"
    resultMessage="No expected payment data available."
    filters={["Date range", "Start date", "End date", "Branch", "Loan officer", "Product name", "Submit", "Clear"]}
    columns={[
      "Loan number",
      "Account number",
      "Client name",
      "Branch",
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
      "Due date": "dueDate",
      "Principal due": "principalDueMinorUnits",
      "Interest due": "interestDueMinorUnits",
      "Total due": "totalDueMinorUnits",
    }}
    filterFields={{ Branch: "branchId", "Loan officer": "loanOfficerId", "Product name": "productId" }}
  />;
}
