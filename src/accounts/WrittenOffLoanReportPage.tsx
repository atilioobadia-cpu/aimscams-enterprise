import ReportPage from './ReportPage';

export default function WrittenOffLoanReportPage() {
  return <ReportPage
    title="Written Off Loan Report"
    dataEndpoint="/api/reports/written-off-loan"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    dateField="writtenOffDate"
    resultMessage="No written off loans found."
    filters={["Date range", "Start date", "End date", "Branch", "Product name", "Submit", "Clear"]}
    columns={[
      "Account number",
      "Client name",
      "Branch",
      "Loan product",
      "Loan amount",
      "Outstanding balance",
      "Written off amount",
      "Written off date",
    ]}
    columnFields={{
      "Account number": "accountNumber",
      "Client name": "clientName",
      Branch: "branch",
      "Loan product": "loanProduct",
      "Loan amount": "loanAmountMinorUnits",
      "Outstanding balance": "outstandingBalanceMinorUnits",
      "Written off amount": "writtenOffAmountMinorUnits",
      "Written off date": "writtenOffDate",
    }}
    filterFields={{ Branch: "branchId", "Product name": "productId" }}
  />;
}
